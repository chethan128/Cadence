import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type { Task } from '../types/tracker';

interface PomodoroWidgetProps {
  defaultMinutes: number;
  activeTasks?: Task[];
  onSessionComplete?: (minutes: number, linkedTaskId?: string) => void;
  onQuickLogFocus?: (taskId: string, minutes: number) => void;
}

export function PomodoroWidget({
  defaultMinutes,
  activeTasks = [],
  onSessionComplete,
  onQuickLogFocus,
}: PomodoroWidgetProps) {
  const [secondsLeft, setSecondsLeft] = useState(defaultMinutes * 60);
  const [running, setRunning] = useState(false);
  const [completedSessions, setCompletedSessions] = useState(0);
  const [linkedTaskId, setLinkedTaskId] = useState<string>('');

  useEffect(() => {
    if (!running) {
      setSecondsLeft(defaultMinutes * 60);
    }
  }, [defaultMinutes, running]);

  useEffect(() => {
    if (linkedTaskId && !activeTasks.some((t) => t.id === linkedTaskId)) {
      setLinkedTaskId('');
    }
  }, [activeTasks, linkedTaskId]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setCompletedSessions((c) => c + 1);
          onSessionComplete?.(defaultMinutes, linkedTaskId || undefined);
          return defaultMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, defaultMinutes, linkedTaskId, onSessionComplete]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const totalSeconds = Math.max(1, defaultMinutes * 60);
  const pct = Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Focus Timer
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {defaultMinutes} min Pomodoro block · {completedSessions} completed today
          </p>
        </div>
        <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
          {mins}:{secs}
        </span>
      </div>

      <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-indigo-600 to-violet-600 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      {activeTasks.length > 0 && (
        <div className="flex items-center gap-2">
          <label htmlFor="focus-task-link" className="sr-only">
            Link focus timer to task
          </label>
          <select
            id="focus-task-link"
            value={linkedTaskId}
            onChange={(e) => setLinkedTaskId(e.target.value)}
            className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200 truncate"
          >
            <option value="">Unlinked focus session</option>
            {activeTasks.map((t) => (
              <option key={t.id} value={t.id}>
                Log to: {t.title}
              </option>
            ))}
          </select>
          {linkedTaskId && onQuickLogFocus && (
            <button
              type="button"
              onClick={() => onQuickLogFocus(linkedTaskId, 15)}
              title="Log 15 minutes to selected task now"
              className="px-2.5 py-1.5 text-xs font-mono tabular-nums font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              +15m
            </button>
          )}
        </div>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className="flex-1 px-3 py-2 text-xs font-medium text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{running ? 'Pause' : 'Start Focus'}</span>
        </button>
        <button
          type="button"
          aria-label="Reset focus timer"
          onClick={() => {
            setRunning(false);
            setSecondsLeft(defaultMinutes * 60);
          }}
          className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );
}
