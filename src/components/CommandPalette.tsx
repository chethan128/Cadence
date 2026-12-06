import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  CheckSquare,
  Download,
  Flame,
  LayoutDashboard,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Target,
  X,
} from 'lucide-react';
import type {
  Goal,
  Habit,
  JournalEntry,
  NavSection,
  Reminder,
  Task,
  ThemeMode,
} from '../types/tracker';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  tasks: Task[];
  goals: Goal[];
  reminders: Reminder[];
  journalEntries: JournalEntry[];
  habits: Habit[];
  theme: ThemeMode;
  onNavigate: (section: NavSection) => void;
  onNewTask: () => void;
  onToggleTheme: () => void;
  onOpenDownload: () => void;
}

interface PaletteItem {
  id: string;
  title: string;
  meta: string;
  section: NavSection;
  action?: () => void;
}

const NAV_COMMANDS: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Go to Dashboard', icon: LayoutDashboard },
  { id: 'tasks', label: 'Go to Tasks', icon: CheckSquare },
  { id: 'goals', label: 'Go to Goals & Milestones', icon: Target },
  { id: 'reminders', label: 'Go to Reminders', icon: Bell },
  { id: 'journal', label: 'Go to Daily Journal', icon: BookOpen },
  { id: 'habits', label: 'Go to Habits Tracker', icon: Flame },
  { id: 'settings', label: 'Go to Settings', icon: Settings },
];

export function CommandPalette({
  open,
  onClose,
  tasks,
  goals,
  reminders,
  journalEntries,
  habits,
  theme,
  onNavigate,
  onNewTask,
  onToggleTheme,
  onOpenDownload,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const items: PaletteItem[] = [];

    items.push({
      id: 'act-new-task',
      title: 'Create New Task',
      meta: 'Action · Tasks',
      section: 'tasks',
      action: () => {
        onClose();
        onNewTask();
      },
    });

    items.push({
      id: 'act-download-desktop',
      title: 'Download Desktop App',
      meta: 'Action · Windows, macOS, Linux & Electron',
      section: 'settings',
      action: () => {
        onClose();
        onOpenDownload();
      },
    });

    items.push({
      id: 'act-toggle-theme',
      title: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
      meta: 'Action · Appearance',
      section: 'settings',
      action: () => {
        onToggleTheme();
        onClose();
      },
    });

    for (const nav of NAV_COMMANDS) {
      items.push({
        id: `nav-${nav.id}`,
        title: nav.label,
        meta: 'Navigation',
        section: nav.id,
      });
    }

    for (const t of tasks) {
      items.push({
        id: `task-${t.id}`,
        title: t.title,
        meta: `Task · ${t.status} · ${t.priority} · Due ${t.dueDate}`,
        section: 'tasks',
      });
    }

    for (const g of goals) {
      items.push({
        id: `goal-${g.id}`,
        title: g.title,
        meta: `Goal · ${g.progress}% · Target ${g.targetDate}`,
        section: 'goals',
      });
    }

    for (const r of reminders) {
      items.push({
        id: `rem-${r.id}`,
        title: r.title,
        meta: `Reminder · ${r.recurrence} · ${r.remindAt.replace('T', ' ')}`,
        section: 'reminders',
      });
    }

    for (const j of journalEntries) {
      items.push({
        id: `journal-${j.id}`,
        title: j.title,
        meta: `Journal · ${j.date} · ${j.mood}`,
        section: 'journal',
      });
    }

    for (const h of habits) {
      items.push({
        id: `habit-${h.id}`,
        title: h.name,
        meta: `Habit · ${h.streak}d streak · ${h.frequency}`,
        section: 'habits',
      });
    }

    if (!q) return items.slice(0, 12);
    return items
      .filter((item) => `${item.title} ${item.meta}`.toLowerCase().includes(q))
      .slice(0, 14);
  }, [
    query,
    tasks,
    goals,
    reminders,
    journalEntries,
    habits,
    theme,
    onClose,
    onNewTask,
    onToggleTheme,
    onOpenDownload,
  ]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 bg-slate-950/50 backdrop-blur-xs p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xl"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks, goals, reminders, journal, or actions..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick search"
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {results.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching tasks, goals, notes, or commands.
            </div>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.action) {
                    item.action();
                  } else {
                    onNavigate(item.section);
                    onClose();
                  }
                }}
                className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {item.id === 'act-new-task' ? (
                    <Plus className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  ) : item.id === 'act-download-desktop' ? (
                    <Download className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  ) : item.id === 'act-toggle-theme' ? (
                    theme === 'dark' ? (
                      <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                    ) : (
                      <Moon className="w-4 h-4 text-slate-500 shrink-0" />
                    )
                  ) : (
                    <CheckSquare className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.meta}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-slate-400 shrink-0">Enter</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
