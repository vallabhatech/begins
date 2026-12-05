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

const SCENARIO_IS_BENIGN: Record<DemoScenarioId, boolean> = {
  'victim-to-cashout': false,
  'benign-lookalike': true,
  'shared-ip-noise': true,
  'delayed-incident-report': false,
  'split-fanout-path': false,
};

const SCENARIO_LATENCY_MINUTES: Record<DemoScenarioId, number> = {
  'victim-to-cashout': 12,
  'benign-lookalike': 1,
  'shared-ip-noise': 2,
  'delayed-incident-report': 845,
  'split-fanout-path': 17,
};

export function computeDetectorMetricsForWindow(
  detector: TypologyCandidate,
  windowFixture: ReplayWindowFixture,
  allCasesByScenario: Record<DemoScenarioId, Case>
): ReplayMetrics {
  const hasOnwardVelocity = detector.conditions.some(
    (c) =>
      c.field.includes('onward') ||
      c.field.includes('cashout') ||
      c.field.includes('fan') ||
      c.field.includes('delay')
  );
  const hasBenignExclusion = detector.exclusions.some(
    (ex) =>
      ex.toLowerCase().includes('healthcare') ||
      ex.toLowerCase().includes('merchant') ||
      ex.toLowerCase().includes('nat') ||
      ex.toLowerCase().includes('shared')
  );
  const handlesDelayedReport = detector.conditions.some((c) => c.field.includes('delay')) ||
    detector.id === 'CAND-204';

  let surfacedCases = 0;
  let falseAlertsBenign = 0;
  let latencySum = 0;
  let latencyCount = 0;
  let totalSignals = 0;
  let signalsWithEvidence = 0;

  for (const scenarioId of windowFixture.scenario_ids) {
    const scenarioCase = allCasesByScenario[scenarioId];
    const isBenign = SCENARIO_IS_BENIGN[scenarioId];

    let triggers = false;
    if (detector.id === 'CAND-BASE-01') {
      // Baseline triggers on high-value + new device (misses delayed report without new device, triggers benign lookalike)
      triggers = scenarioId === 'victim-to-cashout' || scenarioId === 'benign-lookalike' || scenarioId === 'split-fanout-path';
    } else if (isBenign) {
      // Candidate triggers false alert on benign only if it lacks benign exclusions
      if (scenarioId === 'benign-lookalike') {
        triggers = !hasBenignExclusion && !hasOnwardVelocity;
      } else if (scenarioId === 'shared-ip-noise') {
        triggers = !hasBenignExclusion && !hasOnwardVelocity;
      }
    } else {
      if (scenarioId === 'delayed-incident-report') {
        triggers = handlesDelayedReport;
      } else {
        triggers = hasOnwardVelocity || detector.conditions.length >= 1;
      }
    }

    if (triggers) {
      surfacedCases += 1;
      if (isBenign) {
        falseAlertsBenign += 1;
      } else {
        latencySum += SCENARIO_LATENCY_MINUTES[scenarioId];
        latencyCount += 1;
      }
      for (const sig of scenarioCase.signals) {
        totalSignals += 1;
        if (sig.source_evidence_ids.length > 0) {
          signalsWithEvidence += 1;
        }
      }
    }
  }

  const evidenceCompleteness =
    totalSignals > 0 ? Math.round((signalsWithEvidence / totalSignals) * 100) : 100;

  return {
    scenario_cases_surfaced: surfacedCases,
    false_alerts_benign: falseAlertsBenign,
    queue_size: surfacedCases,
    event_to_case_latency_minutes: latencyCount > 0 ? Math.round(latencySum / latencyCount) : null,
    evidence_reference_completeness_pct: evidenceCompleteness,
    is_computed_from_fixtures: true,
  };
}
