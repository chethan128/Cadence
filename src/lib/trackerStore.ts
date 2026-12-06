import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { Goal, Habit, JournalEntry, Milestone, Reminder, Task, UserProfile } from '../types/tracker';

const DEMO_STORAGE_KEY = 'cadence_demo_workspace_v1';

export interface WorkspaceData {
  profile: UserProfile;
  tasks: Task[];
  goals: Goal[];
  reminders: Reminder[];
  journalEntries: JournalEntry[];
  habits: Habit[];
}

export function loadDemoWorkspace(): WorkspaceData | null {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as WorkspaceData;
  } catch {
    return null;
  }
}

export function saveDemoWorkspace(data: WorkspaceData): void {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues in demo mode
  }
}

export function clearDemoWorkspace(): void {
  try {
    localStorage.removeItem(DEMO_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  email: string
): Promise<UserProfile> {
  const path = `users/${uid}/private/profile`;
  const ref = doc(db, 'users', uid, 'private', 'profile');
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Partial<UserProfile>;
      return {
        uid,
        displayName: data.displayName || displayName,
        email: data.email || email,
        theme: data.theme === 'dark' ? 'dark' : 'light',
        pomodoroMinutes: Number(data.pomodoroMinutes) || 25,
        dailyFocusGoalHours: Number(data.dailyFocusGoalHours) || 6,
      };
    }
    const fresh: UserProfile = {
      uid,
      displayName: (displayName || 'Workspace User').slice(0, 100),
      email: (email || 'user@example.com').slice(0, 200),
      theme: 'light',
      pomodoroMinutes: 25,
      dailyFocusGoalHours: 6,
    };
    await setDoc(ref, {
      ...fresh,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return fresh;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserProfile(uid: string, profile: UserProfile): Promise<void> {
  const path = `users/${uid}/private/profile`;
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'profile'), {
      displayName: profile.displayName.slice(0, 100),
      email: profile.email.slice(0, 200),
      theme: profile.theme,
      pomodoroMinutes: Math.max(5, Math.min(120, profile.pomodoroMinutes)),
      dailyFocusGoalHours: Math.max(1, Math.min(24, profile.dailyFocusGoalHours)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserCollections(
  uid: string,
  callbacks: {
    onTasks: (tasks: Task[]) => void;
    onGoals: (goals: Goal[]) => void;
    onReminders: (reminders: Reminder[]) => void;
    onJournal: (entries: JournalEntry[]) => void;
    onHabits: (habits: Habit[]) => void;
    onError: (err: Error) => void;
  }
): () => void {
  const unsubscribers: Array<() => void> = [];

  const tasksPath = `users/${uid}/tasks`;
  unsubscribers.push(
    onSnapshot(
      query(collection(db, tasksPath), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        callbacks.onTasks(snap.docs.map((d) => ({ ...(d.data() as Omit<Task, 'id'>), id: d.id })));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, tasksPath);
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      }
    )
  );

  const goalsPath = `users/${uid}/goals`;
  unsubscribers.push(
    onSnapshot(
      query(collection(db, goalsPath), where('ownerId', '==', uid), limit(50)),
      async (snap) => {
        try {
          const goals = await Promise.all(
            snap.docs.map(async (d) => {
              const msPath = `users/${uid}/goals/${d.id}/milestones`;
              const msSnap = await getDocs(
                query(collection(db, msPath), where('ownerId', '==', uid), limit(50))
              );
              const milestones = msSnap.docs.map((m) => ({
                ...(m.data() as Omit<Milestone, 'id'>),
                id: m.id,
              }));
              return {
                ...(d.data() as Omit<Goal, 'id' | 'milestones'>),
                id: d.id,
                milestones,
              };
            })
          );
          callbacks.onGoals(goals);
        } catch (err) {
          callbacks.onError(err instanceof Error ? err : new Error(String(err)));
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, goalsPath);
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      }
    )
  );

  const remindersPath = `users/${uid}/reminders`;
  unsubscribers.push(
    onSnapshot(
      query(collection(db, remindersPath), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        callbacks.onReminders(
          snap.docs.map((d) => ({ ...(d.data() as Omit<Reminder, 'id'>), id: d.id }))
        );
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, remindersPath);
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      }
    )
  );

  const journalPath = `users/${uid}/journalEntries`;
  unsubscribers.push(
    onSnapshot(
      query(collection(db, journalPath), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        callbacks.onJournal(
          snap.docs.map((d) => ({ ...(d.data() as Omit<JournalEntry, 'id'>), id: d.id }))
        );
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, journalPath);
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      }
    )
  );

  const habitsPath = `users/${uid}/habits`;
  unsubscribers.push(
    onSnapshot(
      query(collection(db, habitsPath), where('ownerId', '==', uid), limit(50)),
      (snap) => {
        callbacks.onHabits(
          snap.docs.map((d) => ({ ...(d.data() as Omit<Habit, 'id'>), id: d.id }))
        );
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, habitsPath);
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      }
    )
  );

  return () => {
    unsubscribers.forEach((fn) => fn());
  };
}

export async function upsertTaskDoc(uid: string, task: Task, isNew: boolean): Promise<void> {
  const path = `users/${uid}/tasks/${task.id}`;
  const payload = {
    ownerId: uid,
    title: task.title.slice(0, 160),
    description: task.description.slice(0, 2000),
    priority: task.priority,
    category: task.category,
    status: task.status,
    dueDate: task.dueDate,
    estimatedHours: Math.max(0, Math.min(500, Number(task.estimatedHours) || 0)),
    actualHours: Math.max(0, Math.min(500, Number(task.actualHours) || 0)),
    project: (task.project || '').slice(0, 80),
    recurrence: task.recurrence,
    completedAt: (task.completedAt || '').slice(0, 32),
    sortOrder: Math.max(0, Math.min(1000000, Number(task.sortOrder) || 0)),
    updatedAt: serverTimestamp(),
  };
  try {
    const ref = doc(db, 'users', uid, 'tasks', task.id);
    if (isNew) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteTaskDoc(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertGoalDoc(uid: string, goal: Goal, isNew: boolean): Promise<void> {
  const path = `users/${uid}/goals/${goal.id}`;
  const payload = {
    ownerId: uid,
    title: goal.title.slice(0, 160),
    description: goal.description.slice(0, 2000),
    category: goal.category,
    priority: goal.priority,
    targetDate: goal.targetDate,
    progress: Math.max(0, Math.min(100, Number(goal.progress) || 0)),
    status: goal.status,
    updatedAt: serverTimestamp(),
  };
  try {
    const ref = doc(db, 'users', uid, 'goals', goal.id);
    if (isNew) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteGoalDoc(uid: string, goal: Goal): Promise<void> {
  const path = `users/${uid}/goals/${goal.id}`;
  try {
    const batch = writeBatch(db);
    for (const ms of goal.milestones) {
      batch.delete(doc(db, 'users', uid, 'goals', goal.id, 'milestones', ms.id));
    }
    batch.delete(doc(db, 'users', uid, 'goals', goal.id));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertMilestoneDoc(
  uid: string,
  goalId: string,
  milestone: Milestone,
  isNew: boolean
): Promise<void> {
  const path = `users/${uid}/goals/${goalId}/milestones/${milestone.id}`;
  const payload = {
    ownerId: uid,
    goalId,
    title: milestone.title.slice(0, 160),
    description: milestone.description.slice(0, 1000),
    targetDate: milestone.targetDate,
    completed: Boolean(milestone.completed),
    updatedAt: serverTimestamp(),
  };
  try {
    const ref = doc(db, 'users', uid, 'goals', goalId, 'milestones', milestone.id);
    if (isNew) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteMilestoneDoc(uid: string, goalId: string, milestoneId: string): Promise<void> {
  const path = `users/${uid}/goals/${goalId}/milestones/${milestoneId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'goals', goalId, 'milestones', milestoneId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertReminderDoc(uid: string, reminder: Reminder, isNew: boolean): Promise<void> {
  const path = `users/${uid}/reminders/${reminder.id}`;
  const payload = {
    ownerId: uid,
    title: reminder.title.slice(0, 160),
    description: reminder.description.slice(0, 1000),
    remindAt: reminder.remindAt.slice(0, 32),
    active: Boolean(reminder.active),
    recurrence: reminder.recurrence,
    snoozedUntil: (reminder.snoozedUntil || '').slice(0, 32),
    dismissed: Boolean(reminder.dismissed),
    updatedAt: serverTimestamp(),
  };
  try {
    const ref = doc(db, 'users', uid, 'reminders', reminder.id);
    if (isNew) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteReminderDoc(uid: string, reminderId: string): Promise<void> {
  const path = `users/${uid}/reminders/${reminderId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'reminders', reminderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertJournalDoc(uid: string, entry: JournalEntry, isNew: boolean): Promise<void> {
  const path = `users/${uid}/journalEntries/${entry.id}`;
  const payload = {
    ownerId: uid,
    date: entry.date,
    title: entry.title.slice(0, 160),
    content: entry.content.slice(0, 10000),
    prompt: entry.prompt.slice(0, 300),
    mood: entry.mood,
    attachmentLabels: entry.attachmentLabels.slice(0, 5).map((s) => s.slice(0, 160)),
    updatedAt: serverTimestamp(),
  };
  try {
    const ref = doc(db, 'users', uid, 'journalEntries', entry.id);
    if (isNew) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteJournalDoc(uid: string, entryId: string): Promise<void> {
  const path = `users/${uid}/journalEntries/${entryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'journalEntries', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertHabitDoc(uid: string, habit: Habit, isNew: boolean): Promise<void> {
  const path = `users/${uid}/habits/${habit.id}`;
  const payload = {
    ownerId: uid,
    name: habit.name.slice(0, 120),
    description: habit.description.slice(0, 500),
    frequency: habit.frequency,
    targetCount: Math.max(1, Math.min(50, Number(habit.targetCount) || 1)),
    streak: Math.max(0, Math.min(10000, Number(habit.streak) || 0)),
    bestStreak: Math.max(0, Math.min(10000, Number(habit.bestStreak) || 0)),
    completedDates: habit.completedDates.slice(-366),
    updatedAt: serverTimestamp(),
  };
  try {
    const ref = doc(db, 'users', uid, 'habits', habit.id);
    if (isNew) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteHabitDoc(uid: string, habitId: string): Promise<void> {
  const path = `users/${uid}/habits/${habitId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'habits', habitId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterSampleToFirestore(uid: string, data: WorkspaceData): Promise<void> {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    for (const task of data.tasks.slice(0, 4)) {
      batch.set(doc(db, 'users', uid, 'tasks', task.id), {
        ...task,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const goal of data.goals.slice(0, 1)) {
      const { milestones, ...goalBody } = goal;
      batch.set(doc(db, 'users', uid, 'goals', goal.id), {
        ...goalBody,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      for (const ms of milestones.slice(0, 3)) {
        batch.set(doc(db, 'users', uid, 'goals', goal.id, 'milestones', ms.id), {
          ...ms,
          ownerId: uid,
          goalId: goal.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    for (const rem of data.reminders.slice(0, 1)) {
      batch.set(doc(db, 'users', uid, 'reminders', rem.id), {
        ...rem,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const hab of data.habits.slice(0, 1)) {
      batch.set(doc(db, 'users', uid, 'habits', hab.id), {
        ...hab,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
