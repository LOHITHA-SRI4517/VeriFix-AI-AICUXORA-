import { Menu, Plus } from 'lucide-react';
import type { PageRoute } from '../types';

const ROUTE_TITLES: Record<PageRoute, string> = {
  dashboard: 'Home Dashboard',
  'new-bug': 'New Bug Analysis',
  workspace: 'Investigation Workspace',
  verification: 'Verification Center',
  reports: 'Reports',
};

export function TopBar({
  activeRoute,
  contextLabel,
  onOpenMobileMenu,
  onNewAnalysis,
}: {
  activeRoute: PageRoute;
  contextLabel?: string;
  onOpenMobileMenu: () => void;
  onNewAnalysis: () => void;
}) {
  return (
    <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800/90 bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur-sm px-4 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden inline-flex items-center justify-center p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
          <span className="font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            {ROUTE_TITLES[activeRoute]}
          </span>
          {contextLabel && (
            <>
              <span className="text-slate-400 dark:text-slate-600 shrink-0" aria-hidden="true">
                /
              </span>
              <span className="text-slate-600 dark:text-slate-400 truncate max-w-[180px] sm:max-w-[340px]">
                {contextLabel}
              </span>
            </>
          )}
        </nav>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onNewAnalysis}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>New Analysis</span>
        </button>
      </div>
    </header>
  );
}
