export type Priority = 'High' | 'Medium' | 'Low';
export type Category = 'General' | 'Work' | 'Personal' | 'Health' | 'Learning' | 'Finance';
export type TaskStatus = 'Pending' | 'In Progress' | 'Completed' | 'Cancelled';
export type Recurrence = 'None' | 'Daily' | 'Weekly' | 'Monthly';
export type GoalStatus = 'Active' | 'Completed' | 'Archived';
export type ReminderRecurrence = 'Once' | 'Daily' | 'Weekly' | 'Monthly';
export type HabitFrequency = 'Daily' | 'Weekly' | 'Monthly';
export type JournalMood = 'Energized' | 'Focused' | 'Calm' | 'Tired' | 'Stressed';
export type ThemeMode = 'light' | 'dark';

export type NavSection =
  | 'dashboard'
  | 'tasks'
  | 'goals'
  | 'reminders'
  | 'journal'
  | 'habits'
  | 'settings';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  theme: ThemeMode;
  pomodoroMinutes: number;
  dailyFocusGoalHours: number;
}

export interface Task {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  priority: Priority;
  category: Category;
  status: TaskStatus;
  dueDate: string; // YYYY-MM-DD
  estimatedHours: number;
  actualHours: number;
  project: string;
  recurrence: Recurrence;
  completedAt: string; // ISO string or ''
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Milestone {
  id: string;
  ownerId: string;
  goalId: string;
  title: string;
  description: string;
  targetDate: string; // YYYY-MM-DD
  completed: boolean;
}

export interface Goal {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  category: Category;
  priority: Priority;
  targetDate: string; // YYYY-MM-DD
  progress: number; // 0-100
  status: GoalStatus;
  milestones: Milestone[];
}

export interface Reminder {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  remindAt: string; // YYYY-MM-DDTHH:mm
  active: boolean;
  recurrence: ReminderRecurrence;
  snoozedUntil: string;
  dismissed: boolean;
}

export interface JournalEntry {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  title: string;
  content: string;
  prompt: string;
  mood: JournalMood;
  attachmentLabels: string[];
}

export interface Habit {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  frequency: HabitFrequency;
  targetCount: number;
  streak: number;
  bestStreak: number;
  completedDates: string[]; // YYYY-MM-DD
}

export interface TaskFilter {
  status: TaskStatus | 'All';
  priority: Priority | 'All';
  category: Category | 'All';
  date: string; // '' for all or YYYY-MM-DD
  search: string;
}

export interface DashboardMetrics {
  totalTasks: number;
  dueTodayCount: number;
  completedTodayCount: number;
  inProgressCount: number;
  activeGoalsCount: number;
  upcomingRemindersCount: number;
  hoursWorkedToday: number;
  habitsCompletedToday: number;
  totalHabits: number;
  productivityScore: number;
}

export interface DayChartPoint {
  date: string;
  label: string;
  tasksCompleted: number;
  hoursWorked: number;
  goalAvgProgress: number;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  earned: boolean;
}
