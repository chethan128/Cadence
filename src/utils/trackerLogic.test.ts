import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWeeklyChartSeries,
  computeAchievementBadges,
  computeDashboardMetrics,
  computeGoalProgressFromMilestones,
  computeHabitStreak,
  computeNextRecurrence,
  filterTasks,
  formatTimeRemaining,
  toggleHabitDate,
} from './trackerLogic';
import type { Goal, Habit, Milestone, Reminder, Task } from '../types/tracker';

const sampleTasks: Task[] = [
  {
    id: 't1',
    ownerId: 'u1',
    title: 'Ship API authentication',
    description: 'Verify bearer tokens',
    priority: 'High',
    category: 'Work',
    status: 'Completed',
    dueDate: '2026-12-04',
    estimatedHours: 3,
    actualHours: 2.5,
    project: 'Core Platform',
    recurrence: 'None',
    completedAt: '2026-12-04T15:00:00Z',
    sortOrder: 1,
  },
  {
    id: 't2',
    ownerId: 'u1',
    title: 'Morning mobility session',
    description: '20 min stretch',
    priority: 'Low',
    category: 'Health',
    status: 'In Progress',
    dueDate: '2026-12-04',
    estimatedHours: 0.5,
    actualHours: 0.5,
    project: 'Wellness',
    recurrence: 'Daily',
    completedAt: '',
    sortOrder: 2,
  },
  {
    id: 't3',
    ownerId: 'u1',
    title: 'Cancelled draft task',
    description: 'Dropped scope',
    priority: 'Medium',
    category: 'General',
    status: 'Cancelled',
    dueDate: '2026-12-04',
    estimatedHours: 1,
    actualHours: 0,
    project: '',
    recurrence: 'None',
    completedAt: '',
    sortOrder: 3,
  },
];

test('filterTasks filters by status, priority, category, date, and search', () => {
  const highOnly = filterTasks(sampleTasks, {
    status: 'All',
    priority: 'High',
    category: 'All',
    date: '',
    search: '',
  });
  assert.equal(highOnly.length, 1);
  assert.equal(highOnly[0].id, 't1');

  const searchResult = filterTasks(sampleTasks, {
    status: 'All',
    priority: 'All',
    category: 'All',
    date: '2026-12-04',
    search: 'mobility',
  });
  assert.equal(searchResult.length, 1);
  assert.equal(searchResult[0].id, 't2');
});

test('computeGoalProgressFromMilestones computes accurate percentage', () => {
  const milestones: Milestone[] = [
    { id: 'm1', ownerId: 'u1', goalId: 'g1', title: 'Step 1', description: '', targetDate: '2026-12-10', completed: true },
    { id: 'm2', ownerId: 'u1', goalId: 'g1', title: 'Step 2', description: '', targetDate: '2026-12-15', completed: true },
    { id: 'm3', ownerId: 'u1', goalId: 'g1', title: 'Step 3', description: '', targetDate: '2026-12-20', completed: false },
  ];
  assert.equal(computeGoalProgressFromMilestones(milestones), 67);
  assert.equal(computeGoalProgressFromMilestones([], 42), 42);
});

test('computeHabitStreak and toggleHabitDate maintain accurate streaks', () => {
  const habit: Habit = {
    id: 'h1',
    ownerId: 'u1',
    name: 'Deep Work',
    description: '90m focus',
    frequency: 'Daily',
    targetCount: 1,
    streak: 2,
    bestStreak: 4,
    completedDates: ['2026-12-02', '2026-12-03'],
  };
  assert.equal(computeHabitStreak(habit.completedDates, '2026-12-04'), 2);
  const toggled = toggleHabitDate(habit, '2026-12-04', '2026-12-04');
  assert.equal(toggled.streak, 3);
  assert.equal(toggled.bestStreak, 4);
  assert.equal(toggled.completedDates.includes('2026-12-04'), true);
});

test('formatTimeRemaining and computeNextRecurrence calculate countdowns cleanly', () => {
  const now = new Date('2026-12-04T10:00:00');
  assert.equal(formatTimeRemaining('2026-12-04T10:45:00', now), 'in 45m');
  assert.equal(formatTimeRemaining('2026-12-04T09:30:00', now), '30m overdue');
  assert.equal(computeNextRecurrence('2026-12-04T09:00', 'Daily'), '2026-12-05T09:00');
});

test('computeDashboardMetrics and buildWeeklyChartSeries exclude cancelled tasks and aggregate hours', () => {
  const goals: Goal[] = [
    {
      id: 'g1',
      ownerId: 'u1',
      title: 'Launch Beta',
      description: '',
      category: 'Work',
      priority: 'High',
      targetDate: '2026-12-30',
      progress: 80,
      status: 'Active',
      milestones: [],
    },
  ];
  const reminders: Reminder[] = [
    {
      id: 'r1',
      ownerId: 'u1',
      title: 'Standup',
      description: '',
      remindAt: '2026-12-04T12:00',
      active: true,
      recurrence: 'Daily',
      snoozedUntil: '',
      dismissed: false,
    },
  ];
  const habits: Habit[] = [
    {
      id: 'h1',
      ownerId: 'u1',
      name: 'Read',
      description: '',
      frequency: 'Daily',
      targetCount: 1,
      streak: 7,
      bestStreak: 7,
      completedDates: ['2026-12-04'],
    },
  ];

  const metrics = computeDashboardMetrics(sampleTasks, goals, reminders, habits, '2026-12-04');
  assert.equal(metrics.totalTasks, 2);
  assert.equal(metrics.completedTodayCount, 1);
  assert.equal(metrics.hoursWorkedToday, 3);
  assert.equal(metrics.habitsCompletedToday, 1);

  const series = buildWeeklyChartSeries(sampleTasks, goals, '2026-12-04', 7);
  assert.equal(series.length, 7);
  assert.equal(series[6].tasksCompleted, 1);

  const badges = computeAchievementBadges(sampleTasks, goals, habits, 3);
  assert.equal(badges.find((b) => b.id === 'streak-7')?.earned, true);
  assert.equal(badges.find((b) => b.id === 'reflective-mind')?.earned, true);
});

test('sortTasks orders by priority and hours, and getMonthCalendarDays builds valid weeks', async () => {
  const { sortTasks, getMonthCalendarDays } = await import('./trackerLogic');
  const byPriority = sortTasks(sampleTasks, 'priority');
  assert.equal(byPriority[0].priority, 'High');
  assert.equal(byPriority[2].priority, 'Low');

  const byHours = sortTasks(sampleTasks, 'hours');
  assert.equal(byHours[0].id, 't1');

  const decCells = getMonthCalendarDays('2026-12');
  assert.equal(decCells.length % 7, 0);
  const numbered = decCells.filter((c) => c.dayNum !== null);
  assert.equal(numbered.length, 31);
  assert.equal(numbered[0].dateISO, '2026-12-01');
  assert.equal(numbered[30].dateISO, '2026-12-31');
});
