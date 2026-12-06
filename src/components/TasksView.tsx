import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  Circle,
  Edit3,
  List,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Category,
  Priority,
  Recurrence,
  Task,
  TaskFilter,
  TaskStatus,
} from '../types/tracker';
import { filterTasks, sortTasks, type TaskSortOption } from '../utils/trackerLogic';

interface TasksViewProps {
  tasks: Task[];
  todayISO: string;
  onSaveTask: (task: Omit<Task, 'id' | 'ownerId' | 'sortOrder'>, existingId?: string) => Promise<void>;
  onDeleteTask: (task: Task) => Promise<void>;
  onToggleComplete: (task: Task) => Promise<void>;
  onBulkComplete: (taskIds: string[]) => Promise<void>;
  onBulkDelete: (taskIds: string[]) => Promise<void>;
  onReorderTask: (taskId: string, direction: 'up' | 'down') => Promise<void>;
  modalOpen: boolean;
  setModalOpen: (open: boolean) => void;
}

const CATEGORIES: Category[] = ['General', 'Work', 'Personal', 'Health', 'Learning', 'Finance'];
const PRIORITIES: Priority[] = ['High', 'Medium', 'Low'];
const STATUSES: TaskStatus[] = ['Pending', 'In Progress', 'Completed', 'Cancelled'];
const RECURRENCES: Recurrence[] = ['None', 'Daily', 'Weekly', 'Monthly'];

const PRIORITY_COLOR: Record<Priority, string> = {
  High: 'text-red-600 dark:text-red-400',
  Medium: 'text-amber-600 dark:text-amber-400',
  Low: 'text-emerald-600 dark:text-emerald-400',
};

const STATUS_COLOR: Record<TaskStatus, string> = {
  Pending: 'text-blue-600 dark:text-blue-400',
  'In Progress': 'text-amber-600 dark:text-amber-400',
  Completed: 'text-emerald-600 dark:text-emerald-400',
  Cancelled: 'text-slate-500 dark:text-slate-400',
};

export function TasksView({
  tasks,
  todayISO,
  onSaveTask,
  onDeleteTask,
  onToggleComplete,
  onBulkComplete,
  onBulkDelete,
  onReorderTask,
  modalOpen,
  setModalOpen,
}: TasksViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TaskFilter['status']>('All');
  const [priorityFilter, setPriorityFilter] = useState<TaskFilter['priority']>('All');
  const [categoryFilter, setCategoryFilter] = useState<TaskFilter['category']>('All');
  const [dateFilter, setDateFilter] = useState('');
  const [quickPreset, setQuickPreset] = useState<'none' | 'today' | 'overdue' | 'high'>('none');
  const [sortBy, setSortBy] = useState<TaskSortOption>('manual');
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // Quick-add bar state
  const [quickTitle, setQuickTitle] = useState('');
  const [quickPriority, setQuickPriority] = useState<Priority>('Medium');
  const [quickCategory, setQuickCategory] = useState<Category>('Work');
  const [quickAdding, setQuickAdding] = useState(false);

  // Form fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Priority>('Medium');
  const [category, setCategory] = useState<Category>('Work');
  const [status, setStatus] = useState<TaskStatus>('Pending');
  const [dueDate, setDueDate] = useState(todayISO);
  const [estimatedHours, setEstimatedHours] = useState('1');
  const [actualHours, setActualHours] = useState('0');
  const [project, setProject] = useState('');
  const [recurrence, setRecurrence] = useState<Recurrence>('None');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchInput), 200);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (modalOpen && !editingTask) {
      setTitle('');
      setDescription('');
      setPriority('Medium');
      setCategory('Work');
      setStatus('Pending');
      setDueDate(todayISO);
      setEstimatedHours('1');
      setActualHours('0');
      setProject('');
      setRecurrence('None');
      setFormError('');
    }
  }, [modalOpen, editingTask, todayISO]);

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description);
    setPriority(task.priority);
    setCategory(task.category);
    setStatus(task.status);
    setDueDate(task.dueDate);
    setEstimatedHours(String(task.estimatedHours));
    setActualHours(String(task.actualHours));
    setProject(task.project);
    setRecurrence(task.recurrence);
    setFormError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    setEditingTask(null);
    setModalOpen(false);
    setFormError('');
  };

  const filteredTasks = useMemo(() => {
    const base = filterTasks(tasks, {
      status: statusFilter,
      priority: priorityFilter,
      category: categoryFilter,
      date: dateFilter,
      search: debouncedSearch,
    });
    const presetFiltered = base.filter((t) => {
      if (quickPreset === 'today') return t.dueDate === todayISO && t.status !== 'Cancelled';
      if (quickPreset === 'overdue') {
        return t.dueDate < todayISO && t.status !== 'Completed' && t.status !== 'Cancelled';
      }
      if (quickPreset === 'high') {
        return t.priority === 'High' && t.status !== 'Completed' && t.status !== 'Cancelled';
      }
      return true;
    });
    return sortTasks(presetFiltered, sortBy);
  }, [tasks, statusFilter, priorityFilter, categoryFilter, dateFilter, debouncedSearch, quickPreset, sortBy, todayISO]);

  const recentCompleted = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'Completed')
        .sort((a, b) => (b.completedAt || b.dueDate).localeCompare(a.completedAt || a.dueDate))
        .slice(0, 5),
    [tasks]
  );

  const calendarGroups = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const t of filteredTasks) {
      const list = map.get(t.dueDate) || [];
      list.push(t);
      map.set(t.dueDate, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredTasks]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setFormError('Task title is required.');
      return;
    }
    const est = Number(estimatedHours);
    const act = Number(actualHours);
    if (Number.isNaN(est) || est < 0 || Number.isNaN(act) || act < 0) {
      setFormError('Estimated and actual hours must be non-negative numbers.');
      return;
    }
    setSubmitting(true);
    try {
      await onSaveTask(
        {
          title: trimmed,
          description: description.trim(),
          priority,
          category,
          status,
          dueDate: dueDate || todayISO,
          estimatedHours: est,
          actualHours: act,
          project: project.trim(),
          recurrence,
          completedAt:
            status === 'Completed'
              ? editingTask?.completedAt || new Date().toISOString()
              : '',
        },
        editingTask?.id
      );
      closeModal();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save task.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    setQuickAdding(true);
    try {
      await onSaveTask({
        title: trimmed,
        description: '',
        priority: quickPriority,
        category: quickCategory,
        status: 'Pending',
        dueDate: todayISO,
        estimatedHours: 1,
        actualHours: 0,
        project: '',
        recurrence: 'None',
        completedAt: '',
      });
      setQuickTitle('');
    } finally {
      setQuickAdding(false);
    }
  };

  const handleInlineStatusChange = async (task: Task, nextStatus: TaskStatus) => {
    await onSaveTask(
      {
        title: task.title,
        description: task.description,
        priority: task.priority,
        category: task.category,
        status: nextStatus,
        dueDate: task.dueDate,
        estimatedHours: task.estimatedHours,
        actualHours: task.actualHours,
        project: task.project,
        recurrence: task.recurrence,
        completedAt:
          nextStatus === 'Completed'
            ? task.completedAt || new Date().toISOString()
            : '',
      },
      task.id
    );
  };

  const handleQuickLogHours = async (task: Task, delta: number) => {
    const nextHours = Number(Math.max(0, (Number(task.actualHours) || 0) + delta).toFixed(2));
    await onSaveTask(
      {
        title: task.title,
        description: task.description,
        priority: task.priority,
        category: task.category,
        status: task.status === 'Pending' ? 'In Progress' : task.status,
        dueDate: task.dueDate,
        estimatedHours: task.estimatedHours,
        actualHours: nextHours,
        project: task.project,
        recurrence: task.recurrence,
        completedAt: task.completedAt,
      },
      task.id
    );
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const allVisibleSelected =
    filteredTasks.length > 0 && filteredTasks.every((t) => selectedIds.includes(t.id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredTasks.map((t) => t.id));
    }
  };

  const handleBulkDone = async () => {
    if (selectedIds.length === 0) return;
    await onBulkComplete(selectedIds);
    setSelectedIds([]);
  };

  const handleBulkRemove = async () => {
    if (selectedIds.length === 0) return;
    await onBulkDelete(selectedIds);
    setSelectedIds([]);
  };

  return (
    <div className="space-y-6">
      {/* Quick-Add Task Bar */}
      <form
        onSubmit={(e) => void handleQuickAdd(e)}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <div className="flex-1 min-w-0">
          <label htmlFor="quick-add-task" className="sr-only">
            Quick add task for today
          </label>
          <input
            id="quick-add-task"
            type="text"
            maxLength={160}
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Quick-add a task for today and press Enter..."
            className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="quick-priority" className="sr-only">
            Quick add priority
          </label>
          <select
            id="quick-priority"
            value={quickPriority}
            onChange={(e) => setQuickPriority(e.target.value as Priority)}
            className="px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200"
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <label htmlFor="quick-category" className="sr-only">
            Quick add category
          </label>
          <select
            id="quick-category"
            value={quickCategory}
            onChange={(e) => setQuickCategory(e.target.value as Category)}
            className="px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={quickAdding || !quickTitle.trim()}
            className="px-4 py-2 text-xs font-medium text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {quickAdding ? 'Adding...' : 'Quick Add'}
          </button>
        </div>
      </form>
      {/* Toolbar & Filters */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <label htmlFor="task-search" className="sr-only">
              Search tasks
            </label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="task-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search tasks, descriptions, or projects..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === 'calendar'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Schedule</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setModalOpen(true);
              }}
              className="px-4 py-2 text-xs font-medium text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>New Task</span>
            </button>
          </div>
        </div>

        {/* Segmented Status Bar + Dropdown Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['All', ...STATUSES] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(
                [
                  ['none', 'All Dates'],
                  ['today', 'Due Today'],
                  ['overdue', 'Overdue'],
                  ['high', 'High Focus'],
                ] as const
              ).map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setQuickPreset(preset)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    quickPreset === preset
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <label htmlFor="filter-priority" className="sr-only">
              Filter by priority
            </label>
            <select
              id="filter-priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as TaskFilter['priority'])}
              className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200"
            >
              <option value="All">All priorities</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p} priority
                </option>
              ))}
            </select>

            <label htmlFor="filter-category" className="sr-only">
              Filter by category
            </label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as TaskFilter['category'])}
              className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200"
            >
              <option value="All">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <label htmlFor="sort-tasks" className="sr-only">
              Sort tasks
            </label>
            <select
              id="sort-tasks"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as TaskSortOption)}
              className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200"
            >
              <option value="manual">Sort: Manual</option>
              <option value="dueDate">Sort: Due date</option>
              <option value="priority">Sort: Priority</option>
              <option value="hours">Sort: Est. hours</option>
            </select>

            <label htmlFor="filter-date" className="sr-only">
              Filter by due date
            </label>
            <input
              id="filter-date"
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Clear date
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={toggleSelectAllVisible}
              disabled={filteredTasks.length === 0}
              className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
            />
            <span>Select all visible ({filteredTasks.length})</span>
          </label>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-900 rounded-lg">
              <span className="font-medium text-indigo-800 dark:text-indigo-200">
                {selectedIds.length} selected
              </span>
              <button
                type="button"
                onClick={() => void handleBulkDone()}
                className="px-2.5 py-1 font-medium text-white bg-indigo-600 hover:bg-indigo-500 rounded-md cursor-pointer"
              >
                Mark Completed
              </button>
              <button
                type="button"
                onClick={() => void handleBulkRemove()}
                className="px-2.5 py-1 font-medium text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md cursor-pointer"
              >
                Delete Selected
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-2 py-1 text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
              >
                Deselect
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Task List or Calendar Schedule View */}
      {viewMode === 'list' ? (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {filteredTasks.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No matching tasks found
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Adjust your filters or create a new task to get started.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTasks.map((task, idx) => {
                const isDone = task.status === 'Completed';
                const isCancelled = task.status === 'Cancelled';
                return (
                  <li
                    key={task.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(task.id)}
                        onChange={() => toggleSelect(task.id)}
                        aria-label={`Select task "${task.title}"`}
                        className="mt-1 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      />
                      <button
                        type="button"
                        disabled={isCancelled}
                        onClick={() => void onToggleComplete(task)}
                        aria-label={
                          isDone ? `Reopen "${task.title}"` : `Complete "${task.title}"`
                        }
                        className="mt-0.5 text-slate-400 hover:text-indigo-600 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-semibold ${
                            isDone || isCancelled
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </p>
                        {task.description && (
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                            {task.description}
                          </p>
                        )}
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className={`font-medium ${PRIORITY_COLOR[task.priority]}`}>
                            {task.priority} priority
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-medium ${STATUS_COLOR[task.status]}`}>
                            {task.status}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{task.category}</span>
                          {task.project && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{task.project}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">Due {task.dueDate}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {task.actualHours}h / {task.estimatedHours}h est
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-end sm:self-center">
                      <select
                        aria-label={`Change status for "${task.title}"`}
                        value={task.status}
                        onChange={(e) => void handleInlineStatusChange(task, e.target.value as TaskStatus)}
                        className="px-2 py-1 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={isCancelled}
                        onClick={() => void handleQuickLogHours(task, 0.5)}
                        title="Log 30 minutes of actual work"
                        className="px-2 py-1 text-xs font-mono tabular-nums font-medium border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                      >
                        +0.5h
                      </button>
                      {sortBy === 'manual' && (
                        <>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => void onReorderTask(task.id, 'up')}
                            aria-label={`Move "${task.title}" up`}
                            className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 rounded-lg cursor-pointer"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === filteredTasks.length - 1}
                            onClick={() => void onReorderTask(task.id, 'down')}
                            aria-label={`Move "${task.title}" down`}
                            className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 rounded-lg cursor-pointer"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={isCancelled}
                        onClick={() => openEditModal(task)}
                        aria-label={`Edit task "${task.title}"`}
                        className="p-2 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 disabled:opacity-30 rounded-lg cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteTask(task)}
                        aria-label={`Delete task "${task.title}"`}
                        className="p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {calendarGroups.length === 0 ? (
            <div className="col-span-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500">
              No scheduled tasks for the active filters.
            </div>
          ) : (
            calendarGroups.map(([dateStr, group]) => (
              <div
                key={dateStr}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                  <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {dateStr === todayISO ? `${dateStr} (Today)` : dateStr}
                  </span>
                  <span className="text-xs text-slate-500">{group.length} tasks</span>
                </div>
                <ul className="space-y-2">
                  {group.map((t) => (
                    <li key={t.id} className="text-xs flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(t)}
                        className={`text-left truncate hover:underline cursor-pointer ${
                          t.status === 'Completed'
                            ? 'line-through text-slate-400'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {t.title}
                      </button>
                      <span className={`shrink-0 font-medium ${PRIORITY_COLOR[t.priority]}`}>
                        {t.priority}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </section>
      )}

      {/* Recent Completions History */}
      {recentCompleted.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Recent Completions
          </h2>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentCompleted.map((item) => (
              <li key={item.id} className="py-2 flex items-center justify-between gap-4 text-xs">
                <span className="text-slate-700 dark:text-slate-300 truncate">{item.title}</span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                  {item.category} · {item.actualHours}h logged · {item.dueDate}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Create / Edit Task Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 id="task-modal-title" className="text-base font-semibold text-slate-900 dark:text-white">
                {editingTask ? 'Edit Task' : 'Create Task'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close task dialog"
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300"
              >
                {formError}
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label htmlFor="task-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Title
                </label>
                <input
                  id="task-title"
                  type="text"
                  required
                  maxLength={160}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Finalize Q4 Roadmap"
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="task-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  id="task-desc"
                  rows={3}
                  maxLength={2000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional context, checklist notes, or links..."
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="task-priority" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    id="task-priority"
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

                <div>
                  <label htmlFor="task-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    id="task-category"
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
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="task-status" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Status
                  </label>
                  <select
                    id="task-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="task-due" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Due Date
                  </label>
                  <input
                    id="task-due"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="task-est" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Estimated Hours
                  </label>
                  <input
                    id="task-est"
                    type="number"
                    step="0.25"
                    min="0"
                    max="500"
                    value={estimatedHours}
                    onChange={(e) => setEstimatedHours(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>

                <div>
                  <label htmlFor="task-act" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Actual Hours
                  </label>
                  <input
                    id="task-act"
                    type="number"
                    step="0.25"
                    min="0"
                    max="500"
                    value={actualHours}
                    onChange={(e) => setActualHours(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="task-project" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Project
                  </label>
                  <input
                    id="task-project"
                    type="text"
                    maxLength={80}
                    value={project}
                    onChange={(e) => setProject(e.target.value)}
                    placeholder="e.g., Platform Core"
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="task-recur" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Recurrence
                  </label>
                  <select
                    id="task-recur"
                    value={recurrence}
                    onChange={(e) => setRecurrence(e.target.value as Recurrence)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    {RECURRENCES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-medium text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
