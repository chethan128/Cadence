import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Circle,
  Edit3,
  LayoutGrid,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { Category, Goal, GoalStatus, Milestone, Priority } from '../types/tracker';

interface GoalsViewProps {
  goals: Goal[];
  todayISO: string;
  onSaveGoal: (
    goal: Omit<Goal, 'id' | 'ownerId' | 'milestones'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteGoal: (goal: Goal) => Promise<void>;
  onAddMilestone: (
    goalId: string,
    milestone: Omit<Milestone, 'id' | 'ownerId' | 'goalId'>
  ) => Promise<void>;
  onToggleMilestone: (goalId: string, milestone: Milestone) => Promise<void>;
  onDeleteMilestone: (goalId: string, milestoneId: string) => Promise<void>;
}

const CATEGORIES: Category[] = ['General', 'Work', 'Personal', 'Health', 'Learning', 'Finance'];
const PRIORITIES: Priority[] = ['High', 'Medium', 'Low'];

const PRIORITY_TEXT: Record<Priority, string> = {
  High: 'text-red-600 dark:text-red-400',
  Medium: 'text-amber-600 dark:text-amber-400',
  Low: 'text-emerald-600 dark:text-emerald-400',
};

export function GoalsView({
  goals,
  todayISO,
  onSaveGoal,
  onDeleteGoal,
  onAddMilestone,
  onToggleMilestone,
  onDeleteMilestone,
}: GoalsViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<Category | 'All'>('All');
  const [viewMode, setViewMode] = useState<'cards' | 'timeline'>('cards');
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [milestoneGoalId, setMilestoneGoalId] = useState<string | null>(null);

  // Goal form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Category>('Work');
  const [priority, setPriority] = useState<Priority>('High');
  const [targetDate, setTargetDate] = useState(todayISO);
  const [progress, setProgress] = useState('0');
  const [status, setStatus] = useState<GoalStatus>('Active');
  const [goalError, setGoalError] = useState('');

  // Milestone form state
  const [msTitle, setMsTitle] = useState('');
  const [msDesc, setMsDesc] = useState('');
  const [msDate, setMsDate] = useState(todayISO);
  const [msError, setMsError] = useState('');

  const filteredGoals = useMemo(() => {
    return goals
      .filter((g) => categoryFilter === 'All' || g.category === categoryFilter)
      .sort((a, b) => a.targetDate.localeCompare(b.targetDate));
  }, [goals, categoryFilter]);

  const openCreateGoal = () => {
    setEditingGoal(null);
    setTitle('');
    setDescription('');
    setCategory('Work');
    setPriority('High');
    setTargetDate(todayISO);
    setProgress('0');
    setStatus('Active');
    setGoalError('');
    setGoalModalOpen(true);
  };

  const openEditGoal = (g: Goal) => {
    setEditingGoal(g);
    setTitle(g.title);
    setDescription(g.description);
    setCategory(g.category);
    setPriority(g.priority);
    setTargetDate(g.targetDate);
    setProgress(String(g.progress));
    setStatus(g.status);
    setGoalError('');
    setGoalModalOpen(true);
  };

  const submitGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setGoalError('Goal title is required.');
      return;
    }
    const pct = Math.max(0, Math.min(100, Number(progress) || 0));
    await onSaveGoal(
      {
        title: title.trim(),
        description: description.trim(),
        category,
        priority,
        targetDate: targetDate || todayISO,
        progress: pct,
        status: pct === 100 && status === 'Active' ? 'Completed' : status,
      },
      editingGoal?.id
    );
    setGoalModalOpen(false);
  };

  const submitMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!milestoneGoalId) return;
    if (!msTitle.trim()) {
      setMsError('Milestone title is required.');
      return;
    }
    await onAddMilestone(milestoneGoalId, {
      title: msTitle.trim(),
      description: msDesc.trim(),
      targetDate: msDate || todayISO,
      completed: false,
    });
    setMsTitle('');
    setMsDesc('');
    setMsDate(todayISO);
    setMsError('');
    setMilestoneGoalId(null);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {(['All', ...CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                viewMode === 'cards'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Goals</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                viewMode === 'timeline'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Timeline</span>
            </button>
          </div>

          <button
            type="button"
            onClick={openCreateGoal}
            className="px-4 py-2 text-xs font-medium text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Goal</span>
          </button>
        </div>
      </section>

      {filteredGoals.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No goals found in this category
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Create a goal and break it down into trackable milestones.
          </p>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredGoals.map((goal) => {
            const doneMs = goal.milestones.filter((m) => m.completed).length;
            return (
              <article
                key={goal.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                      {goal.title}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className={`font-medium ${PRIORITY_TEXT[goal.priority]}`}>
                        {goal.priority} priority
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{goal.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{goal.status}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Target {goal.targetDate}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditGoal(goal)}
                      aria-label={`Edit goal "${goal.title}"`}
                      className="p-2 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteGoal(goal)}
                      aria-label={`Delete goal "${goal.title}"`}
                      className="p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {goal.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {goal.description}
                  </p>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">
                      Progress ({doneMs}/{goal.milestones.length} milestones)
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {goal.progress}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-600 to-violet-600 transition-all duration-300"
                      style={{ width: `${goal.progress}%` }}
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Milestones
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setMilestoneGoalId(goal.id);
                        setMsTitle('');
                        setMsDesc('');
                        setMsDate(goal.targetDate || todayISO);
                        setMsError('');
                      }}
                      className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Milestone</span>
                    </button>
                  </div>

                  {goal.milestones.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No milestones yet. Add one to automate progress tracking.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                      {goal.milestones.map((ms) => (
                        <li key={ms.id} className="py-2.5 flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => void onToggleMilestone(goal.id, ms)}
                            aria-label={
                              ms.completed
                                ? `Mark milestone "${ms.title}" incomplete`
                                : `Complete milestone "${ms.title}"`
                            }
                            className="flex items-start gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                          >
                            {ms.completed ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                            ) : (
                              <Circle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <p
                                className={`text-xs font-medium ${
                                  ms.completed
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : 'text-slate-800 dark:text-slate-200'
                                }`}
                              >
                                {ms.title}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {ms.description ? `${ms.description} · ` : ''}
                                <span className="font-mono tabular-nums">Target {ms.targetDate}</span>
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteMilestone(goal.id, ms.id)}
                            aria-label={`Delete milestone "${ms.title}"`}
                            className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Timeline View */
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Goal &amp; Milestone Timeline
          </h2>
          <ol className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredGoals.map((goal) => (
              <li key={goal.id} className="py-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-3 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  Target {goal.targetDate}
                </div>
                <div className="md:col-span-6 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {goal.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {goal.category} · {goal.milestones.filter((m) => m.completed).length}/
                    {goal.milestones.length} milestones complete
                  </p>
                </div>
                <div className="md:col-span-3 flex items-center gap-3">
                  <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-600 to-violet-600"
                      style={{ width: `${goal.progress}%` }}
                    />
                  </div>
                  <span className="font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300 w-10 text-right">
                    {goal.progress}%
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Goal Modal */}
      {goalModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="goal-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 id="goal-modal-title" className="text-base font-semibold text-slate-900 dark:text-white">
                {editingGoal ? 'Edit Goal' : 'Create Goal'}
              </h2>
              <button
                type="button"
                onClick={() => setGoalModalOpen(false)}
                aria-label="Close goal dialog"
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {goalError && (
              <div role="alert" className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                {goalError}
              </div>
            )}
            <form onSubmit={(e) => void submitGoal(e)} className="space-y-4">
              <div>
                <label htmlFor="goal-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Goal Title
                </label>
                <input
                  id="goal-title"
                  type="text"
                  required
                  maxLength={160}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Launch Mobile Beta"
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="goal-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  id="goal-desc"
                  rows={3}
                  maxLength={2000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="goal-cat" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    id="goal-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Category)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="goal-prio" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    id="goal-prio"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Priority)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="goal-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Target Date
                  </label>
                  <input
                    id="goal-date"
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="goal-progress" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Progress (0–100%)
                  </label>
                  <input
                    id="goal-progress"
                    type="number"
                    min="0"
                    max="100"
                    value={progress}
                    onChange={(e) => setProgress(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGoalModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 cursor-pointer"
                >
                  {editingGoal ? 'Save Goal' : 'Create Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Milestone Modal */}
      {milestoneGoalId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ms-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="ms-modal-title" className="text-base font-semibold text-slate-900 dark:text-white">
                Add Milestone
              </h2>
              <button
                type="button"
                onClick={() => setMilestoneGoalId(null)}
                aria-label="Close milestone dialog"
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {msError && (
              <div role="alert" className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                {msError}
              </div>
            )}
            <form onSubmit={(e) => void submitMilestone(e)} className="space-y-4">
              <div>
                <label htmlFor="ms-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Milestone Title
                </label>
                <input
                  id="ms-title"
                  type="text"
                  required
                  maxLength={160}
                  value={msTitle}
                  onChange={(e) => setMsTitle(e.target.value)}
                  placeholder="e.g., Complete API documentation"
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="ms-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <input
                  id="ms-desc"
                  type="text"
                  maxLength={1000}
                  value={msDesc}
                  onChange={(e) => setMsDesc(e.target.value)}
                  placeholder="Optional details"
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="ms-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Target Date
                </label>
                <input
                  id="ms-date"
                  type="date"
                  value={msDate}
                  onChange={(e) => setMsDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMilestoneGoalId(null)}
                  className="px-4 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 cursor-pointer"
                >
                  Add Milestone
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
