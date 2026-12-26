import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { ReproductionStatus, VerificationStatus } from '../types';

export function VerificationLabel({ status }: { status: VerificationStatus }) {
  switch (status) {
    case 'approved':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Fix Approved</span>
        </span>
      );
    case 'verified':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Verified</span>
        </span>
      );
    case 'conflict':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>Conflict Detected</span>
        </span>
      );
    case 'rollback_recommended':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400 whitespace-nowrap">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>Rollback Required</span>
        </span>
      );
    case 'rolled_back':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-400 whitespace-nowrap">
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          <span>Rolled Back Safely</span>
        </span>
      );
    case 'failed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400 whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Verification Failed</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>Pending Review</span>
        </span>
      );
  }
}

export function ReproductionLabel({ status }: { status: ReproductionStatus }) {
  switch (status) {
    case 'reproduced':
      return (
        <span className="text-emerald-700 dark:text-emerald-400 font-medium">
          Reproduced
        </span>
      );
    case 'partially_reproduced':
      return (
        <span className="text-amber-700 dark:text-amber-400 font-medium">
          Partially Reproduced
        </span>
      );
    case 'not_reproduced':
      return (
        <span className="text-slate-600 dark:text-slate-400 font-medium">
          Needs More Input
        </span>
      );
    default:
      return (
        <span className="text-slate-500 dark:text-slate-400 font-medium">
          Pending
        </span>
      );
  }
}
