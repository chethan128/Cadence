import { Suspense, lazy } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Plus,
  Target,
} from 'lucide-react';
import type {
  AchievementBadge,
  DashboardMetrics,
  DayChartPoint,
  Goal,
  Habit,
  JournalEntry,
  NavSection,
  Reminder,
  Task,
  ThemeMode,
} from '../types/tracker';
import { formatTimeRemaining } from '../utils/trackerLogic';
import { PomodoroWidget } from './PomodoroWidget';

const WeeklyCharts = lazy(() =>
  import('./WeeklyCharts').then((mod) => ({ default: mod.WeeklyCharts }))
);

interface DashboardViewProps {
  metrics: DashboardMetrics;
  tasks: Task[];
  goals: Goal[];
  reminders: Reminder[];
  habits: Habit[];
  todayJournal?: JournalEntry;
  chartSeries: DayChartPoint[];
  chartDays: 7 | 30;
  onChangeChartDays: (days: 7 | 30) => void;
  badges: AchievementBadge[];
  todayISO: string;
  theme: ThemeMode;
  pomodoroMinutes: number;
  dailyFocusGoalHours: number;
  onNavigate: (section: NavSection) => void;
  onToggleTaskComplete: (task: Task) => void;
  onToggleHabitToday: (habit: Habit) => void;
  onLogTaskMinutes: (taskId: string, minutes: number) => void;
  onOpenNewTask: () => void;
  onNotify: (msg: string) => void;
}

const PRIORITY_TEXT: Record<Task['priority'], string> = {
  High: 'text-red-600 dark:text-red-400',
  Medium: 'text-amber-600 dark:text-amber-400',
  Low: 'text-emerald-600 dark:text-emerald-400',
};

export function DashboardView({
  metrics,
  tasks,
  goals,
  reminders,
  habits,
  todayJournal,
  chartSeries,
  chartDays,
  onChangeChartDays,
  badges,
  todayISO,
  theme,
  pomodoroMinutes,
  dailyFocusGoalHours,
  onNavigate,
  onToggleTaskComplete,
  onToggleHabitToday,
  onLogTaskMinutes,
  onOpenNewTask,
  onNotify,
}: DashboardViewProps) {
  const todayTasks = tasks
    .filter((t) => t.status !== 'Cancelled' && (t.dueDate === todayISO || t.status === 'In Progress'))
    .slice(0, 6);
  const upcomingQueue = tasks
    .filter((t) => t.status === 'Pending' && t.dueDate > todayISO)
    .slice(0, 3);
  const activeGoals = goals.filter((g) => g.status === 'Active').slice(0, 3);
  const upcomingReminders = reminders
    .filter((r) => r.active && !r.dismissed)
    .sort((a, b) => a.remindAt.localeCompare(b.remindAt))
    .slice(0, 4);

  const now = new Date();
  const focusProgressPct = Math.min(
    100,
    Math.round((metrics.hoursWorkedToday / Math.max(1, dailyFocusGoalHours)) * 100)
  );

  // Monthly totals from existing data
  const monthPrefix = todayISO.slice(0, 7);
  const monthlyCompleted = tasks.filter(
    (t) =>
      t.status === 'Completed' &&
      (t.completedAt.startsWith(monthPrefix) || t.dueDate.startsWith(monthPrefix))
  ).length;
  const monthlyHours = Number(
    tasks
      .filter((t) => t.dueDate.startsWith(monthPrefix) && t.status !== 'Cancelled')
      .reduce((sum, t) => sum + (Number(t.actualHours) || 0), 0)
      .toFixed(1)
  );

  return (
    <div className="space-y-8">
      {/* KPI Overview Strip */}
      <section aria-label="Daily overview metrics" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('tasks')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 rounded-xl p-4 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Tasks</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {metrics.totalTasks}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Active backlog</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tasks')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 rounded-xl p-4 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Due Today</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-blue-600 dark:text-blue-400">
            {metrics.dueTodayCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Scheduled {todayISO}</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tasks')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 rounded-xl p-4 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completed Today</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {metrics.completedTodayCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {monthlyCompleted} this month
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tasks')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 rounded-xl p-4 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">In Progress</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
            {metrics.inProgressCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {metrics.hoursWorkedToday}h logged today
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('goals')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 rounded-xl p-4 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Goals</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
            {metrics.activeGoalsCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {metrics.habitsCompletedToday}/{metrics.totalHabits} habits done
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reminders')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 rounded-xl p-4 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Daily Pace</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {metrics.productivityScore}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {metrics.upcomingRemindersCount} reminders active
          </p>
        </button>
      </section>

      {/* Primary Two-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Today's Tasks & Focus */}
        <section className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Today&apos;s Priorities
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {metrics.hoursWorkedToday}h of {dailyFocusGoalHours}h daily target · {monthlyHours}h logged this month
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                View all
              </button>
              <button
                type="button"
                onClick={onOpenNewTask}
                className="px-3 py-1.5 text-xs font-medium text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Task</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Daily work progress</span>
              <span className="font-mono tabular-nums">{focusProgressPct}%</span>
            </div>
            <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-600 to-violet-600 transition-all duration-300"
                style={{ width: `${focusProgressPct}%` }}
              />
            </div>
          </div>

          {todayTasks.length === 0 ? (
            <div className="py-10 text-center border-t border-slate-100 dark:border-slate-800">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No tasks scheduled for today
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Add a task to anchor your daily work plan.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {todayTasks.map((task) => {
                const done = task.status === 'Completed';
                return (
                  <li key={task.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => onToggleTaskComplete(task)}
                        aria-label={
                          done ? `Mark "${task.title}" incomplete` : `Complete "${task.title}"`
                        }
                        className="mt-0.5 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer shrink-0"
                      >
                        {done ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium truncate ${
                            done
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className={`font-medium ${PRIORITY_TEXT[task.priority]}`}>
                            {task.priority} priority
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{task.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{task.status}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {task.actualHours}/{task.estimatedHours}h
                          </span>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {upcomingQueue.length > 0 && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Next Up
                </h3>
                <span className="text-xs text-slate-400 font-mono tabular-nums">
                  {upcomingQueue.length} queued
                </span>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {upcomingQueue.map((task) => (
                  <li key={task.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                    <span className="text-slate-700 dark:text-slate-300 truncate">{task.title}</span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                      {task.dueDate} · {task.estimatedHours}h est
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Right Stack: Pomodoro + Reminders + Habits + Journal */}
        <div className="xl:col-span-5 space-y-6">
          <PomodoroWidget
            defaultMinutes={pomodoroMinutes}
            activeTasks={tasks.filter((t) => t.status !== 'Completed' && t.status !== 'Cancelled')}
            onSessionComplete={(mins, linkedTaskId) => {
              if (linkedTaskId) {
                onLogTaskMinutes(linkedTaskId, mins);
              } else {
                onNotify(`Completed a ${mins}-minute focus block. Take a short break.`);
              }
            }}
            onQuickLogFocus={onLogTaskMinutes}
          />

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-500" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Today&apos;s Habits
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('habits')}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Manage
              </button>
            </div>
            {habits.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Create a habit to start tracking daily streaks.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {habits.map((habit) => {
                  const checkedToday = habit.completedDates.includes(todayISO);
                  return (
                    <li key={habit.id} className="py-2.5 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onToggleHabitToday(habit)}
                        aria-label={`Toggle habit "${habit.name}" for today`}
                        className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                      >
                        {checkedToday ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <span className="text-sm text-slate-800 dark:text-slate-200 truncate">
                          {habit.name}
                        </span>
                      </button>
                      <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {habit.streak}d streak
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Upcoming Reminders
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('reminders')}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Schedule
              </button>
            </div>
            {upcomingReminders.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No upcoming reminders queued.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {upcomingReminders.map((rem) => {
                  const target = rem.snoozedUntil || rem.remindAt;
                  return (
                    <li key={rem.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                          {rem.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {rem.recurrence} · {target.replace('T', ' ')}
                        </p>
                      </div>
                      <span className="font-mono text-xs tabular-nums text-indigo-600 dark:text-indigo-400 shrink-0 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatTimeRemaining(target, now)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Goals Progress + Today's Journal + Achievements */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Active Goals
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              All goals
            </button>
          </div>
          {activeGoals.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No active goals yet. Create a goal with milestones to track progress.
            </p>
          ) : (
            <div className="space-y-4">
              {activeGoals.map((goal) => (
                <div key={goal.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {goal.title}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                      {goal.progress}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-600 to-violet-600 transition-all duration-300"
                      style={{ width: `${goal.progress}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {goal.category} · Target {goal.targetDate}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Daily Journal ({todayISO})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('journal')}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              {todayJournal ? 'Edit entry' : 'Write entry'}
            </button>
          </div>
          {todayJournal ? (
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {todayJournal.title}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mood: {todayJournal.mood}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-4 whitespace-pre-line leading-relaxed">
                {todayJournal.content.replace(/^#{1,3}\s+/gm, '')}
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              No reflection recorded yet for today. Capture key wins, lessons, and tomorrow&apos;s anchor task.
            </p>
          )}
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-500" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Achievements
            </h2>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {badges.map((badge) => (
              <li key={badge.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {badge.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {badge.description}
                  </p>
                </div>
                <span
                  className={`text-xs font-medium shrink-0 ${
                    badge.earned
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {badge.earned ? 'Earned' : 'Locked'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Weekly Analytics Charts */}
      <Suspense
        fallback={
          <div className="h-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex items-center justify-center text-sm text-slate-500">
            Loading productivity analytics...
          </div>
        }
      >
        <WeeklyCharts
          series={chartSeries}
          theme={theme}
          chartDays={chartDays}
          onChangeChartDays={onChangeChartDays}
        />
      </Suspense>
    </div>
  );
}
