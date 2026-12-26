import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Printer,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { ReproductionLabel, VerificationLabel } from '../components/StatusIndicator';
import type { InvestigationDetail, InvestigationSummary } from '../types';
import { downloadHtmlReport, downloadMarkdownReport } from '../utils/reportExport';

export function ReportsPage({
  investigations,
  selected,
  loading,
  onSelectInvestigation,
  onDeleteInvestigation,
}: {
  investigations: InvestigationSummary[];
  selected: InvestigationDetail | null;
  loading: boolean;
  onSelectInvestigation: (id: string) => void;
  onDeleteInvestigation: (id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return investigations;
    return investigations.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        i.projectName.toLowerCase().includes(q) ||
        i.language.toLowerCase().includes(q),
    );
  }, [investigations, search]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left column: Previous investigations list */}
      <aside className="no-print lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Previous Investigations
          </h2>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter reports..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
            />
          </div>
        </div>

        <ul className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[640px] overflow-y-auto">
          {filtered.length === 0 ? (
            <li className="p-6 text-xs text-center text-slate-500 dark:text-slate-400">
              No matching reports found.
            </li>
          ) : (
            filtered.map((item) => {
              const active = selected?.id === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDelete(false);
                      onSelectInvestigation(item.id);
                    }}
                    className={`w-full text-left p-4 transition-colors ${
                      active
                        ? 'bg-blue-50/80 dark:bg-blue-500/12'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <p
                      className={`text-sm font-medium line-clamp-1 ${
                        active
                          ? 'text-blue-800 dark:text-blue-300'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                      {item.projectName} · {item.language}
                    </p>
                    <div className="mt-2">
                      <VerificationLabel status={item.verificationStatus} />
                    </div>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </aside>

      {/* Right column: Human-readable report sheet */}
      <article className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-4">
            <div className="h-8 w-2/3 rounded bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
            <div className="h-40 rounded bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
          </div>
        ) : !selected ? (
          <div className="p-12 text-center space-y-2">
            <FileText className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
              No report selected
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Choose an investigation from the list to read or download its final report.
            </p>
          </div>
        ) : (
          <div>
            {/* Action toolbar */}
            <div className="no-print flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadHtmlReport(selected)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download HTML Report</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadMarkdownReport(selected)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Markdown</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / PDF</span>
                </button>
              </div>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-600 dark:hover:text-rose-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              ) : (
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteInvestigation(selected.id);
                      setConfirmDelete(false);
                    }}
                    className="font-semibold text-rose-700 dark:text-rose-400 hover:underline"
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-slate-500 hover:underline"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            {/* Formatted report content */}
            <div className="p-6 sm:p-8 space-y-7">
              <header className="space-y-2 pb-5 border-b border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  VeriFix AI Final Bug Report · {selected.projectName} · {selected.language} ·{' '}
                  {selected.analysisMode === 'gemini' ? 'Gemini AI Analysis' : 'Demo Mode (Local Engine)'}
                </p>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {selected.title}
                </h1>
                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                  <VerificationLabel status={selected.verificationStatus} />
                  <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                    Generated {new Date(selected.report?.generatedAt || selected.updatedAt).toLocaleString()}
                  </span>
                </div>
              </header>

              <section className="space-y-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  1. Original Bug Description
                </h2>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {selected.description}
                </p>
                {selected.errorMessage && (
                  <p className="text-xs font-mono text-rose-700 dark:text-rose-400 bg-rose-50/70 dark:bg-rose-950/25 rounded-lg px-3 py-2">
                    Error message: {selected.errorMessage}
                  </p>
                )}
              </section>

              <section className="space-y-2 pt-5 border-t border-slate-200 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  2. Reproduction Status
                </h2>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  Status: <ReproductionLabel status={selected.reproductionStatus} />
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {selected.reproductionDetail || selected.report?.reproductionSummary}
                </p>
                {selected.reproductionSteps.length > 0 && (
                  <ol className="list-decimal list-inside space-y-1 text-sm text-slate-600 dark:text-slate-400 pt-1">
                    {selected.reproductionSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                )}
              </section>

              <section className="space-y-3 pt-5 border-t border-slate-200 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  3. Possible Root Causes
                </h2>
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {selected.hypotheses.map((h) => (
                    <div key={h.id} className="py-3 first:pt-0 space-y-1">
                      <div className="flex items-baseline justify-between gap-4">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {h.title}
                        </p>
                        <span className="text-xs font-semibold tabular-nums text-blue-700 dark:text-blue-400 shrink-0">
                          {h.confidence}% confidence
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {h.explanation}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Evidence: {h.evidenceSummary}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-3 pt-5 border-t border-slate-200 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  4. Tests Performed and Results
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <th className="py-2 pr-4 font-medium">Test Name</th>
                        <th className="py-2 px-3 font-medium">Result</th>
                        <th className="py-2 px-3 font-medium">Output Summary</th>
                        <th className="py-2 pl-3 font-medium text-right">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {selected.testCases.map((tc) => (
                        <tr key={tc.id}>
                          <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100 align-top">
                            {tc.name}
                          </td>
                          <td className="py-2.5 px-3 align-top whitespace-nowrap">
                            {tc.status === 'passed' ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Pass
                              </span>
                            ) : tc.status === 'warning' ? (
                              <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                                <AlertTriangle className="w-3.5 h-3.5" /> Warning
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400 font-medium">
                                <XCircle className="w-3.5 h-3.5" /> Fail
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 align-top">
                            {tc.actualOutput}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400 align-top whitespace-nowrap">
                            {tc.durationMs} ms
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="space-y-2 pt-5 border-t border-slate-200 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  5. Conflicting Evidence
                </h2>
                {selected.conflicts.length === 0 ? (
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    No conflicting conclusions were detected between agents.
                  </p>
                ) : (
                  selected.conflicts.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/60 dark:bg-amber-950/20 p-4 space-y-1.5 text-sm"
                    >
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {c.title} ({c.status === 'resolved' ? 'Reviewed' : 'Unresolved'})
                      </p>
                      <p className="text-slate-700 dark:text-slate-300 text-xs">
                        <strong>{c.agentA}:</strong> {c.conclusionA}
                      </p>
                      <p className="text-slate-700 dark:text-slate-300 text-xs">
                        <strong>{c.agentB}:</strong> {c.conclusionB}
                      </p>
                      <p className="text-slate-600 dark:text-slate-400 text-xs">
                        {c.explanation}
                      </p>
                    </div>
                  ))
                )}
              </section>

              <section className="space-y-3 pt-5 border-t border-slate-200 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  6. Recommended Fix
                </h2>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {selected.proposedFixExplanation}
                </p>
                {selected.proposedFixCode && (
                  <pre className="p-4 rounded-xl bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed overflow-x-auto">
                    <code>{selected.proposedFixCode}</code>
                  </pre>
                )}
              </section>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5 border-t border-slate-200 dark:border-slate-800">
                <section className="space-y-1.5">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    7. Verification Status
                  </h2>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {selected.report?.verificationSummary || 'Awaiting final review.'}
                  </p>
                </section>

                <section className="space-y-1.5">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    8. Rollback Recommendation
                  </h2>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {selected.report?.rollbackRecommendation || 'No rollback required.'}
                  </p>
                </section>
              </div>
            </div>
          </div>
        )}
      </article>
    </div>
  );
}
