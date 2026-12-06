import { useEffect, useState } from 'react';
import { Bell, BellOff, Clock, Edit3, Plus, Trash2, X } from 'lucide-react';
import type { Reminder, ReminderRecurrence } from '../types/tracker';
import { formatTimeRemaining } from '../utils/trackerLogic';

interface RemindersViewProps {
  reminders: Reminder[];
  todayISO: string;
  onSaveReminder: (
    reminder: Omit<Reminder, 'id' | 'ownerId'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteReminder: (reminder: Reminder) => Promise<void>;
  onToggleActive: (reminder: Reminder) => Promise<void>;
  onSnooze: (reminder: Reminder, minutes: number) => Promise<void>;
  onDismiss: (reminder: Reminder) => Promise<void>;
}

const RECURRENCES: ReminderRecurrence[] = ['Once', 'Daily', 'Weekly', 'Monthly'];

export function RemindersView({
  reminders,
  todayISO,
  onSaveReminder,
  onDeleteReminder,
  onToggleActive,
  onSnooze,
  onDismiss,
}: RemindersViewProps) {
  const [now, setNow] = useState(() => new Date());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [filter, setFilter] = useState<'upcoming' | 'all' | 'dismissed'>('upcoming');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [remindAt, setRemindAt] = useState(`${todayISO}T18:00`);
  const [recurrence, setRecurrence] = useState<ReminderRecurrence>('Once');
  const [active, setActive] = useState(true);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setRemindAt(`${todayISO}T22:00`);
    setRecurrence('Once');
    setActive(true);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (r: Reminder) => {
    setEditing(r);
    setTitle(r.title);
    setDescription(r.description);
    setRemindAt(r.remindAt);
    setRecurrence(r.recurrence);
    setActive(r.active);
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Reminder title is required.');
      return;
    }
    if (!remindAt) {
      setFormError('Date and time are required.');
      return;
    }
    await onSaveReminder(
      {
        title: title.trim(),
        description: description.trim(),
        remindAt,
        active,
        recurrence,
        snoozedUntil: editing?.snoozedUntil || '',
        dismissed: editing?.dismissed || false,
      },
      editing?.id
    );
    setModalOpen(false);
  };

  const visibleReminders = reminders
    .filter((r) => {
      if (filter === 'upcoming') return r.active && !r.dismissed;
      if (filter === 'dismissed') return r.dismissed;
      return true;
    })
    .sort((a, b) => (a.snoozedUntil || a.remindAt).localeCompare(b.snoozedUntil || b.remindAt));

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {(
            [
              ['upcoming', 'Upcoming'],
              ['all', 'All'],
              ['dismissed', 'Dismissed'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                filter === key
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openNew}
          className="px-4 py-2 text-xs font-medium text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Reminder</span>
        </button>
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {visibleReminders.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              No reminders in this view
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Schedule a one-time or recurring reminder to stay ahead of deadlines.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleReminders.map((rem) => {
              const target = rem.snoozedUntil || rem.remindAt;
              const remaining = formatTimeRemaining(target, now);
              const isOverdue = remaining.includes('overdue') || remaining === 'Due now';
              return (
                <li
                  key={rem.id}
                  className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {rem.title}
                      </span>
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          isOverdue && rem.active && !rem.dismissed
                            ? 'text-red-600 dark:text-red-400 font-semibold'
                            : 'text-indigo-600 dark:text-indigo-400'
                        }`}
                      >
                        <Clock className="w-3 h-3 inline mr-1" />
                        {rem.dismissed ? 'Dismissed' : remaining}
                      </span>
                    </div>
                    {rem.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-400">{rem.description}</p>
                    )}
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {target.replace('T', ' ')} · {rem.recurrence} ·{' '}
                      {rem.active ? 'Active' : 'Paused'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!rem.dismissed && rem.active && (
                      <>
                        <button
                          type="button"
                          onClick={() => void onSnooze(rem, 15)}
                          className="px-2.5 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                        >
                          Snooze 15m
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDismiss(rem)}
                          className="px-2.5 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                        >
                          Dismiss
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => void onToggleActive(rem)}
                      aria-label={
                        rem.active
                          ? `Pause reminder "${rem.title}"`
                          : `Activate reminder "${rem.title}"`
                      }
                      className="p-2 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg cursor-pointer"
                    >
                      {rem.active ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(rem)}
                      aria-label={`Edit reminder "${rem.title}"`}
                      className="p-2 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteReminder(rem)}
                      aria-label={`Delete reminder "${rem.title}"`}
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

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reminder-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="reminder-modal-title" className="text-base font-semibold text-slate-900 dark:text-white">
                {editing ? 'Edit Reminder' : 'Create Reminder'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close reminder dialog"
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
                <label htmlFor="rem-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Title
                </label>
                <input
                  id="rem-title"
                  type="text"
                  required
                  maxLength={160}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Review weekly metrics"
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="rem-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  id="rem-desc"
                  rows={2}
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rem-at" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Date &amp; Time
                  </label>
                  <input
                    id="rem-at"
                    type="datetime-local"
                    required
                    value={remindAt}
                    onChange={(e) => setRemindAt(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="rem-recur" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Repeat
                  </label>
                  <select
                    id="rem-recur"
                    value={recurrence}
                    onChange={(e) => setRecurrence(e.target.value as ReminderRecurrence)}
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
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700 text-indigo-600"
                />
                <span>Reminder active</span>
              </label>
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
                  {editing ? 'Save Reminder' : 'Schedule Reminder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
