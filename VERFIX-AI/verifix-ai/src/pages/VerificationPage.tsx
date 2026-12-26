import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Loader2,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { CodeDiffView } from '../components/CodeDiffView';
import { VerificationLabel } from '../components/StatusIndicator';
import type { InvestigationDetail, InvestigationSummary } from '../types';

export function VerificationPage({
  investigations,
  selected,
  loading,
  onSelectInvestigation,
  onRunAdditionalTests,
  onApproveFix,
  onApplyRollback,
  onGoToReports,
}: {
  investigations: InvestigationSummary[];
  selected: InvestigationDetail | null;
  loading: boolean;
  onSelectInvestigation: (id: string) => void;
  onRunAdditionalTests: (id: string) => Promise<void>;
  onApproveFix: (id: string, note: string) => Promise<void>;
  onApplyRollback: (id: string, snapshotId: string, reason: string) => Promise<void>;
  onGoToReports: (id: string) => void;
}) {
  const [approvalNote, setApprovalNote] = useState('');
  const [rollbackReason, setRollbackReason] = useState('');
  const [selectedSnapshotId, setSelectedSnapshotId] = useState('');
  const [confirmingRollback, setConfirmingRollback] = useState(false);
  const [busyAction, setBusyAction] = useState<'tests' | 'approve' | 'rollback' | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    setFeedback(null);
    setConfirmingRollback(false);
    setApprovalNote('');
    setRollbackReason('');
    if (!selected) {
      setSelectedSnapshotId('');
      return;
    }
    const target = selected.snapshots.find((s) => s.isRollbackTarget) || selected.snapshots[0];
    setSelectedSnapshotId(target?.id ?? '');
  }, [selected?.id, selected?.snapshots.length]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
        <div className="h-64 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
      </div>
    );
  }

  if (!selected) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-12 text-center space-y-2">
        <ShieldCheck className="w-8 h-8 text-slate-400 mx-auto" />
        <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Select an investigation to verify
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Submit a bug report first to review verification gates and rollback snapshots.
        </p>
      </div>
    );
  }

  const hasUnresolvedConflict = selected.unresolvedConflictCount > 0;
  const isApproved = selected.verificationStatus === 'approved';
  const isRolledBack = selected.verificationStatus === 'rolled_back';
  const chosenSnapshot = selected.snapshots.find((s) => s.id === selectedSnapshotId);

  const checklist = [
    {
      label: 'Bug reproduced or analyzed cleanly',
      passed: selected.reproductionStatus !== 'not_reproduced',
      detail:
        selected.reproductionStatus === 'reproduced'
          ? 'Confirmed inside isolated sandbox.'
          : selected.reproductionStatus === 'partially_reproduced'
            ? 'Partially confirmed using report clues and static inspection.'
            : 'Needs more failing input context.',
    },
    {
      label: 'Competing hypotheses documented',
      passed: selected.hypotheses.length > 0,
      detail: `${selected.hypotheses.length} root-cause explanation${selected.hypotheses.length === 1 ? '' : 's'} ranked by confidence.`,
    },
    {
      label: 'No failing safety tests',
      passed: selected.failedTests === 0,
      detail:
        selected.failedTests === 0
          ? `All ${selected.passedTests} executed checks passed without failure.`
          : `${selected.failedTests} test${selected.failedTests === 1 ? '' : 's'} failed — review before approving changes.`,
    },
    {
      label: 'No unresolved agent conflicts',
      passed: !hasUnresolvedConflict,
      detail: hasUnresolvedConflict
        ? 'Automatic approval is locked until additional verification tests resolve the conflict.'
        : 'All agent conclusions have been reconciled.',
    },
  ];

  const handleRunTests = async () => {
    setFeedback(null);
    setBusyAction('tests');
    try {
      await onRunAdditionalTests(selected.id);
      setFeedback({
        type: 'success',
        message: 'Additional boundary tests finished and were recorded in SQLite. You can now review and decide.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to run additional tests.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleApprove = async () => {
    setFeedback(null);
    setBusyAction('approve');
    try {
      await onApproveFix(selected.id, approvalNote);
      setApprovalNote('');
      setFeedback({
        type: 'success',
        message: 'Fix approved and saved. Original baseline snapshot remains safely stored for future rollback.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to approve fix.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRollback = async () => {
    if (!selectedSnapshotId) return;
    setFeedback(null);
    setBusyAction('rollback');
    try {
      await onApplyRollback(selected.id, selectedSnapshotId, rollbackReason);
      setConfirmingRollback(false);
      setRollbackReason('');
      setFeedback({
        type: 'success',
        message: `Safe rollback completed. Restored active version to ${chosenSnapshot?.versionLabel || 'selected snapshot'}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to complete rollback.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span>{selected.projectName}</span>
            <span aria-hidden="true">·</span>
            <VerificationLabel status={selected.verificationStatus} />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Evidence-Based Verification Center
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <label htmlFor="verifySwitcher" className="sr-only">
            Select investigation
          </label>
          <select
            id="verifySwitcher"
            value={selected.id}
            onChange={(e) => onSelectInvestigation(e.target.value)}
            className="max-w-[280px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
          >
            {investigations.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onGoToReports(selected.id)}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Open Final Report
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
              : 'border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Safety Checklist */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Verification Readiness Checklist
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Unverified fixes and conflicting tool outputs are never approved automatically.
            </p>
          </div>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleRunTests}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap self-start sm:self-center"
          >
            {busyAction === 'tests' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FlaskConical className="w-3.5 h-3.5" />
            )}
            <span>Run Additional Verification Tests</span>
          </button>
        </div>

        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {checklist.map((item) => (
            <li key={item.label} className="px-5 py-3.5 flex items-start gap-3">
              {item.passed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {item.label}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Dual Decision Controls: Fix Approval vs Safe Rollback */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Approve Proposed Fix */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Approve Proposed Fix
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {selected.proposedFixExplanation}
            </p>
          </div>

          {hasUnresolvedConflict && (
            <div className="flex items-start gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Approval is locked because an unresolved agent conflict exists. Click
                “Run Additional Verification Tests” above first.
              </span>
            </div>
          )}

          {selected.rollbackRecommended && !isRolledBack && (
            <div className="flex items-start gap-2 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 px-3.5 py-2.5 text-xs text-rose-900 dark:text-rose-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                The Recovery Agent recommends restoring the previous safe version before shipping
                any new changes.
              </span>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="approvalNote"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Approval note (optional)
            </label>
            <textarea
              id="approvalNote"
              rows={2}
              value={approvalNote}
              onChange={(e) => setApprovalNote(e.target.value)}
              disabled={isApproved || hasUnresolvedConflict}
              placeholder="Record why you verified and approved this solution..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/40 disabled:opacity-50"
            />
          </div>

          <button
            type="button"
            disabled={isApproved || hasUnresolvedConflict || busyAction !== null}
            onClick={handleApprove}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-medium transition-colors"
          >
            {busyAction === 'approve' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ShieldCheck className="w-4 h-4" />
            )}
            <span>{isApproved ? 'Fix Already Approved' : 'Approve Proposed Fix'}</span>
          </button>
        </section>

        {/* Safe Rollback Recovery */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Safe Rollback Recovery
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              The Recovery Agent preserves previous working versions. Rollback always requires
              explicit developer approval before updating the active snapshot.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="snapshotSelect"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Choose saved snapshot version
            </label>
            <select
              id="snapshotSelect"
              value={selectedSnapshotId}
              onChange={(e) => {
                setSelectedSnapshotId(e.target.value);
                setConfirmingRollback(false);
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
            >
              {selected.snapshots.map((snap) => (
                <option key={snap.id} value={snap.id}>
                  {snap.versionLabel}
                  {snap.isActive ? ' — Active now' : ''}
                  {snap.isRollbackTarget ? ' — Safe target' : ''}
                </option>
              ))}
            </select>
            {chosenSnapshot && (
              <p className="text-xs text-slate-500 dark:text-slate-400">{chosenSnapshot.note}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="rollbackReason"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Rollback reason (optional)
            </label>
            <textarea
              id="rollbackReason"
              rows={2}
              value={rollbackReason}
              onChange={(e) => setRollbackReason(e.target.value)}
              placeholder="Explain why you are restoring this version..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
            />
          </div>

          {!confirmingRollback ? (
            <button
              type="button"
              disabled={!selectedSnapshotId || busyAction !== null}
              onClick={() => setConfirmingRollback(true)}
              className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                selected.rollbackRecommended && !isRolledBack
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : 'border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restore Selected Snapshot</span>
            </button>
          ) : (
            <div className="rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/25 p-3 space-y-3">
              <p className="text-xs font-medium text-rose-900 dark:text-rose-200">
                Confirm rollback to “{chosenSnapshot?.versionLabel}”? This updates the active version in SQLite.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleRollback}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium"
                >
                  {busyAction === 'rollback' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm Rollback</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingRollback(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:underline"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Snapshot vs Proposed Fix Code Preview */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Version Snapshot Comparison
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Compare the selected snapshot with the proposed fix before applying any action.
          </p>
        </div>

        <CodeDiffView
          beforeCode={chosenSnapshot?.codeContent || selected.codeSnippet}
          afterCode={selected.proposedFixCode}
          beforeLabel={chosenSnapshot?.versionLabel || 'Original Snapshot'}
          afterLabel="Proposed Fix"
          language={selected.language}
        />
      </section>
    </div>
  );
}
