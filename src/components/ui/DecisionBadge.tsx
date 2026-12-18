import type { DecisionValue, DocumentAuthority } from '../../../shared/types.ts';
import { CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';

export function DecisionTag({ decision, size = 'md' }: { decision: DecisionValue; size?: 'sm' | 'md' | 'lg' }) {
  const styles: Record<DecisionValue, { label: string; cls: string; Icon: typeof CheckCircle2 }> = {
    eligible: {
      label: 'Eligible',
      cls: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30',
      Icon: CheckCircle2,
    },
    ineligible: {
      label: 'Ineligible',
      cls: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30',
      Icon: XCircle,
    },
    insufficient_info: {
      label: 'Insufficient Info',
      cls: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30',
      Icon: AlertTriangle,
    },
  };

  const { label, cls, Icon } = styles[decision];
  const sizeCls =
    size === 'sm'
      ? 'text-xs px-2 py-0.5 gap-1'
      : size === 'lg'
      ? 'text-sm font-semibold px-3.5 py-1.5 gap-2'
      : 'text-xs font-medium px-2.5 py-1 gap-1.5';

  return (
    <span className={`inline-flex items-center rounded border whitespace-nowrap shrink-0 ${cls} ${sizeCls}`}>
      <Icon className={size === 'lg' ? 'w-4 h-4' : 'w-3.5 h-3.5'} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function formatAuthorityLabel(authority: DocumentAuthority): string {
  switch (authority) {
    case 'official_correction':
      return 'Official Correction';
    case 'approved_waiver':
      return 'Approved Waiver';
    case 'final_policy':
      return 'Final Policy';
    case 'tentative_notice':
      return 'Tentative Notice';
    case 'draft_policy':
      return 'Draft Policy';
    case 'rejected_spoof':
      return 'Rejected / Unverified';
    case 'student_record':
      return 'Student Record';
    case 'noise':
      return 'Noise / Unrelated';
  }
}

export function authorityTextClass(authority: DocumentAuthority): string {
  switch (authority) {
    case 'official_correction':
      return 'text-cyan-700 dark:text-cyan-400';
    case 'approved_waiver':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'final_policy':
      return 'text-blue-700 dark:text-blue-400';
    case 'tentative_notice':
    case 'draft_policy':
      return 'text-amber-700 dark:text-amber-400';
    case 'rejected_spoof':
      return 'text-rose-700 dark:text-rose-400';
    case 'student_record':
      return 'text-indigo-700 dark:text-indigo-400';
    case 'noise':
      return 'text-slate-500 dark:text-slate-400';
  }
}
