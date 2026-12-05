import { AlertTriangle, CheckCircle2, Clock, Info, ShieldAlert } from 'lucide-react';
import type { CaseStatus, ReviewPriority, TypologyStatus } from '../types/scrn';

export function PriorityLabel({ priority }: { priority: ReviewPriority }) {
  const styles: Record<ReviewPriority, { text: string; icon: typeof AlertTriangle }> = {
    'Urgent Review': { text: 'text-red-700', icon: ShieldAlert },
    'Elevated Review': { text: 'text-amber-700', icon: AlertTriangle },
    'Standard Review': { text: 'text-slate-700', icon: Info },
  };
  const { text, icon: Icon } = styles[priority];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${text}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{priority}</span>
    </span>
  );
}

export function CaseStatusLabel({ status }: { status: CaseStatus }) {
  const styles: Record<CaseStatus, { text: string; icon: typeof Clock }> = {
    Open: { text: 'text-blue-700', icon: Clock },
    Escalated: { text: 'text-amber-700', icon: AlertTriangle },
    Confirmed: { text: 'text-red-700', icon: ShieldAlert },
    Dismissed: { text: 'text-emerald-700', icon: CheckCircle2 },
    'More Info Requested': { text: 'text-slate-700', icon: Info },
  };
  const { text, icon: Icon } = styles[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${text}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function CandidateStatusLabel({ status }: { status: TypologyStatus }) {
  const colorMap: Record<TypologyStatus, string> = {
    Draft: 'text-slate-700',
    'In Review': 'text-amber-700',
    'Shadow Mode': 'text-blue-700',
    'Approved (Demo Only)': 'text-emerald-700',
    Rejected: 'text-red-700',
    'Rolled Back': 'text-slate-600',
  };
  return (
    <span className={`text-xs font-semibold whitespace-nowrap ${colorMap[status]}`}>
      {status}
    </span>
  );
}
