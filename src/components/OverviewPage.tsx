import { ArrowRight, Play } from 'lucide-react';
import type { AuditEvent, Case, ScreenId, TypologyCandidate } from '../types/scrn';
import { computeOverviewMetrics, formatInrMinor, formatUtcToLocal } from '../utils/scrnLogic';
import { CaseStatusLabel, PriorityLabel } from './StatusText';

interface OverviewPageProps {
  cases: Case[];
  candidates: TypologyCandidate[];
  auditEvents: AuditEvent[];
  processedEventsCount: number;
  isRunningScenario: boolean;
  onRunMainScenario: () => Promise<void>;
  onNavigate: (screen: ScreenId, caseId?: string) => void;
}

export function OverviewPage({
  cases,
  candidates,
  auditEvents,
  processedEventsCount,
  isRunningScenario,
  onRunMainScenario,
  onNavigate,
}: OverviewPageProps) {
  const metrics = computeOverviewMetrics(cases, candidates, processedEventsCount);
  const nowFormatted = formatUtcToLocal(new Date().toISOString());

  const priorityRank = {
    'Urgent Review': 3,
    'Elevated Review': 2,
    'Standard Review': 1,
  } as const;

  const sortedPreview = [...cases]
    .sort((a, b) => {
      const rankDiff = priorityRank[b.review_priority] - priorityRank[a.review_priority];
      if (rankDiff !== 0) return rankDiff;
      return b.last_activity_at.localeCompare(a.last_activity_at);
    })
    .slice(0, 4);

  const recentActivity = auditEvents.slice(0, 5);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-mono text-slate-500">
            SIMULATED OPERATIONS WORKBENCH · DEMO ENVIRONMENT
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Scam-to-Cashout Investigation Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Assembles synthetic sender-to-recipient-to-cashout trails for human investigator review.
          </p>
        </div>
        <div className="text-xs text-slate-600 font-mono tabular-nums sm:text-right">
          <div>Local Display: {nowFormatted.localLabel} ({nowFormatted.tzLabel})</div>
          <div className="text-slate-500">UTC Reference: {nowFormatted.utcLabel}</div>
        </div>
      </div>

      {/* Computed Metrics Row (Zero fabricated savings or prevented loss KPIs) */}
      <section aria-label="Computed demo metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Open Demo Cases</div>
          <div className="mt-2 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {metrics.openDemoCases}
          </div>
          <div className="mt-1 text-xs text-slate-500">Computed from active demo store</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Urgent Review Cases</div>
          <div className="mt-2 text-3xl font-bold text-red-700 font-mono tabular-nums">
            {metrics.urgentReviewCases}
          </div>
          <div className="mt-1 text-xs text-slate-500">Review priority only · Not fraud proof</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Candidates in Review / Shadow</div>
          <div className="mt-2 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {metrics.candidatesInReview}
          </div>
          <div className="mt-1 text-xs text-slate-500">Awaiting human review or replay</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Simulated Events Processed</div>
          <div className="mt-2 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {metrics.simulatedEventsProcessed}
          </div>
          <div className="mt-1 text-xs text-slate-500">Synthetic seeded scenario feed</div>
        </div>
      </section>

      {/* Main Demo Scenario Card + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-label="Primary demonstration scenario"
          className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 font-mono">
            <span>DEMO SCENARIO · SEED-SCRN-01</span>
            <span>SIMULATED DATA</span>
          </div>
          <h2 className="text-lg font-semibold text-slate-900">
            Main Scenario: Victim-to-Recipient-to-Cash-Out Trail
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Walks through Customer ••1842 sending a first-time {formatInrMinor(24500000)} transfer
            from Account ••7301 to recipient ••9044, rapid cross-institution onward splitting across
            ••4118 and ••6209, a simulated ₹1,40,000 ATM withdrawal attempt, and a delayed customer
            incident report.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onRunMainScenario}
              disabled={isRunningScenario}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>{isRunningScenario ? 'Running Scenario…' : 'Run Main Scenario & Open Case'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('simulator')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <span>All 5 Demo Scenarios</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>

        <section
          aria-label="Recent activity"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Recent Activity (Simulated)</h2>
            <button
              type="button"
              onClick={() => onNavigate('audit')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              View audit log
            </button>
          </div>
          <ul className="divide-y divide-slate-100 mt-2">
            {recentActivity.map((ev) => {
              const ts = formatUtcToLocal(ev.timestamp);
              return (
                <li key={ev.id} className="py-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-900 truncate">{ev.action}</span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                      {ts.localLabel}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600 flex items-center gap-2">
                    <span className="font-mono">{ev.target_id}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{ev.actor}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {/* Compact Queue Preview */}
      <section aria-label="Compact queue preview" className="bg-white border border-slate-200 rounded-lg">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Prioritized Investigation Queue Preview
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              SIMULATED DATA · Review priority guides analyst triage, not automated verdicts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('queue')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
          >
            <span>Open full queue</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-2.5 px-6">Case ID</th>
                <th className="py-2.5 px-4">Review Priority</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Primary Reason</th>
                <th className="py-2.5 px-6 text-right">Flagged Amount (Demo)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {sortedPreview.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 px-6 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onNavigate('case-detail', c.id)}
                      className="font-mono text-xs font-semibold text-blue-700 hover:underline"
                    >
                      {c.id}
                    </button>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <PriorityLabel priority={c.review_priority} />
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <CaseStatusLabel status={c.status} />
                  </td>
                  <td className="py-3 px-4 text-slate-700 max-w-md truncate">
                    {c.top_evidence_reasons[0]}
                  </td>
                  <td className="py-3 px-6 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                    {formatInrMinor(c.total_flagged_amount_minor)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Explicit synthetic figures disclaimer */}
      <p className="text-xs text-slate-500">
        Notice: All case counts, INR amounts, cross-institution hops, and timestamps are synthetic
        demonstration fixtures and do not represent live bank performance, fraud loss prevented, or
        recoverable funds.
      </p>
    </div>
  );
}
