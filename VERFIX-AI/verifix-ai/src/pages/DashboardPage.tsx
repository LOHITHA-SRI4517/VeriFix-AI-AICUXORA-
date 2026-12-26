import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { VerificationLabel } from '../components/StatusIndicator';
import { BUG_SAMPLE_PRESETS, type BugSamplePreset } from '../data/samples';
import type { DashboardStats, InvestigationSummary } from '../types';

type FilterTab = 'all' | 'verified' | 'conflict' | 'rollback' | 'pending';

function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  const diffMin = Math.round((Date.now() - date.getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function DashboardPage({
  stats,
  investigations,
  geminiConfigured,
  loading,
  onStartNewBug,
  onLoadSample,
  onOpenInvestigation,
  onOpenVerification,
  onOpenReport,
  onDeleteInvestigation,
}: {
  stats: DashboardStats;
  investigations: InvestigationSummary[];
  geminiConfigured: boolean;
  loading: boolean;
  onStartNewBug: () => void;
  onLoadSample: (preset: BugSamplePreset) => void;
  onOpenInvestigation: (id: string) => void;
  onOpenVerification: (id: string) => void;
  onOpenReport: (id: string) => void;
  onDeleteInvestigation: (id: string) => void;
}) {
  const [heroFailed, setHeroFailed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return investigations.filter((inv) => {
      if (filterTab === 'verified' && !['verified', 'approved'].includes(inv.verificationStatus)) return false;
      if (filterTab === 'conflict' && inv.verificationStatus !== 'conflict' && inv.unresolvedConflictCount === 0) return false;
      if (filterTab === 'rollback' && !['rollback_recommended', 'rolled_back'].includes(inv.verificationStatus)) return false;
      if (filterTab === 'pending' && !['pending', 'conflict', 'rollback_recommended'].includes(inv.verificationStatus)) return false;

      if (!q) return true;
      return (
        inv.title.toLowerCase().includes(q) ||
        inv.projectName.toLowerCase().includes(q) ||
        inv.language.toLowerCase().includes(q)
      );
    });
  }, [investigations, filterTab, searchQuery]);

  const kpis = [
    {
      label: 'Total Bugs Analyzed',
      value: stats.totalInvestigations,
      note: `${stats.totalTestsExecuted} sandbox tests executed`,
    },
    {
      label: 'Bugs Reproduced',
      value: stats.reproducedCount,
      note: stats.totalInvestigations
        ? `${Math.round((stats.reproducedCount / stats.totalInvestigations) * 100)}% reproduction rate`
        : 'Ready for first report',
    },
    {
      label: 'Verified Fixes',
      value: stats.verifiedFixesCount,
      note: 'Backed by passing test evidence',
    },
    {
      label: 'Pending Investigations',
      value: stats.pendingCount,
      note:
        stats.conflictCount > 0
          ? `${stats.conflictCount} active conflict${stats.conflictCount > 1 ? 's' : ''} paused`
          : stats.rollbackCount > 0
            ? `${stats.rollbackCount} rollback review${stats.rollbackCount > 1 ? 's' : ''}`
            : 'No unresolved conflicts',
    },
  ];

  const tabs: Array<{ key: FilterTab; label: string }> = [
    { key: 'all', label: 'All' },
    { key: 'verified', label: 'Verified' },
    { key: 'conflict', label: 'Conflicts' },
    { key: 'rollback', label: 'Rollbacks' },
    { key: 'pending', label: 'Pending' },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#0F172A] text-white min-h-[220px] flex items-center">
        {!heroFailed ? (
          <img
            src="/src/assets/images/hero_sandbox_layers_1798265357785.jpg"
            alt="Layered translucent glass planes representing isolated verification environments"
            referrerPolicy="no-referrer"
            onError={() => setHeroFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-right opacity-90"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#312E81]"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0B1120]/95 via-[#0B1120]/82 to-[#0B1120]/30"
        />

        <div className="relative z-10 p-6 sm:p-8 lg:p-10 max-w-2xl space-y-4">
          <p className="text-xs font-medium text-blue-300">
            AICUXORA 2027 · Problem Statement PS-07 · Multi-Agent Verification
          </p>
          <h1 className="text-2xl sm:text-3xl lg:text-[2.1rem] font-bold tracking-tight text-white leading-tight">
            Debug bugs with evidence, conflict checks, and safe rollbacks
          </h1>
          <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed max-w-xl">
            Submit a bug report, error message, or code file. Five specialized agents reproduce the
            issue in an isolated environment, compare competing causes, run tests, flag contradictions,
            and preserve a safe version before any change is approved.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onStartNewBug}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Analyze a Bug</span>
            </button>
            <span className="text-xs text-slate-300/90">
              {geminiConfigured
                ? 'Gemini AI ready · Sandbox enabled'
                : 'Transparent local demo mode · Real Node & Python sandbox enabled'}
            </span>
          </div>
        </div>
      </section>

      {/* KPI Metrics Row */}
      <section aria-label="Investigation metrics">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#111827] divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden">
          {kpis.map((kpi, idx) => (
            <div
              key={kpi.label}
              className={`p-5 sm:p-6 ${idx >= 2 ? 'sm:border-t xl:border-t-0 border-slate-200 dark:border-slate-800' : ''}`}
            >
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                {kpi.label}
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
                {loading ? '—' : kpi.value}
              </p>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {kpi.note}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Active Conflict Notice if any */}
      {stats.conflictCount > 0 && (
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/25 px-5 py-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                {stats.conflictCount} investigation{stats.conflictCount > 1 ? 's have' : ' has'} conflicting agent conclusions
              </p>
              <p className="text-xs text-amber-800 dark:text-amber-300/90 mt-0.5">
                Automatic approval is paused until additional tests are executed and reviewed.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const target = investigations.find((i) => i.unresolvedConflictCount > 0);
              if (target) onOpenInvestigation(target.id);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            <span>Review Conflict</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      )}

      {/* Recent Investigations Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Recent Investigations
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              All records are loaded from the SQLite database. Select a row to inspect live evidence.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, project, language"
                className="w-full sm:w-60 pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
              />
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 overflow-x-auto">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilterTab(tab.key)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    filterTab === tab.key
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-12 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              No investigations match your current filter
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Submit a new bug report or clear your search filter to see stored investigations.
            </p>
            <button
              type="button"
              onClick={onStartNewBug}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Submit First Bug</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/40 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">Bug Report</th>
                  <th className="py-3 px-4">Language</th>
                  <th className="py-3 px-4">Tests</th>
                  <th className="py-3 px-4">Verification</th>
                  <th className="py-3 px-4">Updated</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-sm">
                {filtered.map((inv) => (
                  <tr
                    key={inv.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-5 max-w-[360px]">
                      <button
                        type="button"
                        onClick={() => onOpenInvestigation(inv.id)}
                        className="text-left group focus-visible:outline-2 focus-visible:outline-blue-600 rounded"
                      >
                        <p className="font-medium text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors line-clamp-1">
                          {inv.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                          {inv.projectName} · {inv.analysisMode === 'gemini' ? 'Gemini AI' : 'Demo Engine'}
                        </p>
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {inv.language}
                    </td>
                    <td className="py-3.5 px-4 text-xs tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {inv.passedTests} pass · {inv.failedTests} fail
                    </td>
                    <td className="py-3.5 px-4">
                      <VerificationLabel status={inv.verificationStatus} />
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {formatRelativeDate(inv.updatedAt)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3 text-xs font-medium">
                        <button
                          type="button"
                          onClick={() => onOpenInvestigation(inv.id)}
                          className="text-blue-700 dark:text-blue-400 hover:underline"
                        >
                          Inspect
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenVerification(inv.id)}
                          className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:underline"
                        >
                          Verify
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenReport(inv.id)}
                          className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:underline"
                        >
                          Report
                        </button>
                        {confirmDeleteId === inv.id ? (
                          <span className="inline-flex items-center gap-1.5 pl-1 border-l border-slate-200 dark:border-slate-700">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteInvestigation(inv.id);
                                setConfirmDeleteId(null);
                              }}
                              className="text-rose-700 dark:text-rose-400 hover:underline"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-slate-500 hover:underline"
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(inv.id)}
                            aria-label={`Delete ${inv.title}`}
                            className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Quick Demo Presets */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Try a sample bug report
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
            Loads straight into the submission form so you can inspect and run it
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {BUG_SAMPLE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onLoadSample(preset)}
              className="group text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-blue-400 dark:hover:border-blue-500/70 transition-colors"
            >
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {preset.language} · {preset.summary}
              </p>
              <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                {preset.label}
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                {preset.description}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
