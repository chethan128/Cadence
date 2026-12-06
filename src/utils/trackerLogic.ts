import type {
  AchievementBadge,
  DashboardMetrics,
  DayChartPoint,
  Goal,
  Habit,
  Milestone,
  Reminder,
  Task,
  TaskFilter,
} from '../types/tracker';

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseISO: string, offsetDays: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + offsetDays);
  return formatDateISO(dt);
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '');
  return (cleaned || `item_${Date.now()}`).slice(0, 128);
}

export type TaskSortOption = 'manual' | 'dueDate' | 'priority' | 'hours';

const PRIORITY_RANK: Record<Task['priority'], number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

export function sortTasks(tasks: Task[], sortBy: TaskSortOption): Task[] {
  const copy = [...tasks];
  if (sortBy === 'dueDate') {
    return copy.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.sortOrder - b.sortOrder);
  }
  if (sortBy === 'priority') {
    return copy.sort(
      (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.dueDate.localeCompare(b.dueDate)
    );
  }
  if (sortBy === 'hours') {
    return copy.sort(
      (a, b) => b.estimatedHours - a.estimatedHours || a.sortOrder - b.sortOrder
    );
  }
  return copy.sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getMonthCalendarDays(yearMonth: string): Array<{ dateISO: string | null; dayNum: number | null }> {
  const [yStr, mStr] = yearMonth.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!year || !month || month < 1 || month > 12) return [];
  const firstDay = new Date(year, month - 1, 1);
  const startWeekday = firstDay.getDay(); // 0=Sun
  const daysInMonth = new Date(year, month, 0).getDate();

  const cells: Array<{ dateISO: string | null; dayNum: number | null }> = [];
  for (let i = 0; i < startWeekday; i++) {
    cells.push({ dateISO: null, dayNum: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const mm = String(month).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    cells.push({ dateISO: `${year}-${mm}-${dd}`, dayNum: d });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ dateISO: null, dayNum: null });
  }
  return cells;
}

export function filterTasks(tasks: Task[], filter: TaskFilter): Task[] {
  const searchLower = filter.search.trim().toLowerCase();
  return tasks
    .filter((task) => {
      if (filter.status !== 'All' && task.status !== filter.status) return false;
      if (filter.priority !== 'All' && task.priority !== filter.priority) return false;
      if (filter.category !== 'All' && task.category !== filter.category) return false;
      if (filter.date && task.dueDate !== filter.date) return false;
      if (searchLower) {
        const hay = `${task.title} ${task.description} ${task.project} ${task.category}`.toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }
      return true;
    })
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function computeGoalProgressFromMilestones(milestones: Milestone[], fallbackProgress = 0): number {
  if (milestones.length === 0) {
    return Math.max(0, Math.min(100, Math.round(fallbackProgress)));
  }
  const completedCount = milestones.filter((m) => m.completed).length;
  return Math.round((completedCount / milestones.length) * 100);
}

export function computeHabitStreak(completedDates: string[], todayISO: string): number {
  if (completedDates.length === 0) return 0;
  const uniqueSet = new Set(completedDates);
  let cursor = uniqueSet.has(todayISO) ? todayISO : addDaysISO(todayISO, -1);
  if (!uniqueSet.has(cursor)) return 0;
  let streak = 0;
  while (uniqueSet.has(cursor)) {
    streak += 1;
    cursor = addDaysISO(cursor, -1);
  }
  return streak;
}

export function toggleHabitDate(
  habit: Habit,
  dateISO: string,
  todayISO: string
): Pick<Habit, 'completedDates' | 'streak' | 'bestStreak'> {
  const exists = habit.completedDates.includes(dateISO);
  const nextDates = exists
    ? habit.completedDates.filter((d) => d !== dateISO)
    : [...habit.completedDates, dateISO].sort().slice(-366);
  const nextStreak = computeHabitStreak(nextDates, todayISO);
  const nextBest = Math.max(habit.bestStreak, nextStreak);
  return {
    completedDates: nextDates,
    streak: nextStreak,
    bestStreak: nextBest,
  };
}

export function getEffectiveReminderTime(reminder: Reminder): Date {
  const target = reminder.snoozedUntil ? reminder.snoozedUntil : reminder.remindAt;
  return new Date(target);
}

export function formatTimeRemaining(targetISO: string, now: Date): string {
  const targetMs = new Date(targetISO).getTime();
  if (Number.isNaN(targetMs)) return 'Invalid time';
  const diffMs = targetMs - now.getTime();
  if (diffMs <= 0) {
    const minsAgo = Math.abs(Math.round(diffMs / 60000));
    if (minsAgo < 1) return 'Due now';
    if (minsAgo < 60) return `${minsAgo}m overdue`;
    const hrsAgo = Math.floor(minsAgo / 60);
    if (hrsAgo < 24) return `${hrsAgo}h overdue`;
    return `${Math.floor(hrsAgo / 24)}d overdue`;
  }
  const totalMins = Math.ceil(diffMs / 60000);
  if (totalMins < 60) return `in ${totalMins}m`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs < 24) return mins > 0 ? `in ${hrs}h ${mins}m` : `in ${hrs}h`;
  const days = Math.floor(hrs / 24);
  const remHrs = hrs % 24;
  return remHrs > 0 ? `in ${days}d ${remHrs}h` : `in ${days}d`;
}

export function computeNextRecurrence(isoDateTime: string, recurrence: Reminder['recurrence']): string {
  const dt = new Date(isoDateTime);
  if (Number.isNaN(dt.getTime())) return isoDateTime;
  if (recurrence === 'Daily') dt.setDate(dt.getDate() + 1);
  else if (recurrence === 'Weekly') dt.setDate(dt.getDate() + 7);
  else if (recurrence === 'Monthly') dt.setMonth(dt.getMonth() + 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

export function computeDashboardMetrics(
  tasks: Task[],
  goals: Goal[],
  reminders: Reminder[],
  habits: Habit[],
  todayISO: string
): DashboardMetrics {
  const activeTasks = tasks.filter((t) => t.status !== 'Cancelled');
  const dueTodayCount = activeTasks.filter((t) => t.dueDate === todayISO).length;
  const completedTodayTasks = tasks.filter(
    (t) =>
      t.status === 'Completed' &&
      (t.completedAt.startsWith(todayISO) || t.dueDate === todayISO)
  );
  const inProgressCount = tasks.filter((t) => t.status === 'In Progress').length;
  const activeGoals = goals.filter((g) => g.status === 'Active');
  const upcomingRemindersCount = reminders.filter((r) => r.active && !r.dismissed).length;
  const hoursWorkedToday = Number(
    completedTodayTasks
      .concat(tasks.filter((t) => t.status === 'In Progress' && t.dueDate === todayISO))
      .reduce((sum, t) => sum + (Number(t.actualHours) || 0), 0)
      .toFixed(1)
  );
  const habitsCompletedToday = habits.filter((h) => h.completedDates.includes(todayISO)).length;

  const taskRate = dueTodayCount > 0 ? Math.min(1, completedTodayTasks.length / dueTodayCount) : 1;
  const habitRate = habits.length > 0 ? habitsCompletedToday / habits.length : 1;
  const goalAvg =
    activeGoals.length > 0
      ? activeGoals.reduce((sum, g) => sum + g.progress, 0) / (activeGoals.length * 100)
      : 0.5;
  const productivityScore = Math.round((taskRate * 0.45 + habitRate * 0.35 + goalAvg * 0.2) * 100);

  return {
    totalTasks: activeTasks.length,
    dueTodayCount,
    completedTodayCount: completedTodayTasks.length,
    inProgressCount,
    activeGoalsCount: activeGoals.length,
    upcomingRemindersCount,
    hoursWorkedToday,
    habitsCompletedToday,
    totalHabits: habits.length,
    productivityScore,
  };
}

export function buildWeeklyChartSeries(
  tasks: Task[],
  goals: Goal[],
  todayISO: string,
  days = 7
): DayChartPoint[] {
  const activeGoals = goals.filter((g) => g.status !== 'Archived');
  const avgGoalProgress =
    activeGoals.length > 0
      ? Math.round(activeGoals.reduce((sum, g) => sum + g.progress, 0) / activeGoals.length)
      : 0;

  const series: DayChartPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const dateISO = addDaysISO(todayISO, -i);
    const [y, m, d] = dateISO.split('-').map(Number);
    const label = new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short' });
    const dayTasks = tasks.filter(
      (t) =>
        t.status === 'Completed' &&
        (t.completedAt.startsWith(dateISO) || (!t.completedAt && t.dueDate === dateISO))
    );
    const hoursWorked = Number(
      tasks
        .filter((t) => (t.dueDate === dateISO || t.completedAt.startsWith(dateISO)) && t.status !== 'Cancelled')
        .reduce((sum, t) => sum + (Number(t.actualHours) || 0), 0)
        .toFixed(1)
    );
    const trendStep = Math.max(0, Math.min(100, avgGoalProgress - i * 2));
    series.push({
      date: dateISO,
      label,
      tasksCompleted: dayTasks.length,
      hoursWorked,
      goalAvgProgress: trendStep,
    });
  }
  return series;
}

export function computeAchievementBadges(
  tasks: Task[],
  goals: Goal[],
  habits: Habit[],
  journalCount: number
): AchievementBadge[] {
  const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
  const maxStreak = habits.reduce((max, h) => Math.max(max, h.bestStreak, h.streak), 0);
  const completedGoals = goals.filter((g) => g.status === 'Completed' || g.progress === 100).length;

  return [
    {
      id: 'first-step',
      title: 'Momentum Starter',
      description: 'Complete at least 3 tasks',
      earned: completedTasks >= 3,
    },
    {
      id: 'streak-7',
      title: 'Seven-Day Cadence',
      description: 'Maintain a 7-day habit streak',
      earned: maxStreak >= 7,
    },
    {
      id: 'goal-finisher',
      title: 'Milestone Finisher',
      description: 'Reach 100% on a long-term goal',
      earned: completedGoals >= 1,
    },
    {
      id: 'reflective-mind',
      title: 'Consistent Reflection',
      description: 'Record 3 or more daily journal entries',
      earned: journalCount >= 3,
    },
  ];
}
