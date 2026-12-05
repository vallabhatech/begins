import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCaseSummaryTemplate,
  computeDetectorMetricsForWindow,
  computeOverviewMetrics,
  filterAndSortCases,
  formatInrMinor,
  formatUtcToLocal,
  mapDispositionToCaseStatus,
  validateCandidateSubmission,
  validateDispositionInput,
} from './scrnLogic.ts';
import {
  CASHOUT_EVENTS,
  INCIDENT_REPORTS,
  INITIAL_CANDIDATES,
  REPLAY_WINDOWS,
  TRANSACTIONS,
  buildCaseForScenario,
} from '../data/mockScenarios.ts';
import type { Case, DemoScenarioId } from '../types/scrn';

test('formatInrMinor formats integer paise cleanly in INR', () => {
  assert.equal(formatInrMinor(24500000), '₹2,45,000.00');
  assert.equal(formatInrMinor(84000, true), '₹840.00 (Demo)');
});

test('formatUtcToLocal returns consistent UTC and localized strings', () => {
  const res = formatUtcToLocal('2026-12-05T04:12:00Z', 'UTC');
  assert.ok(res.utcLabel.includes('2026-12-05 04:12:00 UTC'));
  assert.equal(res.tzLabel, 'UTC');
});

test('computeOverviewMetrics calculates live counts from cases and candidates', () => {
  const cases = [
    buildCaseForScenario('victim-to-cashout'),
    buildCaseForScenario('benign-lookalike'),
  ];
  const metrics = computeOverviewMetrics(cases, INITIAL_CANDIDATES, 14);
  assert.equal(metrics.openDemoCases, 2);
  assert.equal(metrics.urgentReviewCases, 1);
  assert.equal(metrics.candidatesInReview, 2); // CAND-204 Shadow Mode + CAND-209 In Review
  assert.equal(metrics.simulatedEventsProcessed, 14);
});

test('filterAndSortCases filters by query, priority, and sorts Urgent first', () => {
  const c1 = buildCaseForScenario('benign-lookalike');
  const c2 = buildCaseForScenario('victim-to-cashout');
  const searchMap = {
    [c1.id]: 'Customer ••3391 Account ••5120',
    [c2.id]: 'Customer ••1842 Account ••7301',
  };

  const sorted = filterAndSortCases([c1, c2], { sort_by: 'priority' }, searchMap);
  assert.equal(sorted[0].id, 'SCRN-CASE-1042');

  const filtered = filterAndSortCases([c1, c2], { query: '1842' }, searchMap);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'SCRN-CASE-1042');
});

test('validateDispositionInput enforces non-empty rationale', () => {
  assert.equal(validateDispositionInput('Escalate', '').valid, false);
  assert.equal(validateDispositionInput('Escalate', 'too short').valid, true);
  assert.equal(mapDispositionToCaseStatus('Need more information'), 'More Info Requested');
});

test('validateCandidateSubmission requires reviewer and rationale', () => {
  const cand = INITIAL_CANDIDATES[1];
  assert.equal(validateCandidateSubmission(cand, '', 'Valid rationale text').valid, false);
  assert.equal(validateCandidateSubmission(cand, 'Lead Reviewer', 'short').valid, false);
  assert.equal(
    validateCandidateSubmission(cand, 'Lead Reviewer', 'Requires multi-hop exclusion check.').valid,
    true
  );
});

test('buildCaseSummaryTemplate uses deterministic template without LLM', () => {
  const c = buildCaseForScenario('victim-to-cashout');
  const txns = TRANSACTIONS.filter((t) => c.transaction_ids.includes(t.id));
  const cos = CASHOUT_EVENTS.filter((co) => c.cashout_ids.includes(co.id));
  const irs = INCIDENT_REPORTS.filter((ir) => c.incident_report_ids.includes(ir.id));
  const summary = buildCaseSummaryTemplate(c, 'Customer ••1842', 'Account ••7301', txns, cos, irs);
  assert.ok(summary.includes('₹2,45,000.00'));
  assert.ok(summary.includes('does not constitute proof of fraud'));
});

test('computeDetectorMetricsForWindow compares baseline vs candidate deterministically', () => {
  const win = REPLAY_WINDOWS[0];
  const map: Record<DemoScenarioId, Case> = {
    'victim-to-cashout': buildCaseForScenario('victim-to-cashout'),
    'benign-lookalike': buildCaseForScenario('benign-lookalike'),
    'shared-ip-noise': buildCaseForScenario('shared-ip-noise'),
    'delayed-incident-report': buildCaseForScenario('delayed-incident-report'),
    'split-fanout-path': buildCaseForScenario('split-fanout-path'),
  };

  const baseline = computeDetectorMetricsForWindow(INITIAL_CANDIDATES[0], win, map);
  const candidate = computeDetectorMetricsForWindow(INITIAL_CANDIDATES[1], win, map);

  assert.equal(baseline.false_alerts_benign, 1);
  assert.equal(candidate.false_alerts_benign, 0);
  assert.ok(candidate.scenario_cases_surfaced >= baseline.scenario_cases_surfaced);
  assert.equal(candidate.evidence_reference_completeness_pct, 100);
});

