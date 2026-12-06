import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { Bell, CheckCircle2, Download, Moon, Plus, Search, Sun, X } from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import {
  formatFirebaseAuthError,
  resolveHostedSignInUrl,
} from './utils/authHelpers';
import { CommandPalette } from './components/CommandPalette';
import { DashboardView } from './components/DashboardView';
import { DesktopDownloadModal } from './components/DesktopDownloadModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GoalsView } from './components/GoalsView';
import { HabitsView } from './components/HabitsView';
import { JournalView } from './components/JournalView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { RemindersView } from './components/RemindersView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { TasksView } from './components/TasksView';
import { auth, googleProvider } from './lib/firebase';
import {
  clearDemoWorkspace,
  deleteGoalDoc,
  deleteHabitDoc,
  deleteJournalDoc,
  deleteMilestoneDoc,
  deleteReminderDoc,
  deleteTaskDoc,
  ensureUserProfile,
  loadDemoWorkspace,
  saveDemoWorkspace,
  saveUserProfile,
  seedStarterSampleToFirestore,
  subscribeUserCollections,
  upsertGoalDoc,
  upsertHabitDoc,
  upsertJournalDoc,
  upsertMilestoneDoc,
  upsertReminderDoc,
  upsertTaskDoc,
  type WorkspaceData,
} from './lib/trackerStore';
import type {
  Goal,
  Habit,
  JournalEntry,
  Milestone,
  NavSection,
  Reminder,
  Task,
  UserProfile,
} from './types/tracker';
import { type WorkspaceBackup } from './utils/exportData';
import { createSeedData } from './utils/seedData';
import {
  buildWeeklyChartSeries,
  computeAchievementBadges,
  computeDashboardMetrics,
  computeGoalProgressFromMilestones,
  computeNextRecurrence,
  formatDateISO,
  sanitizeId,
  toggleHabitDate,
} from './utils/trackerLogic';

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  tasks: 'Tasks',
  goals: 'Goals & Milestones',
  reminders: 'Reminders & Schedule',
  journal: 'Daily Journal',
  habits: 'Habits Tracker',
  settings: 'Settings',
};

function AppContent() {
  const todayISO = useMemo(() => formatDateISO(new Date()), []);
  const initialDemoSeed = useMemo(() => createSeedData('demo_user', todayISO), [todayISO]);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return true;
    return loadDemoWorkspace() !== null;
  });
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [canRedirectFallback, setCanRedirectFallback] = useState(false);
  const prevAuthUidRef = useRef<string | null>(null);

  const hostedSignInUrl = useMemo(() => {
    const raw = (import.meta.env as Record<string, string | undefined>).VITE_HOSTED_APP_URL;
    return resolveHostedSignInUrl(raw, window.location.origin);
  }, []);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [chartDays, setChartDays] = useState<7 | 30>(7);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Workspace state
  const [profile, setProfile] = useState<UserProfile>(() => {
    const demo = loadDemoWorkspace();
    return demo?.profile || initialDemoSeed.profile;
  });
  const [tasks, setTasks] = useState<Task[]>(() => {
    const demo = loadDemoWorkspace();
    return demo?.tasks || initialDemoSeed.tasks;
  });
  const [goals, setGoals] = useState<Goal[]>(() => {
    const demo = loadDemoWorkspace();
    return demo?.goals || initialDemoSeed.goals;
  });
  const [reminders, setReminders] = useState<Reminder[]>(() => {
    const demo = loadDemoWorkspace();
    return demo?.reminders || initialDemoSeed.reminders;
  });
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(() => {
    const demo = loadDemoWorkspace();
    return demo?.journalEntries || initialDemoSeed.journalEntries;
  });
  const [habits, setHabits] = useState<Habit[]>(() => {
    const demo = loadDemoWorkspace();
    return demo?.habits || initialDemoSeed.habits;
  });
  const [dueBanner, setDueBanner] = useState<Reminder | null>(null);

  const notify = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    setToast({ text, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Global Cmd/Ctrl+K command palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (profile.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [profile.theme]);

  // Persist demo workspace automatically whenever demo state changes
  useEffect(() => {
    if (isDemoMode && !firebaseUser) {
      saveDemoWorkspace({
        profile,
        tasks,
        goals,
        reminders,
        journalEntries,
        habits,
      });
    }
  }, [isDemoMode, firebaseUser, profile, tasks, goals, reminders, journalEntries, habits]);

  // Handle any pending redirect auth result when running top-level
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const result = await getRedirectResult(auth);
        if (active && result?.user) {
          setIsDemoMode(false);
          setAuthError(null);
          setCanRedirectFallback(false);
          notify(`Signed in as ${result.user.displayName || result.user.email || 'Google user'}.`);
        }
      } catch (err) {
        if (!active) return;
        const formatted = formatFirebaseAuthError(err, {
          hostname: window.location.hostname,
          isEmbeddedFrame: window.self !== window.top,
        });
        setAuthError(formatted.message);
        setCanRedirectFallback(formatted.canOfferRedirectFallback);
        notify(formatted.message, 'error');
      }
    })();
    return () => {
      active = false;
    };
  }, [notify]);

  // Firebase Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      const prevUid = prevAuthUidRef.current;
      prevAuthUidRef.current = user?.uid || null;
      setFirebaseUser(user);
      if (user) {
        setIsDemoMode(false);
        setAuthError(null);
        setCanRedirectFallback(false);
        if (prevUid !== user.uid) {
          // Clear demo or prior user collections before Firestore live snapshot hydrates
          setTasks([]);
          setGoals([]);
          setReminders([]);
          setJournalEntries([]);
          setHabits([]);
        }
        if (user.emailVerified === false) {
          const verifyMsg =
            'Your Google account email is not verified. Cloud sync requires a verified email address.';
          setAuthError(verifyMsg);
          notify(verifyMsg, 'error');
        } else {
          try {
            const loadedProfile = await ensureUserProfile(
              user.uid,
              user.displayName || 'Workspace User',
              user.email || 'user@example.com'
            );
            setProfile(loadedProfile);
          } catch (err) {
            const rawMsg = err instanceof Error ? err.message : 'Unable to load user profile.';
            const friendly = rawMsg.includes('Missing or insufficient permissions')
              ? 'Signed in, but cloud workspace profile permissions were denied.'
              : 'Signed in, but unable to load cloud profile right now.';
            notify(friendly, 'error');
          }
        }
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [notify]);

  // Subscribe to Firestore collections ONLY when auth is ready and user is authenticated
  useEffect(() => {
    if (!authReady || !firebaseUser || firebaseUser.emailVerified === false) return;
    const unsubscribe = subscribeUserCollections(firebaseUser.uid, {
      onTasks: setTasks,
      onGoals: setGoals,
      onReminders: setReminders,
      onJournal: setJournalEntries,
      onHabits: setHabits,
      onError: (err) => {
        const msg = err.message.includes('Missing or insufficient permissions')
          ? 'Cloud sync permission denied. Check your Google account verification.'
          : 'Cloud sync error occurred.';
        notify(msg, 'error');
      },
    });
    return unsubscribe;
  }, [authReady, firebaseUser, notify]);

  // Check for due reminders
  useEffect(() => {
    const evaluateDue = () => {
      const nowMs = Date.now();
      const due = reminders.find((r) => {
        if (!r.active || r.dismissed) return false;
        const targetStr = r.snoozedUntil || r.remindAt;
        const targetMs = new Date(targetStr).getTime();
        return !Number.isNaN(targetMs) && targetMs <= nowMs;
      });
      setDueBanner(due || null);
    };
    evaluateDue();
    const id = window.setInterval(evaluateDue, 30000);
    return () => window.clearInterval(id);
  }, [reminders]);

  const handleGoogleSignIn = async () => {
    if (authLoading) return;
    setAuthLoading(true);
    setAuthError(null);
    setCanRedirectFallback(false);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setIsDemoMode(false);
      notify(`Signed in as ${cred.user.displayName || cred.user.email || 'Google user'}.`);
    } catch (err) {
      const formatted = formatFirebaseAuthError(err, {
        hostname: window.location.hostname,
        isEmbeddedFrame: window.self !== window.top,
      });
      setAuthError(formatted.message);
      setCanRedirectFallback(formatted.canOfferRedirectFallback);
      notify(formatted.message, 'error');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleRedirectSignIn = async () => {
    if (authLoading) return;
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      const formatted = formatFirebaseAuthError(err, {
        hostname: window.location.hostname,
        isEmbeddedFrame: window.self !== window.top,
      });
      setAuthError(formatted.message);
      notify(formatted.message, 'error');
      setAuthLoading(false);
    }
  };

  const handleEnterDemo = () => {
    const existingDemo = loadDemoWorkspace();
    if (existingDemo) {
      setProfile(existingDemo.profile);
      setTasks(existingDemo.tasks);
      setGoals(existingDemo.goals);
      setReminders(existingDemo.reminders);
      setJournalEntries(existingDemo.journalEntries);
      setHabits(existingDemo.habits);
    } else {
      const fresh = createSeedData('demo_user', todayISO);
      setProfile(fresh.profile);
      setTasks(fresh.tasks);
      setGoals(fresh.goals);
      setReminders(fresh.reminders);
      setJournalEntries(fresh.journalEntries);
      setHabits(fresh.habits);
      saveDemoWorkspace(fresh);
    }
    setAuthError(null);
    setCanRedirectFallback(false);
    setIsDemoMode(true);
  };

  const handleSignOut = async () => {
    if (firebaseUser) {
      await signOut(auth);
    }
    const fresh = createSeedData('demo_user', todayISO);
    setProfile(fresh.profile);
    setTasks(fresh.tasks);
    setGoals(fresh.goals);
    setReminders(fresh.reminders);
    setJournalEntries(fresh.journalEntries);
    setHabits(fresh.habits);
    setAuthError(null);
    setCanRedirectFallback(false);
    setIsDemoMode(false);
    clearDemoWorkspace();
    notify('Signed out.');
  };

  const activeUid = firebaseUser?.uid || 'demo_user';

  // --- CRUD Handlers ---
  const handleSaveTask = async (
    data: Omit<Task, 'id' | 'ownerId' | 'sortOrder'>,
    existingId?: string
  ) => {
    const isNew = !existingId;
    const id = existingId || sanitizeId(`task_${Date.now()}`);
    const existing = tasks.find((t) => t.id === id);
    const nextTask: Task = {
      ...data,
      id,
      ownerId: activeUid,
      sortOrder: existing ? existing.sortOrder : tasks.length + 1,
    };
    if (firebaseUser) {
      await upsertTaskDoc(firebaseUser.uid, nextTask, isNew);
    } else {
      setTasks((prev) =>
        isNew ? [nextTask, ...prev] : prev.map((t) => (t.id === id ? nextTask : t))
      );
    }
    notify(isNew ? 'Task created.' : 'Task updated.');
  };

  const handleDeleteTask = async (task: Task) => {
    if (firebaseUser) {
      await deleteTaskDoc(firebaseUser.uid, task.id);
    } else {
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
    }
    notify(`Deleted "${task.title}".`);
  };

  const handleToggleTaskComplete = async (task: Task) => {
    const nextStatus: Task['status'] = task.status === 'Completed' ? 'Pending' : 'Completed';
    const nextTask: Task = {
      ...task,
      status: nextStatus,
      completedAt: nextStatus === 'Completed' ? new Date().toISOString() : '',
    };
    if (firebaseUser) {
      await upsertTaskDoc(firebaseUser.uid, nextTask, false);
    } else {
      setTasks((prev) => prev.map((t) => (t.id === task.id ? nextTask : t)));
    }
    notify(
      nextStatus === 'Completed'
        ? `Completed "${task.title}".`
        : `Reopened "${task.title}".`
    );
  };

  const handleBulkComplete = async (taskIds: string[]) => {
    const nowIso = new Date().toISOString();
    const targets = tasks.filter(
      (t) => taskIds.includes(t.id) && t.status !== 'Cancelled' && t.status !== 'Completed'
    );
    if (firebaseUser) {
      await Promise.all(
        targets.map((t) =>
          upsertTaskDoc(firebaseUser.uid, { ...t, status: 'Completed', completedAt: nowIso }, false)
        )
      );
    } else {
      setTasks((prev) =>
        prev.map((t) =>
          taskIds.includes(t.id) && t.status !== 'Cancelled'
            ? { ...t, status: 'Completed', completedAt: nowIso }
            : t
        )
      );
    }
    notify(`Marked ${targets.length} task${targets.length === 1 ? '' : 's'} complete.`);
  };

  const handleBulkDelete = async (taskIds: string[]) => {
    const targets = tasks.filter((t) => taskIds.includes(t.id));
    if (targets.length === 0) return;
    if (firebaseUser) {
      await Promise.all(targets.map((t) => deleteTaskDoc(firebaseUser.uid, t.id)));
    } else {
      setTasks((prev) => prev.filter((t) => !taskIds.includes(t.id)));
    }
    notify(`Deleted ${targets.length} task${targets.length === 1 ? '' : 's'}.`);
  };

  const handleLogTaskMinutes = async (taskId: string, minutes: number) => {
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;
    const addedHours = minutes / 60;
    const nextHours = Number(((Number(target.actualHours) || 0) + addedHours).toFixed(2));
    const nextTask: Task = {
      ...target,
      actualHours: nextHours,
      status: target.status === 'Pending' ? 'In Progress' : target.status,
    };
    if (firebaseUser) {
      await upsertTaskDoc(firebaseUser.uid, nextTask, false);
    } else {
      setTasks((prev) => prev.map((t) => (t.id === taskId ? nextTask : t)));
    }
    notify(`Logged ${minutes}m to "${target.title}".`);
  };

  const handleReorderTask = async (taskId: string, direction: 'up' | 'down') => {
    const sorted = [...tasks].sort((a, b) => a.sortOrder - b.sortOrder);
    const idx = sorted.findIndex((t) => t.id === taskId);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return;
    const current = sorted[idx];
    const partner = sorted[swapIdx];
    const updatedCurrent = { ...current, sortOrder: partner.sortOrder };
    const updatedPartner = { ...partner, sortOrder: current.sortOrder };
    if (firebaseUser) {
      await Promise.all([
        upsertTaskDoc(firebaseUser.uid, updatedCurrent, false),
        upsertTaskDoc(firebaseUser.uid, updatedPartner, false),
      ]);
    } else {
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id === updatedCurrent.id) return updatedCurrent;
          if (t.id === updatedPartner.id) return updatedPartner;
          return t;
        })
      );
    }
  };

  const handleSaveGoal = async (
    data: Omit<Goal, 'id' | 'ownerId' | 'milestones'>,
    existingId?: string
  ) => {
    const isNew = !existingId;
    const id = existingId || sanitizeId(`goal_${Date.now()}`);
    const prev = goals.find((g) => g.id === id);
    const nextGoal: Goal = {
      ...data,
      id,
      ownerId: activeUid,
      milestones: prev?.milestones || [],
    };
    if (firebaseUser) {
      await upsertGoalDoc(firebaseUser.uid, nextGoal, isNew);
    } else {
      setGoals((list) => (isNew ? [nextGoal, ...list] : list.map((g) => (g.id === id ? nextGoal : g))));
    }
    notify(isNew ? 'Goal created.' : 'Goal updated.');
  };

  const handleDeleteGoal = async (goal: Goal) => {
    if (firebaseUser) {
      await deleteGoalDoc(firebaseUser.uid, goal);
    } else {
      setGoals((prev) => prev.filter((g) => g.id !== goal.id));
    }
    notify(`Deleted goal "${goal.title}".`);
  };

  const handleAddMilestone = async (
    goalId: string,
    msData: Omit<Milestone, 'id' | 'ownerId' | 'goalId'>
  ) => {
    const goal = goals.find((g) => g.id === goalId);
    if (!goal) return;
    const ms: Milestone = {
      ...msData,
      id: sanitizeId(`ms_${Date.now()}`),
      ownerId: activeUid,
      goalId,
    };
    const nextMilestones = [...goal.milestones, ms];
    const nextProgress = computeGoalProgressFromMilestones(nextMilestones, goal.progress);
    const nextGoal: Goal = {
      ...goal,
      milestones: nextMilestones,
      progress: nextProgress,
      status: nextProgress === 100 ? 'Completed' : 'Active',
    };
    if (firebaseUser) {
      await upsertMilestoneDoc(firebaseUser.uid, goalId, ms, true);
      await upsertGoalDoc(firebaseUser.uid, nextGoal, false);
    } else {
      setGoals((prev) => prev.map((g) => (g.id === goalId ? nextGoal : g)));
    }
    notify(`Added milestone "${ms.title}".`);
  };

  const handleToggleMilestone = async (goalId: string, milestone: Milestone) => {
    const goal = goals.find((g) => g.id === goalId);
    if (!goal) return;
    const updatedMs: Milestone = { ...milestone, completed: !milestone.completed };
    const nextMilestones = goal.milestones.map((m) =>
      m.id === milestone.id ? updatedMs : m
    );
    const nextProgress = computeGoalProgressFromMilestones(nextMilestones, goal.progress);
    const nextGoal: Goal = {
      ...goal,
      milestones: nextMilestones,
      progress: nextProgress,
      status: nextProgress === 100 ? 'Completed' : 'Active',
    };
    if (firebaseUser) {
      await upsertMilestoneDoc(firebaseUser.uid, goalId, updatedMs, false);
      await upsertGoalDoc(firebaseUser.uid, nextGoal, false);
    } else {
      setGoals((prev) => prev.map((g) => (g.id === goalId ? nextGoal : g)));
    }
  };

  const handleDeleteMilestone = async (goalId: string, milestoneId: string) => {
    const goal = goals.find((g) => g.id === goalId);
    if (!goal) return;
    const nextMilestones = goal.milestones.filter((m) => m.id !== milestoneId);
    const nextProgress = computeGoalProgressFromMilestones(nextMilestones, goal.progress);
    const nextGoal: Goal = { ...goal, milestones: nextMilestones, progress: nextProgress };
    if (firebaseUser) {
      await deleteMilestoneDoc(firebaseUser.uid, goalId, milestoneId);
      await upsertGoalDoc(firebaseUser.uid, nextGoal, false);
    } else {
      setGoals((prev) => prev.map((g) => (g.id === goalId ? nextGoal : g)));
    }
  };

  const handleSaveReminder = async (
    data: Omit<Reminder, 'id' | 'ownerId'>,
    existingId?: string
  ) => {
    const isNew = !existingId;
    const id = existingId || sanitizeId(`rem_${Date.now()}`);
    const next: Reminder = { ...data, id, ownerId: activeUid };
    if (firebaseUser) {
      await upsertReminderDoc(firebaseUser.uid, next, isNew);
    } else {
      setReminders((prev) => (isNew ? [next, ...prev] : prev.map((r) => (r.id === id ? next : r))));
    }
    notify(isNew ? 'Reminder scheduled.' : 'Reminder updated.');
  };

  const handleDeleteReminder = async (rem: Reminder) => {
    if (firebaseUser) {
      await deleteReminderDoc(firebaseUser.uid, rem.id);
    } else {
      setReminders((prev) => prev.filter((r) => r.id !== rem.id));
    }
    notify('Reminder removed.');
  };

  const handleToggleReminderActive = async (rem: Reminder) => {
    const next = { ...rem, active: !rem.active };
    if (firebaseUser) {
      await upsertReminderDoc(firebaseUser.uid, next, false);
    } else {
      setReminders((prev) => prev.map((r) => (r.id === rem.id ? next : r)));
    }
  };

  const handleSnoozeReminder = async (rem: Reminder, minutes: number) => {
    const target = new Date(Date.now() + minutes * 60000);
    const pad = (n: number) => String(n).padStart(2, '0');
    const snoozedUntil = `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(
      target.getDate()
    )}T${pad(target.getHours())}:${pad(target.getMinutes())}`;
    const next = { ...rem, snoozedUntil, dismissed: false };
    if (firebaseUser) {
      await upsertReminderDoc(firebaseUser.uid, next, false);
    } else {
      setReminders((prev) => prev.map((r) => (r.id === rem.id ? next : r)));
    }
    notify(`Snoozed "${rem.title}" for ${minutes} minutes.`);
  };

  const handleDismissReminder = async (rem: Reminder) => {
    const next: Reminder =
      rem.recurrence !== 'Once'
        ? {
            ...rem,
            remindAt: computeNextRecurrence(rem.remindAt, rem.recurrence),
            snoozedUntil: '',
            dismissed: false,
          }
        : { ...rem, dismissed: true, snoozedUntil: '' };
    if (firebaseUser) {
      await upsertReminderDoc(firebaseUser.uid, next, false);
    } else {
      setReminders((prev) => prev.map((r) => (r.id === rem.id ? next : r)));
    }
    notify(
      rem.recurrence !== 'Once'
        ? `Rescheduled recurring reminder "${rem.title}".`
        : `Dismissed "${rem.title}".`
    );
  };

  const handleSaveJournal = async (
    data: Omit<JournalEntry, 'id' | 'ownerId'>,
    existingId?: string
  ) => {
    const isNew = !existingId;
    const id = existingId || sanitizeId(`journal_${data.date}`);
    const next: JournalEntry = { ...data, id, ownerId: activeUid };
    if (firebaseUser) {
      await upsertJournalDoc(firebaseUser.uid, next, isNew);
    } else {
      setJournalEntries((prev) =>
        isNew ? [next, ...prev] : prev.map((e) => (e.id === id ? next : e))
      );
    }
    notify(`Journal saved for ${data.date}.`);
  };

  const handleDeleteJournal = async (entry: JournalEntry) => {
    if (firebaseUser) {
      await deleteJournalDoc(firebaseUser.uid, entry.id);
    } else {
      setJournalEntries((prev) => prev.filter((e) => e.id !== entry.id));
    }
    notify(`Deleted entry for ${entry.date}.`);
  };

  const handleSaveHabit = async (
    data: Omit<Habit, 'id' | 'ownerId' | 'streak' | 'bestStreak' | 'completedDates'>,
    existingId?: string
  ) => {
    const isNew = !existingId;
    const id = existingId || sanitizeId(`habit_${Date.now()}`);
    const prev = habits.find((h) => h.id === id);
    const next: Habit = {
      ...data,
      id,
      ownerId: activeUid,
      streak: prev?.streak || 0,
      bestStreak: prev?.bestStreak || 0,
      completedDates: prev?.completedDates || [],
    };
    if (firebaseUser) {
      await upsertHabitDoc(firebaseUser.uid, next, isNew);
    } else {
      setHabits((list) => (isNew ? [next, ...list] : list.map((h) => (h.id === id ? next : h))));
    }
    notify(isNew ? 'Habit created.' : 'Habit updated.');
  };

  const handleDeleteHabit = async (habit: Habit) => {
    if (firebaseUser) {
      await deleteHabitDoc(firebaseUser.uid, habit.id);
    } else {
      setHabits((prev) => prev.filter((h) => h.id !== habit.id));
    }
    notify(`Deleted habit "${habit.name}".`);
  };

  const handleToggleHabitDate = async (habit: Habit, dateISO: string) => {
    const updatedStats = toggleHabitDate(habit, dateISO, todayISO);
    const next: Habit = { ...habit, ...updatedStats };
    if (firebaseUser) {
      await upsertHabitDoc(firebaseUser.uid, next, false);
    } else {
      setHabits((prev) => prev.map((h) => (h.id === habit.id ? next : h)));
    }
    if (updatedStats.streak >= 7 && updatedStats.streak > habit.streak) {
      notify(`Milestone streak! ${habit.name} reached ${updatedStats.streak} days.`);
    }
  };

  const handleUpdateProfile = async (next: UserProfile) => {
    setProfile(next);
    if (firebaseUser) {
      await saveUserProfile(firebaseUser.uid, next);
    }
  };

  const handleRestoreBackup = async (backup: WorkspaceBackup) => {
    if (firebaseUser) {
      for (const t of backup.tasks.slice(0, 20)) {
        await upsertTaskDoc(firebaseUser.uid, { ...t, ownerId: firebaseUser.uid }, true);
      }
      for (const h of backup.habits.slice(0, 10)) {
        await upsertHabitDoc(firebaseUser.uid, { ...h, ownerId: firebaseUser.uid }, true);
      }
    } else {
      setTasks(backup.tasks.map((t) => ({ ...t, ownerId: activeUid })));
      setGoals(backup.goals.map((g) => ({ ...g, ownerId: activeUid })));
      setReminders(backup.reminders.map((r) => ({ ...r, ownerId: activeUid })));
      setJournalEntries(backup.journalEntries.map((j) => ({ ...j, ownerId: activeUid })));
      setHabits(backup.habits.map((h) => ({ ...h, ownerId: activeUid })));
    }
  };

  const handleResetDemo = () => {
    const fresh = createSeedData('demo_user', todayISO);
    setProfile(fresh.profile);
    setTasks(fresh.tasks);
    setGoals(fresh.goals);
    setReminders(fresh.reminders);
    setJournalEntries(fresh.journalEntries);
    setHabits(fresh.habits);
    saveDemoWorkspace(fresh);
    notify('Demo workspace reset to initial seed data.');
  };

  const handleLoadStarterSample = async () => {
    if (!firebaseUser) return;
    const starter: WorkspaceData = createSeedData(firebaseUser.uid, todayISO);
    await seedStarterSampleToFirestore(firebaseUser.uid, starter);
    notify('Starter sample tasks, goal, and habit added.');
  };

  // Derived metrics
  const metrics = useMemo(
    () => computeDashboardMetrics(tasks, goals, reminders, habits, todayISO),
    [tasks, goals, reminders, habits, todayISO]
  );
  const chartSeries = useMemo(
    () => buildWeeklyChartSeries(tasks, goals, todayISO, chartDays),
    [tasks, goals, todayISO, chartDays]
  );
  const badges = useMemo(
    () => computeAchievementBadges(tasks, goals, habits, journalEntries.length),
    [tasks, goals, habits, journalEntries.length]
  );
  const todayJournal = useMemo(
    () => journalEntries.find((e) => e.date === todayISO),
    [journalEntries, todayISO]
  );

  if (!authReady && !isDemoMode) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm text-slate-600 dark:text-slate-400">
        Loading workspace...
      </div>
    );
  }

  if (!firebaseUser && !isDemoMode) {
    return (
      <AuthGate
        onGoogleSignIn={handleGoogleSignIn}
        onGoogleRedirectSignIn={handleGoogleRedirectSignIn}
        onEnterDemo={handleEnterDemo}
        authLoading={authLoading}
        authError={authError}
        canRedirectFallback={canRedirectFallback}
        hostedSignInUrl={hostedSignInUrl}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onNavigate={setActiveSection}
        profile={profile}
        isDemoMode={isDemoMode && !firebaseUser}
        photoURL={firebaseUser?.photoURL}
        upcomingReminderCount={metrics.upcomingRemindersCount}
        authLoading={authLoading}
        authError={authError}
        onSignOut={() => void handleSignOut()}
        onGoogleSignIn={handleGoogleSignIn}
      />

      <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-0">
        {/* Top Bar Contract */}
        <header className="sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap">
              Cadence
            </span>
            <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
            <h1 className="font-display text-base font-semibold text-slate-900 dark:text-white truncate">
              {SECTION_TITLES[activeSection]}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setDownloadOpen(true)}
              aria-label="Download Desktop App"
              className="px-3 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">Desktop App</span>
            </button>
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open quick search"
              className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden md:inline font-mono text-[10px] text-slate-400">⌘K</kbd>
            </button>
            <button
              type="button"
              onClick={() =>
                void handleUpdateProfile({
                  ...profile,
                  theme: profile.theme === 'dark' ? 'light' : 'dark',
                })
              }
              aria-label={profile.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              {profile.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveSection('tasks');
                setTaskModalOpen(true);
              }}
              className="px-4 py-2 text-xs font-semibold text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Task</span>
            </button>
          </div>
        </header>

        {/* Due Reminder Notification Banner */}
        {dueBanner && (
          <div
            role="status"
            className="mx-6 mt-4 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-100">
              <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                <strong>Reminder due:</strong> {dueBanner.title}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSnoozeReminder(dueBanner, 15)}
                className="px-2.5 py-1 text-xs font-medium bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-md cursor-pointer"
              >
                Snooze 15m
              </button>
              <button
                type="button"
                onClick={() => void handleDismissReminder(dueBanner)}
                className="px-2.5 py-1 text-xs font-medium bg-amber-600 text-white rounded-md cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          {activeSection === 'dashboard' && (
            <DashboardView
              metrics={metrics}
              tasks={tasks}
              goals={goals}
              reminders={reminders}
              habits={habits}
              todayJournal={todayJournal}
              chartSeries={chartSeries}
              chartDays={chartDays}
              onChangeChartDays={setChartDays}
              badges={badges}
              todayISO={todayISO}
              theme={profile.theme}
              pomodoroMinutes={profile.pomodoroMinutes}
              dailyFocusGoalHours={profile.dailyFocusGoalHours}
              onNavigate={setActiveSection}
              onToggleTaskComplete={(t) => void handleToggleTaskComplete(t)}
              onToggleHabitToday={(h) => void handleToggleHabitDate(h, todayISO)}
              onLogTaskMinutes={(id, mins) => void handleLogTaskMinutes(id, mins)}
              onOpenNewTask={() => {
                setActiveSection('tasks');
                setTaskModalOpen(true);
              }}
              onNotify={(msg) => notify(msg)}
            />
          )}

          {activeSection === 'tasks' && (
            <TasksView
              tasks={tasks}
              todayISO={todayISO}
              onSaveTask={handleSaveTask}
              onDeleteTask={handleDeleteTask}
              onToggleComplete={handleToggleTaskComplete}
              onBulkComplete={handleBulkComplete}
              onBulkDelete={handleBulkDelete}
              onReorderTask={handleReorderTask}
              modalOpen={taskModalOpen}
              setModalOpen={setTaskModalOpen}
            />
          )}

          {activeSection === 'goals' && (
            <GoalsView
              goals={goals}
              todayISO={todayISO}
              onSaveGoal={handleSaveGoal}
              onDeleteGoal={handleDeleteGoal}
              onAddMilestone={handleAddMilestone}
              onToggleMilestone={handleToggleMilestone}
              onDeleteMilestone={handleDeleteMilestone}
            />
          )}

          {activeSection === 'reminders' && (
            <RemindersView
              reminders={reminders}
              todayISO={todayISO}
              onSaveReminder={handleSaveReminder}
              onDeleteReminder={handleDeleteReminder}
              onToggleActive={handleToggleReminderActive}
              onSnooze={handleSnoozeReminder}
              onDismiss={handleDismissReminder}
            />
          )}

          {activeSection === 'journal' && (
            <JournalView
              entries={journalEntries}
              todayISO={todayISO}
              onSaveEntry={handleSaveJournal}
              onDeleteEntry={handleDeleteJournal}
            />
          )}

          {activeSection === 'habits' && (
            <HabitsView
              habits={habits}
              todayISO={todayISO}
              onSaveHabit={handleSaveHabit}
              onDeleteHabit={handleDeleteHabit}
              onToggleDate={handleToggleHabitDate}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              profile={profile}
              tasks={tasks}
              goals={goals}
              reminders={reminders}
              journalEntries={journalEntries}
              habits={habits}
              isDemoMode={isDemoMode && !firebaseUser}
              authLoading={authLoading}
              authError={authError}
              canRedirectFallback={canRedirectFallback}
              hostedSignInUrl={hostedSignInUrl}
              onGoogleSignIn={handleGoogleSignIn}
              onGoogleRedirectSignIn={handleGoogleRedirectSignIn}
              onSignOut={() => void handleSignOut()}
              onUpdateProfile={handleUpdateProfile}
              onRestoreBackup={handleRestoreBackup}
              onResetDemo={handleResetDemo}
              onLoadStarterSample={handleLoadStarterSample}
            />
          )}
        </main>
      </div>

      {/* Transient Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 lg:bottom-6 right-6 z-50 px-4 py-3 rounded-xl border shadow-lg flex items-center gap-3 text-xs font-medium max-w-sm ${
            toast.type === 'error'
              ? 'bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100'
          }`}
        >
          <CheckCircle2
            className={`w-4 h-4 shrink-0 ${
              toast.type === 'error' ? 'text-red-500' : 'text-emerald-500'
            }`}
          />
          <span className="flex-1">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        tasks={tasks}
        goals={goals}
        reminders={reminders}
        journalEntries={journalEntries}
        habits={habits}
        theme={profile.theme}
        onNavigate={setActiveSection}
        onNewTask={() => {
          setActiveSection('tasks');
          setTaskModalOpen(true);
        }}
        onToggleTheme={() =>
          void handleUpdateProfile({
            ...profile,
            theme: profile.theme === 'dark' ? 'light' : 'dark',
          })
        }
        onOpenDownload={() => setDownloadOpen(true)}
      />
      <DesktopDownloadModal open={downloadOpen} onClose={() => setDownloadOpen(false)} />
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
