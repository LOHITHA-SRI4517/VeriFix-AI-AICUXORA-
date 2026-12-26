import { AlertTriangle, Check, RotateCcw } from 'lucide-react';
import type { InvestigationStage } from '../types';

const STAGES = [
  { key: 'submitted', label: 'Bug Submitted' },
  { key: 'reproducing', label: 'Reproducing Bug' },
  { key: 'hypothesizing', label: 'Investigating Causes' },
  { key: 'testing', label: 'Running Tests' },
  { key: 'verifying', label: 'Verifying Results' },
  { key: 'outcome', label: 'Outcome Ready' },
] as const;

function getActiveStepIndex(stage: InvestigationStage): number {
  switch (stage) {
    case 'submitted':
      return 0;
    case 'reproducing':
      return 1;
    case 'hypothesizing':
      return 2;
    case 'testing':
      return 3;
    case 'verifying':
    case 'conflict_detected':
      return 4;
    case 'fix_recommended':
    case 'rollback_required':
    case 'resolved':
    case 'rolled_back':
      return 5;
    default:
      return 0;
  }
}

export function StageStepper({ stage }: { stage: InvestigationStage }) {
  const activeIdx = getActiveStepIndex(stage);
  const isConflict = stage === 'conflict_detected';
  const isRollback = stage === 'rollback_required' || stage === 'rolled_back';

  const finalLabel =
    stage === 'rollback_required'
      ? 'Rollback Required'
      : stage === 'rolled_back'
        ? 'Rolled Back Safely'
        : stage === 'resolved'
          ? 'Fix Approved'
          : isConflict
            ? 'Conflict Review'
            : 'Fix Recommended';

  return (
    <div className="w-full overflow-x-auto pb-1">
      <ol className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 min-w-[300px]">
        {STAGES.map((step, index) => {
          const isCompleted = index < activeIdx || (index === 5 && activeIdx === 5 && !isConflict && !isRollback);
          const isCurrent = index === activeIdx;
          const label = index === 5 ? finalLabel : step.label;

          let circleClasses =
            'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700';
          if (isCompleted) {
            circleClasses =
              'bg-blue-600 text-white border-blue-600 dark:bg-blue-500 dark:border-blue-500';
          } else if (isCurrent && isConflict) {
            circleClasses =
              'bg-amber-600 text-white border-amber-600 dark:bg-amber-500 dark:border-amber-500';
          } else if (isCurrent && isRollback) {
            circleClasses =
              stage === 'rolled_back'
                ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-indigo-500 dark:border-indigo-500'
                : 'bg-rose-600 text-white border-rose-600 dark:bg-rose-500 dark:border-rose-500';
          } else if (isCurrent) {
            circleClasses =
              'bg-blue-600 text-white border-blue-600 dark:bg-blue-500 dark:border-blue-500';
          }

          return (
            <li
              key={step.key}
              className="flex items-start gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800"
            >
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums ${circleClasses}`}
                aria-hidden="true"
              >
                {isCurrent && isConflict ? (
                  <AlertTriangle className="h-3.5 w-3.5" />
                ) : isCurrent && isRollback ? (
                  <RotateCcw className="h-3.5 w-3.5" />
                ) : isCompleted ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  index + 1
                )}
              </span>
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  Step {index + 1}
                </p>
                <p
                  className={`text-xs font-medium leading-snug ${
                    isCurrent || isCompleted
                      ? 'text-slate-900 dark:text-slate-100'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {label}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
