import {
  Bell,
  BookOpen,
  CheckSquare,
  Flame,
  LayoutDashboard,
  LogOut,
  Settings,
  Target,
} from 'lucide-react';
import type { NavSection, UserProfile } from '../types/tracker';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  profile: UserProfile;
  isDemoMode: boolean;
  photoURL?: string | null;
  upcomingReminderCount: number;
  authLoading: boolean;
  authError: string | null;
  onSignOut: () => void;
  onGoogleSignIn: () => Promise<void>;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  mobileLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard },
  { id: 'tasks', label: 'Tasks', mobileLabel: 'Tasks', icon: CheckSquare },
  { id: 'goals', label: 'Goals', mobileLabel: 'Goals', icon: Target },
  { id: 'reminders', label: 'Reminders', mobileLabel: 'Alerts', icon: Bell },
  { id: 'journal', label: 'Journal', mobileLabel: 'Journal', icon: BookOpen },
  { id: 'habits', label: 'Habits', mobileLabel: 'Habits', icon: Flame },
  { id: 'settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings },
];

export function Sidebar({
  activeSection,
  onNavigate,
  profile,
  isDemoMode,
  photoURL,
  upcomingReminderCount,
  authLoading,
  authError,
  onSignOut,
  onGoogleSignIn,
}: SidebarProps) {
  const avatarSrc = photoURL || '/src/assets/images/avatar_tracker_user_1796447652205.jpg';

  return (
    <>
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 min-h-screen sticky top-0 h-screen">
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cadence
          </button>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3 whitespace-nowrap shrink-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'reminders' && upcomingReminderCount > 0 && (
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {upcomingReminderCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-3">
            <img
              src={avatarSrc}
              alt={`${profile.displayName} profile avatar`}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                {profile.displayName}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isDemoMode ? 'Demo Workspace' : profile.email}
              </p>
            </div>
          </div>
          {isDemoMode ? (
            <div className="space-y-2">
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void onGoogleSignIn()}
                className="w-full px-3 py-2 text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                {authLoading ? 'Signing in...' : 'Sign in with Google to Sync'}
              </button>
              {authError && (
                <p
                  role="alert"
                  className="text-[11px] leading-snug text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-md px-2.5 py-2"
                >
                  {authError}
                </p>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              className="w-full px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          )}
          <PWAInstallButton compact />
        </div>
      </aside>

      {/* Mobile bottom navigation bar (compact <= 15% viewport height) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 grid grid-cols-7 px-1 py-1.5"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center py-1.5 rounded-md text-[10px] font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="whitespace-nowrap">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
