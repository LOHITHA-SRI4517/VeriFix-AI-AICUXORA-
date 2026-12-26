import { useState } from 'react';
import {
  Download,
  FileText,
  FlaskConical,
  LayoutDashboard,
  Moon,
  PlusCircle,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import type { PageRoute } from '../types';

const NAV_ITEMS: Array<{
  id: PageRoute;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Home Dashboard', icon: LayoutDashboard },
  { id: 'new-bug', label: 'New Bug Analysis', icon: PlusCircle },
  { id: 'workspace', label: 'Investigation Workspace', icon: FlaskConical },
  { id: 'verification', label: 'Verification Center', icon: ShieldCheck },
  { id: 'reports', label: 'Reports', icon: FileText },
];

export function Sidebar({
  activeRoute,
  onNavigate,
  isDark,
  onToggleTheme,
  mobileOpen,
  onCloseMobile,
  pendingCount,
}: {
  activeRoute: PageRoute;
  onNavigate: (route: PageRoute) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  pendingCount: number;
}) {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [downloadState, setDownloadState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');

  const handleDownloadZip = async () => {
    setDownloadState('loading');
    try {
      const res = await fetch('/api/export-project');
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'verifix-ai-vscode.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      setDownloadState('done');
      window.setTimeout(() => setDownloadState('idle'), 5000);
    } catch {
      setDownloadState('error');
      window.setTimeout(() => setDownloadState('idle'), 5000);
    }
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800/90">
      <div>
        <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200 dark:border-slate-800/90">
          <button
            type="button"
            onClick={() => {
              onNavigate('dashboard');
              onCloseMobile();
            }}
            className="flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-blue-600 rounded-md"
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 28 28"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="shrink-0"
              aria-hidden="true"
            >
              <rect width="28" height="28" rx="8" fill="#1D4ED8" />
              <path
                d="M8.5 14.5L12.2 18.2L19.5 10.5"
                stroke="#FFFFFF"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M14 5.5L21 8.5V14.5C21 18.6 17.9 21.8 14 23C10.1 21.8 7 18.6 7 14.5V8.5L14 5.5Z"
                stroke="#C4B5FD"
                strokeOpacity="0.85"
                strokeWidth="1.25"
              />
            </svg>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              VeriFix AI
            </span>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="p-3 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 ${
                  active
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'verification' && pendingCount > 0 && (
                  <span className="text-xs font-semibold tabular-nums text-amber-700 dark:text-amber-400 shrink-0">
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800/90 space-y-3">
        <button
          type="button"
          onClick={onToggleTheme}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700/80 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
        >
          <span className="flex items-center gap-2.5 whitespace-nowrap">
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            <span>{isDark ? 'Light Theme' : 'Dark Theme'}</span>
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">Switch</span>
        </button>

        <div className="space-y-1">
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={downloadState === 'loading'}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/70 bg-blue-50/60 dark:bg-blue-500/10 hover:bg-blue-100/70 dark:hover:bg-blue-500/20 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <span className="flex items-center gap-2">
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>
                {downloadState === 'loading'
                  ? 'Preparing ZIP…'
                  : downloadState === 'done'
                    ? 'Downloaded ZIP'
                    : downloadState === 'error'
                      ? 'Download Failed'
                      : 'Download VS Code (.zip)'}
              </span>
            </span>
          </button>
          {downloadState === 'done' && (
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 px-1">
              Check your browser Downloads folder for verifix-ai-vscode.zip
            </p>
          )}
          {downloadState === 'error' && (
            <p className="text-[11px] text-rose-700 dark:text-rose-400 px-1">
              Try opening /api/export-project in a new browser tab.
            </p>
          )}
        </div>

        <div className="flex items-center gap-3 px-1 pt-1">
          {!avatarFailed ? (
            <img
              src="/src/assets/images/avatar_engineer_profile_1798265359431.jpg"
              alt="Developer workspace avatar"
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-blue-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              VF
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
              Developer Workspace
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              AICUXORA 2027 · PS-07
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop rail */}
      <aside className="hidden lg:block w-[252px] shrink-0 sticky top-0 h-screen">
        {navContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Close overlay"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 w-[264px] max-w-[85vw] h-full shadow-xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
