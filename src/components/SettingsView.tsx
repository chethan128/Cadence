import { useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  LogIn,
  LogOut,
  MonitorDown,
  Moon,
  Package,
  RotateCcw,
  Sun,
  Upload,
} from 'lucide-react';
import type { Goal, Habit, JournalEntry, Reminder, Task, UserProfile } from '../types/tracker';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  DESKTOP_PLATFORMS,
  detectDesktopPlatform,
  downloadVerifiedDesktopZip,
  type DesktopPlatform,
} from '../utils/desktopPackage';
import { exportTasksToCSV, exportWorkspaceJSON, parseWorkspaceBackup, type WorkspaceBackup } from '../utils/exportData';
import { DesktopDownloadModal } from './DesktopDownloadModal';

interface SettingsViewProps {
  profile: UserProfile;
  tasks: Task[];
  goals: Goal[];
  reminders: Reminder[];
  journalEntries: JournalEntry[];
  habits: Habit[];
  isDemoMode: boolean;
  authLoading: boolean;
  authError: string | null;
  canRedirectFallback: boolean;
  hostedSignInUrl: string | null;
  onGoogleSignIn: () => Promise<void>;
  onGoogleRedirectSignIn: () => Promise<void>;
  onSignOut: () => void;
  onUpdateProfile: (next: UserProfile) => Promise<void>;
  onRestoreBackup: (backup: WorkspaceBackup) => Promise<void>;
  onResetDemo: () => void;
  onLoadStarterSample: () => Promise<void>;
}

export function SettingsView({
  profile,
  tasks,
  goals,
  reminders,
  journalEntries,
  habits,
  isDemoMode,
  authLoading,
  authError,
  canRedirectFallback,
  hostedSignInUrl,
  onGoogleSignIn,
  onGoogleRedirectSignIn,
  onSignOut,
  onUpdateProfile,
  onRestoreBackup,
  onResetDemo,
  onLoadStarterSample,
}: SettingsViewProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [pomodoroMinutes, setPomodoroMinutes] = useState(String(profile.pomodoroMinutes));
  const [dailyFocusGoalHours, setDailyFocusGoalHours] = useState(
    String(profile.dailyFocusGoalHours)
  );
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [downloadingTarget, setDownloadingTarget] = useState<string | null>(null);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const { isInstalled, isInstallable, isDesktopShell, install } = usePWAInstall();
  const detectedPlatform = useMemo(
    () =>
      typeof navigator !== 'undefined'
        ? detectDesktopPlatform(navigator.userAgent)
        : 'windows',
    []
  );

  const handleVerifiedDownload = async (platform?: DesktopPlatform) => {
    const key = platform || 'electron';
    setDownloadingTarget(key);
    setErr('');
    try {
      const meta = platform ? DESKTOP_PLATFORMS[platform] : null;
      const res = await downloadVerifiedDesktopZip({
        downloadPath: meta ? meta.downloadPath : '/downloads/cadence-desktop-electron.zip',
        fileName: meta ? meta.fileName : 'Cadence-Electron-Desktop.zip',
        origin: window.location.origin,
        fallbackPlatform: platform,
      });
      const sizeLabel =
        res.byteSize >= 1024 * 1024
          ? `${(res.byteSize / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.max(1, Math.round(res.byteSize / 1024))} KB`;
      setMsg(`Downloaded verified archive ${res.fileName} (${sizeLabel}).`);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to download desktop archive.');
    } finally {
      setDownloadingTarget(null);
    }
  };

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!displayName.trim()) {
      setErr('Display name is required.');
      return;
    }
    await onUpdateProfile({
      ...profile,
      displayName: displayName.trim(),
      pomodoroMinutes: Math.max(5, Math.min(120, Number(pomodoroMinutes) || 25)),
      dailyFocusGoalHours: Math.max(1, Math.min(24, Number(dailyFocusGoalHours) || 6)),
    });
    setMsg('Preferences updated.');
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const backup = parseWorkspaceBackup(text);
      await onRestoreBackup(backup);
      setErr('');
      setMsg(`Restored backup (${backup.tasks.length} tasks, ${backup.goals.length} goals).`);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to parse backup JSON.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      {msg && (
        <div role="status" className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
          {msg}
        </div>
      )}
      {err && (
        <div role="alert" className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {err}
        </div>
      )}

      {/* Account & Cloud Sync */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Account &amp; Cloud Sync
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isDemoMode
                ? 'Currently using local Demo Workspace. Sign in with Google to sync privately across devices.'
                : `Signed in as ${profile.displayName} (${profile.email}). Changes sync automatically to your cloud workspace.`}
            </p>
          </div>
          {isDemoMode ? (
            <button
              type="button"
              disabled={authLoading}
              onClick={() => void onGoogleSignIn()}
              className="px-4 py-2 text-xs font-semibold text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span>{authLoading ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              className="px-4 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Sign out</span>
            </button>
          )}
        </div>

        {authError && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 space-y-2"
          >
            <p>{authError}</p>
            {(canRedirectFallback || hostedSignInUrl) && (
              <div className="flex flex-wrap items-center gap-2">
                {canRedirectFallback && (
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => void onGoogleRedirectSignIn()}
                    className="px-3 py-1.5 text-xs font-semibold rounded-md bg-white dark:bg-slate-900 border border-red-300 dark:border-red-700 text-red-700 dark:text-red-200 cursor-pointer"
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
      </section>

      {/* Workspace Preferences */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Workspace Preferences
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Customize appearance, daily hour targets, and focus timer intervals.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              void onUpdateProfile({
                ...profile,
                theme: profile.theme === 'dark' ? 'light' : 'dark',
              })
            }
            className="px-3.5 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            {profile.theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" />
                <span>Switch to Light</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-indigo-600" />
                <span>Switch to Dark</span>
              </>
            )}
          </button>
        </div>

        <form onSubmit={(e) => void handleSavePrefs(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="pref-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Display Name
              </label>
              <input
                id="pref-name"
                type="text"
                maxLength={100}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="pref-pomo" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Focus Timer (Minutes)
              </label>
              <input
                id="pref-pomo"
                type="number"
                min="5"
                max="120"
                value={pomodoroMinutes}
                onChange={(e) => setPomodoroMinutes(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 font-mono"
              />
            </div>
            <div>
              <label htmlFor="pref-goal-hrs" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Daily Work Goal (Hours)
              </label>
              <input
                id="pref-goal-hrs"
                type="number"
                min="1"
                max="24"
                value={dailyFocusGoalHours}
                onChange={(e) => setDailyFocusGoalHours(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 cursor-pointer"
            >
              Save Preferences
            </button>
          </div>
        </form>
      </section>

      {/* Export, Backup & Restore */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Export, Backup &amp; Restore
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Download your task ledger as CSV, export a full JSON snapshot, or restore from an archive.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => exportTasksToCSV(tasks)}
            className="px-4 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Tasks CSV</span>
          </button>

          <button
            type="button"
            onClick={() =>
              exportWorkspaceJSON({ tasks, goals, reminders, journalEntries, habits })
            }
            className="px-4 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Backup Full JSON</span>
          </button>

          <label className="px-4 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Restore JSON</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImportJSON(e)}
              className="sr-only"
            />
          </label>

          {isDemoMode ? (
            <button
              type="button"
              onClick={onResetDemo}
              className="px-4 py-2 text-xs font-medium text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/40 inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Demo Data</span>
            </button>
          ) : (
            tasks.length === 0 && (
              <button
                type="button"
                onClick={() => void onLoadStarterSample()}
                className="px-4 py-2 text-xs font-medium text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-900 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
              >
                Load Starter Sample Data
              </button>
            )
          )}
        </div>
      </section>

      {/* Download Desktop App & Offline Mode */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Download Desktop App
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isDesktopShell
                ? 'Running inside the standalone Cadence desktop application window.'
                : isInstalled
                ? 'Installed as a standalone desktop web application with offline caching.'
                : 'Download a standalone desktop package for Windows, macOS, or Linux, or grab the offline Electron kit.'}
            </p>
          </div>
          <button
            type="button"
            disabled={downloadingTarget === detectedPlatform}
            onClick={() => void handleVerifiedDownload(detectedPlatform)}
            className="px-4 py-2 text-xs font-semibold text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>
              {downloadingTarget === detectedPlatform
                ? 'Preparing ZIP...'
                : `Download for ${DESKTOP_PLATFORMS[detectedPlatform].label} (.zip)`}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {(['windows', 'macos', 'linux'] as DesktopPlatform[]).map((platform) => (
            <button
              key={platform}
              type="button"
              disabled={downloadingTarget === platform}
              onClick={() => void handleVerifiedDownload(platform)}
              className="px-3.5 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>{DESKTOP_PLATFORMS[platform].label} (.zip)</span>
            </button>
          ))}

          <button
            type="button"
            disabled={downloadingTarget === 'electron'}
            onClick={() => void handleVerifiedDownload()}
            className="px-3.5 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Package className="w-3.5 h-3.5 shrink-0" />
            <span>
              {downloadingTarget === 'electron' ? 'Preparing ZIP...' : 'Offline Electron Kit (.zip)'}
            </span>
          </button>

          {isInstallable && (
            <button
              type="button"
              onClick={() => void install()}
              className="px-3.5 py-2 text-xs font-medium text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/50 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <MonitorDown className="w-3.5 h-3.5 shrink-0" />
              <span>Install in Browser</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setDownloadModalOpen(true)}
            className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
          >
            Setup Guide
          </button>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
          <MonitorDown className="w-4 h-4 text-indigo-500 shrink-0" />
          <span>
            Status:{' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {isDesktopShell ? 'Native Desktop Shell' : isInstalled ? 'Installed Standalone App' : 'Browser Mode (Downloadable & Installable)'}
            </strong>
          </span>
        </div>
      </section>

      <DesktopDownloadModal open={downloadModalOpen} onClose={() => setDownloadModalOpen(false)} />
    </div>
  );
}
