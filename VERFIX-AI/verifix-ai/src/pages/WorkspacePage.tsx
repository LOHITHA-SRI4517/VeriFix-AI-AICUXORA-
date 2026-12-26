import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  FlaskConical,
  Loader2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { CodeDiffView } from '../components/CodeDiffView';
import { StageStepper } from '../components/StageStepper';
import { ReproductionLabel, VerificationLabel } from '../components/StatusIndicator';
import type { InvestigationDetail, InvestigationSummary } from '../types';

function executionModeLabel(mode: 'sandbox_node' | 'sandbox_python' | 'static_check'): string {
  if (mode === 'sandbox_node') return 'Node Sandbox';
  if (mode === 'sandbox_python') return 'Python Sandbox';
  return 'Static Check';
}

export function WorkspacePage({
  investigations,
  selected,
  loading,
  onSelectInvestigation,
  onRunAdditionalTests,
  onGoToVerification,
  onGoToReports,
  onStartNewBug,
}: {
  investigations: InvestigationSummary[];
  selected: InvestigationDetail | null;
  loading: boolean;
  onSelectInvestigation: (id: string) => void;
  onRunAdditionalTests: (id: string) => Promise<void>;
  onGoToVerification: (id: string) => void;
  onGoToReports: (id: string) => void;
  onStartNewBug: () => void;
}) {
  const [runningExtra, setRunningExtra] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-24 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
        <div className="h-64 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
      </div>
    );
  }

  if (!selected) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-12 text-center space-y-3">
        <FlaskConical className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          No investigation selected
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Submit a bug report to watch the five specialized agents reproduce, investigate, test, and verify the solution.
        </p>
        <button
          type="button"
          onClick={onStartNewBug}
          className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
        >
          Analyze a Bug
        </button>
      </div>
    );
  }

  const unresolvedConflicts = selected.conflicts.filter((c) => c.status === 'unresolved');

  const handleRunExtra = async () => {
    setActionError(null);
    setRunningExtra(true);
    try {
      await onRunAdditionalTests(selected.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to execute additional tests.');
    } finally {
      setRunningExtra(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {selected.projectName} · {selected.language} ·{' '}
            {selected.analysisMode === 'gemini' ? 'Gemini AI Analysis' : 'Demo Mode (Local Engine)'}
          </p>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {selected.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <label htmlFor="workspaceSwitcher" className="sr-only">
            Switch investigation
          </label>
          <select
            id="workspaceSwitcher"
            value={selected.id}
            onChange={(e) => onSelectInvestigation(e.target.value)}
            className="max-w-[260px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
          >
            {investigations.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onGoToVerification(selected.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verification Center</span>
          </button>

          <button
            type="button"
            onClick={() => onGoToReports(selected.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>View Report</span>
          </button>
        </div>
      </div>

      {/* 6-Stage Progress Card */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <VerificationLabel status={selected.verificationStatus} />
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
            <span>
              Reproduction: <ReproductionLabel status={selected.reproductionStatus} />
            </span>
            <span aria-hidden="true">·</span>
            <span>Confidence: {selected.confidenceScore}%</span>
            <span aria-hidden="true">·</span>
            <span>
              Tests: {selected.passedTests} passed, {selected.failedTests} failed
            </span>
          </div>
        </div>

        <StageStepper stage={selected.stage} />

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
            Final Investigation Summary
          </p>
          <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
            {selected.finalResultSummary}
          </p>
        </div>
      </section>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-sm text-rose-800 dark:text-rose-200"
        >
          {actionError}
        </div>
      )}

      {/* Conflict Detection Panel */}
      {selected.conflicts.length > 0 && (
        <section
          aria-label="Conflict detection"
          className={`rounded-xl border p-5 sm:p-6 space-y-4 ${
            unresolvedConflicts.length > 0
              ? 'border-amber-300 dark:border-amber-800/80 bg-amber-50/60 dark:bg-amber-950/20'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  unresolvedConflicts.length > 0
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {unresolvedConflicts.length > 0
                    ? 'Conflicting agent conclusions detected'
                    : 'Previously detected conflict reviewed'}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {unresolvedConflicts.length > 0
                    ? 'Automatic fix approval is paused until additional tests break the tie.'
                    : 'Additional evidence or recovery escalation resolved this contradiction.'}
                </p>
              </div>
            </div>

            {unresolvedConflicts.length > 0 && (
              <button
                type="button"
                disabled={runningExtra}
                onClick={handleRunExtra}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 disabled:opacity-60 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                {runningExtra ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Running Extra Tests…</span>
                  </>
                ) : (
                  <>
                    <FlaskConical className="w-3.5 h-3.5" />
                    <span>Run Additional Verification Tests</span>
                  </>
                )}
              </button>
            )}
          </div>

          {selected.conflicts.map((conflict) => (
            <div
              key={conflict.id}
              className="pt-4 border-t border-amber-200/80 dark:border-slate-800 space-y-3"
            >
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {conflict.title}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {conflict.agentA} concluded:
                  </p>
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    {conflict.conclusionA}
                  </p>
                </div>
                <div className="space-y-1 md:border-l md:border-slate-300/70 md:dark:border-slate-700 md:pl-4">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {conflict.agentB} concluded:
                  </p>
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    {conflict.conclusionB}
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <strong>Why they conflict:</strong> {conflict.explanation}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {conflict.resolutionNote ? (
                  <span>
                    <strong>Resolution note:</strong> {conflict.resolutionNote}
                  </span>
                ) : (
                  <span>
                    <strong>Required next step:</strong> {conflict.resolutionRequirement}
                  </span>
                )}
              </p>
            </div>
          ))}
        </section>
      )}

      {/* Two-Column Investigation Grid: Hypotheses + Agent Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Competing Hypotheses */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Competing Root-Cause Hypotheses
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Plain-language explanations ranked by confidence and evidence.
            </p>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {selected.hypotheses.map((hyp) => (
              <div key={hyp.id} className="p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {hyp.title}
                  </h3>
                  <span className="text-xs font-semibold tabular-nums text-blue-700 dark:text-blue-400 shrink-0">
                    {hyp.confidence}% confidence
                  </span>
                </div>

                {/* Subtle progress bar */}
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      hyp.status === 'refuted'
                        ? 'bg-slate-400 dark:bg-slate-600'
                        : hyp.status === 'supported'
                          ? 'bg-emerald-600 dark:bg-emerald-500'
                          : 'bg-blue-600 dark:bg-violet-500'
                    }`}
                    style={{ width: `${Math.max(4, Math.min(100, hyp.confidence))}%` }}
                  />
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {hyp.explanation}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <strong>Evidence:</strong> {hyp.evidenceSummary}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  <strong>Suggested fix:</strong> {hyp.proposedFixSummary}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Agent Activity Timeline */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Agent Activity Timeline
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Chronological decisions recorded by each specialized agent.
            </p>
          </div>
          <ol className="divide-y divide-slate-200 dark:divide-slate-800">
            {selected.events.map((ev) => (
              <li key={ev.id} className="p-4 flex items-start gap-3">
                <span className="mt-0.5 shrink-0">
                  {ev.status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  ) : ev.status === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  )}
                </span>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {ev.agentName}
                    </span>
                    <span className="text-slate-400 dark:text-slate-500 tabular-nums">
                      {new Date(ev.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-200">
                    {ev.summary}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {ev.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* Sandboxed Test Results Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Isolated Test Results
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Readable outputs recorded from isolated sandbox execution and structural checks.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {selected.passedTests} passed · {selected.failedTests} failed · {selected.testCases.length} total
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/40 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5">Test Case</th>
                <th className="py-3 px-4">Environment</th>
                <th className="py-3 px-4">Result</th>
                <th className="py-3 px-4">Actual Output</th>
                <th className="py-3 px-5 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-sm">
              {selected.testCases.map((tc) => (
                <tr key={tc.id}>
                  <td className="py-3.5 px-5 align-top max-w-[260px]">
                    <p className="font-medium text-slate-900 dark:text-slate-100">{tc.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {tc.description}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 align-top text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {executionModeLabel(tc.executionMode)}
                  </td>
                  <td className="py-3.5 px-4 align-top whitespace-nowrap">
                    {tc.status === 'passed' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Passed</span>
                      </span>
                    ) : tc.status === 'warning' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Warning</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Failed</span>
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 align-top text-xs text-slate-700 dark:text-slate-300 max-w-[380px]">
                    <p>{tc.actualOutput}</p>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">
                      Expected: {tc.expectedOutcome}
                    </p>
                  </td>
                  <td className="py-3.5 px-5 align-top text-right text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap">
                    {tc.durationMs} ms
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Proposed Fix Diff Preview */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Proposed Fix Comparison
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {selected.proposedFixExplanation}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onGoToVerification(selected.id)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            <span>Proceed to Verification</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <CodeDiffView
          beforeCode={selected.codeSnippet}
          afterCode={selected.proposedFixCode}
          language={selected.language}
        />
      </section>
    </div>
  );
}
