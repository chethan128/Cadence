import { useState } from 'react';
import { ArrowRight, CalendarCheck2, CheckCircle2, Download, ExternalLink, Flame, Target } from 'lucide-react';
import { DesktopDownloadModal } from './DesktopDownloadModal';

interface AuthGateProps {
  onGoogleSignIn: () => Promise<void>;
  onGoogleRedirectSignIn: () => Promise<void>;
  onEnterDemo: () => void;
  authLoading: boolean;
  authError: string | null;
  canRedirectFallback: boolean;
  hostedSignInUrl: string | null;
}

export function AuthGate({
  onGoogleSignIn,
  onGoogleRedirectSignIn,
  onEnterDemo,
  authLoading,
  authError,
  canRedirectFallback,
  hostedSignInUrl,
}: AuthGateProps) {
  const [downloadOpen, setDownloadOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between">
      <header className="max-w-6xl w-full mx-auto px-6 py-5 flex items-center justify-between gap-8 border-b border-slate-200 dark:border-slate-800">
        <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
          Cadence
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
          <a href="#features" className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0">
            Tasks &amp; Focus
          </a>
          <a href="#features" className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0">
            Goals
          </a>
          <a href="#features" className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0">
            Habits
          </a>
          <a href="#features" className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0">
            Journal
          </a>
        </nav>
        <button
          type="button"
          onClick={onEnterDemo}
          className="px-4 py-2 text-sm font-medium text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Open Workspace
        </button>
      </header>

      <main className="max-w-6xl w-full mx-auto px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7 space-y-6">
          <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
            Daily Work, Goals &amp; Habit Operations
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
            Plan every day with clarity, rhythm, and measurable follow-through.
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
            Bring prioritized tasks, milestone-driven goals, scheduled reminders, habit streaks, and daily reflections together in one structured workspace.
          </p>

          {authError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300 space-y-2.5"
            >
              <p>{authError}</p>
              {(canRedirectFallback || hostedSignInUrl) && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {canRedirectFallback && (
                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={() => void onGoogleRedirectSignIn()}
                      className="px-3 py-1.5 text-xs font-semibold rounded-md bg-white dark:bg-slate-900 border border-red-300 dark:border-red-700 text-red-700 dark:text-red-200 hover:bg-red-100/70 dark:hover:bg-red-900/40 cursor-pointer"
                    >
                      Try Redirect Sign-In
                    </button>
                  )}
                  {hostedSignInUrl && (
                    <a
                      href={hostedSignInUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 text-xs font-semibold rounded-md bg-indigo-600 text-white hover:bg-indigo-500 inline-flex items-center gap-1.5"
                    >
                      <span>Open Hosted App for Google Sign-In</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              disabled={authLoading}
              onClick={() => void onGoogleSignIn()}
              className="px-5 py-2.5 text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 transition-all inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{authLoading ? 'Signing in...' : 'Continue with Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onEnterDemo}
              className="px-5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Preview Demo Workspace
            </button>
            <button
              type="button"
              onClick={() => setDownloadOpen(true)}
              className="px-4 py-2.5 text-sm font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Download Desktop App</span>
            </button>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Google Sign-In syncs privately to cloud persistence · Demo Workspace saves locally · Downloadable for Windows, macOS &amp; Linux.
          </p>
        </div>

        <DesktopDownloadModal open={downloadOpen} onClose={() => setDownloadOpen(false)} />

        <section
          id="features"
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
        >
          <div className="flex items-start gap-3.5 pb-4 border-b border-slate-100 dark:border-slate-800">
            <CheckCircle2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Prioritized Task &amp; Time Tracking
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Filter by status, category, or due date, log estimated vs. actual hours, and batch-complete items.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 pb-4 border-b border-slate-100 dark:border-slate-800">
            <Target className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Goals &amp; Automatic Milestones
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Break long-term targets into verifiable milestones with timeline tracking and live completion progress.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 pb-4 border-b border-slate-100 dark:border-slate-800">
            <CalendarCheck2 className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Scheduled Reminders &amp; Daily Journal
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Recurring reminders with countdowns and snooze, paired with markdown reflections and calendar history.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <Flame className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Habit Streaks &amp; Weekly Analytics
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Visual 28-day habit calendars, streak counters, Pomodoro timer, and weekly productivity charts.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="max-w-6xl w-full mx-auto px-6 py-5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>Cadence Daily Tracker</span>
        <span>Built for focused daily execution</span>
      </footer>
    </div>
  );
}
