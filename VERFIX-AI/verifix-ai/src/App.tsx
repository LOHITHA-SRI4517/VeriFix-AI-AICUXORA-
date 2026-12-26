import { useCallback, useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import type { BugSamplePreset } from './data/samples';
import { DashboardPage } from './pages/DashboardPage';
import { NewBugPage } from './pages/NewBugPage';
import { ReportsPage } from './pages/ReportsPage';
import { VerificationPage } from './pages/VerificationPage';
import { WorkspacePage } from './pages/WorkspacePage';
import type {
  DashboardStats,
  InvestigationDetail,
  InvestigationSummary,
  NewBugPayload,
  PageRoute,
} from './types';
import {
  applyRollback,
  approveFix,
  deleteInvestigation,
  fetchDashboard,
  fetchInvestigation,
  runAdditionalTests,
  submitBugReport,
} from './utils/api';

const EMPTY_STATS: DashboardStats = {
  totalInvestigations: 0,
  reproducedCount: 0,
  verifiedFixesCount: 0,
  pendingCount: 0,
  conflictCount: 0,
  rollbackCount: 0,
  totalTestsExecuted: 0,
  passedTestsTotal: 0,
};

export default function App() {
  const [activeRoute, setActiveRoute] = useState<PageRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('verifix-theme');

      if (saved === 'dark') return true;
      if (saved === 'light') return false;

      return (
        window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
      );
    } catch {
      return false;
    }
  });

  const [stats, setStats] = useState<DashboardStats>(EMPTY_STATS);
  const [investigations, setInvestigations] = useState<
    InvestigationSummary[]
  >([]);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] =
    useState<InvestigationDetail | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [pendingPreset, setPendingPreset] =
    useState<BugSamplePreset | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);

    try {
      window.localStorage.setItem(
        'verifix-theme',
        isDark ? 'dark' : 'light',
      );
    } catch {
      // Ignore storage quota/privacy restrictions
    }
  }, [isDark]);

  const loadDashboard = useCallback(
    async (preferredSelectedId?: string | null) => {
      try {
        setGlobalError(null);

        const data = await fetchDashboard();

        setStats(data.stats);
        setInvestigations(data.recent);
        setGeminiConfigured(data.geminiConfigured);

        setSelectedId((prev) => {
          const candidate =
            preferredSelectedId !== undefined
              ? preferredSelectedId
              : prev;

          if (
            candidate &&
            data.recent.some((investigation) => investigation.id === candidate)
          ) {
            return candidate;
          }

          return data.recent[0]?.id ?? null;
        });
      } catch (err) {
        setGlobalError(
          err instanceof Error
            ? err.message
            : 'Could not load dashboard data from the server.',
        );
      } finally {
        setLoadingDashboard(false);
      }
    },
    [],
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!selectedId) {
      setSelectedDetail(null);
      return;
    }

    let cancelled = false;

    setLoadingDetail(true);

    fetchInvestigation(selectedId)
      .then((detail) => {
        if (!cancelled) {
          setSelectedDetail(detail);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setGlobalError(
            err instanceof Error
              ? err.message
              : 'Could not load investigation details.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingDetail(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const handleOpenRouteWithId = (route: PageRoute, id: string) => {
    setSelectedId(id);
    setActiveRoute(route);
  };

  const handleLoadSample = (preset: BugSamplePreset) => {
    setPendingPreset(preset);
    setActiveRoute('new-bug');
  };

  const handleClearPreset = useCallback(() => {
    setPendingPreset(null);
  }, []);

  const handleSubmitBug = async (payload: NewBugPayload) => {
    const created = await submitBugReport(payload);

    setSelectedDetail(created);
    setSelectedId(created.id);

    await loadDashboard(created.id);

    setActiveRoute('workspace');
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteInvestigation(id);

      await loadDashboard(selectedId === id ? null : selectedId);
    } catch (err) {
      setGlobalError(
        err instanceof Error
          ? err.message
          : 'Failed to delete investigation.',
      );
    }
  };

  const handleRunAdditionalTests = async (id: string) => {
    const updated = await runAdditionalTests(id);

    setSelectedDetail(updated);

    await loadDashboard(updated.id);
  };

  const handleApproveFix = async (id: string, note: string) => {
    const updated = await approveFix(id, note);

    setSelectedDetail(updated);

    await loadDashboard(updated.id);
  };

  const handleApplyRollback = async (
    id: string,
    snapshotId: string,
    reason: string,
  ) => {
    const updated = await applyRollback(id, snapshotId, reason);

    setSelectedDetail(updated);

    await loadDashboard(updated.id);
  };

  const breadcrumbContext =
    activeRoute === 'workspace' ||
    activeRoute === 'verification' ||
    activeRoute === 'reports'
      ? selectedDetail?.projectName || undefined
      : activeRoute === 'new-bug'
        ? 'Bug Submission'
        : undefined;

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        pendingCount={stats.pendingCount}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeRoute={activeRoute}
          contextLabel={breadcrumbContext}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNewAnalysis={() => setActiveRoute('new-bug')}
        />

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {globalError && (
            <div
              role="alert"
              className="no-print mb-6 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-sm text-rose-800 dark:text-rose-200 flex items-center justify-between gap-3"
            >
              <span>{globalError}</span>

              <button
                type="button"
                onClick={() => setGlobalError(null)}
                className="text-xs font-medium underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeRoute === 'dashboard' && (
            <DashboardPage
              stats={stats}
              investigations={investigations}
              geminiConfigured={geminiConfigured}
              loading={loadingDashboard}
              onStartNewBug={() => setActiveRoute('new-bug')}
              onLoadSample={handleLoadSample}
              onOpenInvestigation={(id) =>
                handleOpenRouteWithId('workspace', id)
              }
              onOpenVerification={(id) =>
                handleOpenRouteWithId('verification', id)
              }
              onOpenReport={(id) =>
                handleOpenRouteWithId('reports', id)
              }
              onDeleteInvestigation={handleDelete}
            />
          )}

          {activeRoute === 'new-bug' && (
            <NewBugPage
              geminiConfigured={geminiConfigured}
              initialPreset={pendingPreset}
              onClearPreset={handleClearPreset}
              onSubmitBug={handleSubmitBug}
            />
          )}

          {activeRoute === 'workspace' && (
            <WorkspacePage
              investigations={investigations}
              selected={selectedDetail}
              loading={loadingDetail && !selectedDetail}
              onSelectInvestigation={setSelectedId}
              onRunAdditionalTests={handleRunAdditionalTests}
              onGoToVerification={(id) =>
                handleOpenRouteWithId('verification', id)
              }
              onGoToReports={(id) =>
                handleOpenRouteWithId('reports', id)
              }
              onStartNewBug={() => setActiveRoute('new-bug')}
            />
          )}

          {activeRoute === 'verification' && (
            <VerificationPage
              investigations={investigations}
              selected={selectedDetail}
              loading={loadingDetail && !selectedDetail}
              onSelectInvestigation={setSelectedId}
              onRunAdditionalTests={handleRunAdditionalTests}
              onApproveFix={handleApproveFix}
              onApplyRollback={handleApplyRollback}
              onGoToReports={(id) =>
                handleOpenRouteWithId('reports', id)
              }
            />
          )}

          {activeRoute === 'reports' && (
            <ReportsPage
              investigations={investigations}
              selected={selectedDetail}
              loading={loadingDetail && !selectedDetail}
              onSelectInvestigation={setSelectedId}
              onDeleteInvestigation={handleDelete}
            />
          )}
        </main>

        <footer className="no-print border-t border-slate-200 dark:border-slate-800/90 px-4 sm:px-6 lg:px-8 py-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>
              VeriFix AI · Verifiable Multi-Agent Code &amp; Incident Resolution
            </span>

            <span>AICUXORA 2027 · Problem Statement PS-07</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
