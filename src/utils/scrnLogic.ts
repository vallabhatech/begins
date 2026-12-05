import { caseFeatures, EVALUATION_GROUND_TRUTH } from '../data/mockScenarios.ts';
import type {
  Case,
  CaseStatus,
  CashOutEvent,
  DemoScenarioId,
  DispositionAction,
  IncidentReport,
  ListCasesRequest,
  ReplayMetrics,
  ReplayWindowFixture,
  ReviewPriority,
  Transaction,
  TypologyCandidate,
} from '../types/scrn';

export function formatInrMinor(amountMinor: number, includeDemoSuffix = false): string {
  const rupees = amountMinor / 100;
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rupees);
  return includeDemoSuffix ? `${formatted} (Demo)` : formatted;
}

export function formatUtcToLocal(
  utcIso: string,
  timeZone?: string
): { localLabel: string; utcLabel: string; tzLabel: string } {
  const date = new Date(utcIso);
  if (Number.isNaN(date.getTime())) {
    return { localLabel: utcIso, utcLabel: utcIso, tzLabel: 'UTC' };
  }

  const resolvedTz = timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const localLabel = new Intl.DateTimeFormat('en-IN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: resolvedTz,
  }).format(date);

  const tzParts = new Intl.DateTimeFormat('en-US', {
    timeZone: resolvedTz,
    timeZoneName: 'short',
  }).formatToParts(date);
  const tzLabel = tzParts.find((p) => p.type === 'timeZoneName')?.value ?? resolvedTz;

  const utcLabel = date.toISOString().replace('T', ' ').replace('.000Z', ' UTC');

  return { localLabel, utcLabel, tzLabel };
}

export function buildCaseSummaryTemplate(
  caseItem: Case,
  customerLabel: string,
  primaryAccountLabel: string,
  transactions: Transaction[],
  cashOuts: CashOutEvent[],
  reports: IncidentReport[]
): string {
  const txCount = transactions.length;
  const crossInstCount = transactions.filter((t) => t.is_cross_institution).length;
  const amountText = formatInrMinor(caseItem.total_flagged_amount_minor);
  const cashOutPart =
    cashOuts.length > 0
      ? `A downstream ${cashOuts[0].channel.toLowerCase()} (${cashOuts[0].status.toLowerCase()}) of ${formatInrMinor(cashOuts[0].amount_minor)} was logged.`
      : 'No downstream cash-out event has been observed.';
  const reportPart =
    reports.length > 0
      ? `An incident report arrived ${reports[0].delay_minutes} minutes after the initial event.`
      : 'No customer incident report is attached at this time.';

  return `Deterministic summary (simulated data): ${customerLabel} (${primaryAccountLabel}) initiated ${amountText} across ${txCount} linked synthetic transaction(s) (${crossInstCount} cross-institution). ${cashOutPart} ${reportPart} Review priority (${caseItem.review_priority}) reflects connected behavioral signals and does not constitute proof of fraud.`;
}

export interface OverviewMetrics {
  openDemoCases: number;
  urgentReviewCases: number;
  candidatesInReview: number;
  simulatedEventsProcessed: number;
}

export function computeOverviewMetrics(
  cases: Case[],
  candidates: TypologyCandidate[],
  processedEventsCount: number
): OverviewMetrics {
  const openDemoCases = cases.filter(
    (c) => c.status === 'Open' || c.status === 'More Info Requested' || c.status === 'Escalated'
  ).length;
  const urgentReviewCases = cases.filter(
    (c) => c.review_priority === 'Urgent Review' && c.status !== 'Dismissed'
  ).length;
  const candidatesInReview = candidates.filter(
    (cand) => cand.status === 'In Review' || cand.status === 'Shadow Mode'
  ).length;

  return {
    openDemoCases,
    urgentReviewCases,
    candidatesInReview,
    simulatedEventsProcessed: processedEventsCount,
  };
}

const PRIORITY_RANK: Record<ReviewPriority, number> = {
  'Urgent Review': 3,
  'Elevated Review': 2,
  'Standard Review': 1,
};

export function filterAndSortCases(
  cases: Case[],
  req: ListCasesRequest,
  entitySearchMap: Record<string, string>
): Case[] {
  const query = (req.query ?? '').trim().toLowerCase();

  const filtered = cases.filter((c) => {
    if (req.priority && req.priority !== 'All' && c.review_priority !== req.priority) {
      return false;
    }
    if (req.status && req.status !== 'All' && c.status !== req.status) {
      return false;
    }
    if (
      req.institution_id &&
      req.institution_id !== 'All' &&
      !c.involved_institution_ids.includes(req.institution_id)
    ) {
      return false;
    }
    if (
      req.event_type &&
      req.event_type !== 'All' &&
      !c.event_types.includes(req.event_type as Case['event_types'][number])
    ) {
      return false;
    }
    if (query.length > 0) {
      const searchable = [
        c.id,
        c.title,
        c.customer_id,
        c.primary_account_id,
        entitySearchMap[c.id] ?? '',
        ...c.top_evidence_reasons,
      ]
        .join(' ')
        .toLowerCase();
      if (!searchable.includes(query)) {
        return false;
      }
    }
    return true;
  });

  const sortBy = req.sort_by ?? 'priority';
  return [...filtered].sort((a, b) => {
    if (sortBy === 'priority') {
      const rankDiff = PRIORITY_RANK[b.review_priority] - PRIORITY_RANK[a.review_priority];
      if (rankDiff !== 0) return rankDiff;
    }
    return b.last_activity_at.localeCompare(a.last_activity_at);
  });
}

export function mapDispositionToCaseStatus(action: DispositionAction): CaseStatus {
  switch (action) {
    case 'Confirm':
      return 'Confirmed';
    case 'Escalate':
      return 'Escalated';
    case 'Dismiss':
      return 'Dismissed';
    case 'Need more information':
      return 'More Info Requested';
  }
}

export function validateDispositionInput(
  action: DispositionAction | null,
  rationale: string
): { valid: boolean; error?: string } {
  if (!action) {
    return { valid: false, error: 'Select a disposition action before saving.' };
  }
  const trimmed = rationale.trim();
  if (trimmed.length < 8) {
    return {
      valid: false,
      error: 'A clear investigative rationale (at least 8 characters) is required before saving a disposition.',
    };
  }
  return { valid: true };
}

export function validateCandidateSubmission(
  candidate: Pick<TypologyCandidate, 'title' | 'conditions' | 'time_window' | 'evidence_requirements'>,
  reviewer: string,
  rationale: string
): { valid: boolean; error?: string } {
  if (candidate.title.trim().length < 5) {
    return { valid: false, error: 'Candidate title must be at least 5 characters.' };
  }
  if (candidate.conditions.length === 0) {
    return { valid: false, error: 'At least one structured condition is required.' };
  }
  if (candidate.time_window.trim().length === 0) {
    return { valid: false, error: 'A bounded time window is required.' };
  }
  if (candidate.evidence_requirements.length === 0) {
    return { valid: false, error: 'Specify at least one required evidence item.' };
  }
  if (reviewer.trim().length < 3) {
    return { valid: false, error: 'A designated human reviewer is required before submitting for review.' };
  }
  if (rationale.trim().length < 10) {
    return {
      valid: false,
      error: 'Provide a clear rationale (at least 10 characters) explaining why this pattern is proposed.',
    };
  }
  return { valid: true };
}

export function computeDetectorMetricsForWindow(
  detector: TypologyCandidate, windowFixture: ReplayWindowFixture, cases: Record<DemoScenarioId, Case>
): ReplayMetrics {
  const matches: string[] = [];
  const latency: number[] = [];
  let benign = 0, supported = 0, signals = 0;
  for (const id of windowFixture.scenario_ids) {
    const c = cases[id];
    const {values, first} = caseFeatures(c);
    const matched = detector.conditions.length > 0 && detector.conditions.every(rule => {
      const actual = values[rule.field];
      const threshold = rule.value.match(/-?\d+(?:\.\d+)?/);
      if (actual == null || !threshold) return false;
      const n = Number(threshold[0]);
      if (rule.operator === 'Present within' || (rule.field === 'downstream_cashout_or_device_link' && rule.value.startsWith('Present'))) return actual >= 0 && actual <= n;
      if (rule.operator === '>=') return actual >= n;
      if (rule.operator === '<=') return actual <= n;
      return rule.operator === '==' && actual === n;
    });
    if (!matched) continue;
    matches.push(c.id);
    if (EVALUATION_GROUND_TRUTH[id].evaluation_label !== 'Simulated Scam-to-Cashout Chain') benign++;
    else latency.push((Date.parse(c.created_at) - Date.parse(first.event_time)) / 60000);
    for (const signal of c.signals) {
      signals++;
      if (signal.source_evidence_ids.length && signal.source_evidence_ids.every(ref => c.evidence_records.some(e => e.id === ref))) supported++;
    }
  }
  return {matched_case_ids: matches, scenario_cases_surfaced: matches.length, queue_size: matches.length,
    false_alerts_benign: benign, event_to_case_latency_minutes: latency.length ? Math.round(latency.reduce((a,b) => a+b,0)/latency.length) : null,
    evidence_reference_completeness_pct: signals ? Math.round(100*supported/signals) : 0, is_computed_from_fixtures: true};
}
