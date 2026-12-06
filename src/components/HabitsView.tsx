import { useMemo, useState } from 'react';
import { Check, Edit3, Flame, Plus, Trash2, X } from 'lucide-react';
import type { Habit, HabitFrequency } from '../types/tracker';
import { addDaysISO } from '../utils/trackerLogic';

interface HabitsViewProps {
  habits: Habit[];
  todayISO: string;
  onSaveHabit: (
    habit: Omit<Habit, 'id' | 'ownerId' | 'streak' | 'bestStreak' | 'completedDates'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteHabit: (habit: Habit) => Promise<void>;
  onToggleDate: (habit: Habit, dateISO: string) => Promise<void>;
}

const FREQUENCIES: HabitFrequency[] = ['Daily', 'Weekly', 'Monthly'];

export function HabitsView({
  habits,
  todayISO,
  onSaveHabit,
  onDeleteHabit,
  onToggleDate,
}: HabitsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState<HabitFrequency>('Daily');
  const [targetCount, setTargetCount] = useState('1');
  const [formError, setFormError] = useState('');

  // Last 28 days for visual habit calendar
  const calendarDays = useMemo(() => {
    const arr: string[] = [];
    for (let i = 27; i >= 0; i--) {
      arr.push(addDaysISO(todayISO, -i));
    }
    return arr;
  }, [todayISO]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setFrequency('Daily');
    setTargetCount('1');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (h: Habit) => {
    setEditing(h);
    setName(h.name);
    setDescription(h.description);
    setFrequency(h.frequency);
    setTargetCount(String(h.targetCount));
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Habit name is required.');
      return;
    }
    const target = Math.max(1, Math.min(50, Number(targetCount) || 1));
    await onSaveHabit(
      {
        name: name.trim(),
        description: description.trim(),
        frequency,
        targetCount: target,
      },
      editing?.id
    );
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Habit Consistency &amp; 28-Day Matrix
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Track daily rituals, weekly anchors, and active streaks.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="px-4 py-2 text-xs font-medium text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Habit</span>
        </button>
      </section>

      {habits.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No habits tracked yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Add your first recurring habit to begin building streaks.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {habits.map((habit) => {
            const doneToday = habit.completedDates.includes(todayISO);
            return (
              <article
                key={habit.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0 flex-1">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      {habit.name}
                    </h3>
                    {habit.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {habit.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{habit.frequency}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Target {habit.targetCount}/period</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-amber-600 dark:text-amber-400 inline-flex items-center gap-1 font-medium">
                        <Flame className="w-3.5 h-3.5" />
                        {habit.streak}d current streak (best {habit.bestStreak}d)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void onToggleDate(habit, todayISO)}
                      className={`px-3.5 py-2 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        doneToday
                          ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                          : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{doneToday ? 'Completed Today' : 'Mark Today'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(habit)}
                      aria-label={`Edit habit "${habit.name}"`}
                      className="p-2 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteHabit(habit)}
                      aria-label={`Delete habit "${habit.name}"`}
                      className="p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 28-Day Visual Habit Calendar */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Last 28 days</span>
                    <span className="font-mono tabular-nums">
                      {habit.completedDates.length} total check-ins
                    </span>
                  </div>
                  <div className="grid grid-cols-14 sm:grid-cols-28 gap-1.5">
                    {calendarDays.map((day) => {
                      const done = habit.completedDates.includes(day);
                      const isToday = day === todayISO;
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => void onToggleDate(habit, day)}
                          title={`${day}${done ? ' (Completed)' : ''}`}
                          aria-label={`${habit.name} on ${day}: ${done ? 'completed' : 'not completed'}`}
                          className={`h-7 rounded-md text-[10px] font-mono tabular-nums transition-colors cursor-pointer ${
                            done
                              ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                              : isToday
                              ? 'bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-400 text-indigo-700 dark:text-indigo-300'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          {day.slice(8)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="habit-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="habit-modal-title" className="text-base font-semibold text-slate-900 dark:text-white">
                {editing ? 'Edit Habit' : 'Create Habit'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close habit dialog"
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {formError && (
              <div role="alert" className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                {formError}
              </div>
            )}
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label htmlFor="hab-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Habit Name
                </label>
                <input
                  id="hab-name"
                  type="text"
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., 30-Minute Reading"
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="hab-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <input
                  id="hab-desc"
                  type="text"
                  maxLength={500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="hab-freq" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Frequency
                  </label>
                  <select
                    id="hab-freq"
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as HabitFrequency)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    {FREQUENCIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="hab-target" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Target Count
                  </label>
                  <input
                    id="hab-target"
                    type="number"
                    min="1"
                    max="50"
                    value={targetCount}
                    onChange={(e) => setTargetCount(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 cursor-pointer"
                >
                  {editing ? 'Save Habit' : 'Create Habit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
