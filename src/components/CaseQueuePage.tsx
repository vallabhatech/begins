import { useEffect, useState } from 'react';
import { AlertCircle, RefreshCw, Search } from 'lucide-react';
import { INSTITUTIONS } from '../data/mockScenarios';
import { scrnApi } from '../services/scrnApi';
import type { Case, CaseStatus, ReviewPriority } from '../types/scrn';
import { formatInrMinor, formatUtcToLocal } from '../utils/scrnLogic';
import { CaseStatusLabel, PriorityLabel } from './StatusText';

interface CaseQueuePageProps {
  refreshToken: number;
  onSelectCase: (caseId: string) => void;
}

export function CaseQueuePage({ refreshToken, onSelectCase }: CaseQueuePageProps) {
  const [cases, setCases] = useState<Case[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [simulateErrorNext, setSimulateErrorNext] = useState(false);

  const [query, setQuery] = useState('');
  const [priority, setPriority] = useState<ReviewPriority | 'All'>('All');
  const [status, setStatus] = useState<CaseStatus | 'All'>('All');
  const [institutionId, setInstitutionId] = useState<string>('All');
  const [eventType, setEventType] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'priority' | 'recent_activity'>('priority');

  const fetchCases = async (forceError = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await scrnApi.listCases(
        {
          query,
          priority,
          status,
          institution_id: institutionId,
          event_type: eventType,
          sort_by: sortBy,
        },
        { simulateError: forceError }
      );
      setCases(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load case queue.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCases(simulateErrorNext);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, priority, status, institutionId, eventType, sortBy, refreshToken]);

  const clearFilters = () => {
    setQuery('');
    setPriority('All');
    setStatus('All');
    setInstitutionId('All');
    setEventType('All');
    setSortBy('priority');
    setSimulateErrorNext(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-mono text-slate-500">SIMULATED DATA · INVESTIGATOR TRIAGE</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Case Queue</h1>
          <p className="mt-1 text-sm text-slate-600">
            Review priority indicates triage urgency based on connected evidence, not probability or proof of fraud.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSimulateErrorNext(false);
              fetchCases(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh Queue</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSimulateErrorNext(true);
              fetchCases(true);
            }}
            className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 rounded-md hover:bg-slate-200"
          >
            Test Error State
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <section aria-label="Queue search and filters" className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <label htmlFor="queue-search" className="block text-xs font-medium text-slate-700 mb-1">
              Search Case ID or Masked Entity ID
            </label>
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
              <input
                id="queue-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. SCRN-CASE-1042 or 1842"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-900 placeholder:text-slate-400"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-priority" className="block text-xs font-medium text-slate-700 mb-1">
              Review Priority
            </label>
            <select
              id="filter-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as ReviewPriority | 'All')}
              className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-900"
            >
              <option value="All">All priorities</option>
              <option value="Urgent Review">Urgent Review</option>
              <option value="Elevated Review">Elevated Review</option>
              <option value="Standard Review">Standard Review</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-status" className="block text-xs font-medium text-slate-700 mb-1">
              Status
            </label>
            <select
              id="filter-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as CaseStatus | 'All')}
              className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-900"
            >
              <option value="All">All statuses</option>
              <option value="Open">Open</option>
              <option value="Escalated">Escalated</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Dismissed">Dismissed</option>
              <option value="More Info Requested">More Info Requested</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-institution" className="block text-xs font-medium text-slate-700 mb-1">
              Institution (Sim)
            </label>
            <select
              id="filter-institution"
              value={institutionId}
              onChange={(e) => setInstitutionId(e.target.value)}
              className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-900"
            >
              <option value="All">All institutions</option>
              {INSTITUTIONS.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.short_code}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-event-type" className="block text-xs font-medium text-slate-700 mb-1">
              Event Type
            </label>
            <select
              id="filter-event-type"
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-900"
            >
              <option value="All">All events</option>
              <option value="Transfer">Transfer</option>
              <option value="Device/IP">Device/IP</option>
              <option value="Onward Transfer">Onward Transfer</option>
              <option value="Cash-Out">Cash-Out</option>
              <option value="Incident Report">Incident Report</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
          <div className="text-slate-600 font-mono tabular-nums">
            Showing {cases.length} simulated case(s)
          </div>
          <div className="flex items-center gap-3">
            <label htmlFor="sort-cases" className="text-slate-600 font-medium">
              Sort by:
            </label>
            <select
              id="sort-cases"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'priority' | 'recent_activity')}
              className="px-2.5 py-1 text-xs border border-slate-300 rounded-md bg-white text-slate-900"
            >
              <option value="priority">Review Priority (Urgent first)</option>
              <option value="recent_activity">Most Recent Activity</option>
            </select>
          </div>
        </div>
      </section>

      {/* States: Loading / Error / Empty / Populated */}
      {loading && (
        <div role="status" aria-label="Loading case queue" className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
          <div className="h-4 w-48 bg-slate-200 rounded animate-pulse" />
          <div className="h-12 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-12 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-12 w-full bg-slate-100 rounded animate-pulse" />
        </div>
      )}

      {!loading && error && (
        <div role="alert" className="bg-white border border-red-200 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Unable to load case queue</h2>
              <p className="text-xs text-slate-600 mt-1">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setSimulateErrorNext(false);
              fetchCases(false);
            }}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 whitespace-nowrap"
          >
            Retry Query
          </button>
        </div>
      )}

      {!loading && !error && cases.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3">
          <h2 className="text-base font-semibold text-slate-900">No simulated cases match your filters</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Try clearing your search or filter criteria, or run a scenario in the Demo Simulator.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800"
          >
            Clear All Filters
          </button>
        </div>
      )}

      {!loading && !error && cases.length > 0 && (
        <div className="space-y-3" data-testid="case-queue-list">
          {cases.map((c) => {
            const lastAct = formatUtcToLocal(c.last_activity_at);
            return (
              <div
                key={c.id}
                className="bg-white border border-slate-200 rounded-lg p-5 hover:border-blue-300 transition-colors"
              >
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="font-mono font-semibold text-slate-500">SIMULATED CASE</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <PriorityLabel priority={c.review_priority} />
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <CaseStatusLabel status={c.status} />
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {c.linked_entity_count} linked entities
                      </span>
                    </div>

                    <h2 className="text-base font-semibold text-slate-900 leading-snug">
                      <button
                        type="button"
                        onClick={() => onSelectCase(c.id)}
                        className="text-left hover:text-blue-700 transition-colors"
                      >
                        <span className="font-mono text-blue-700 mr-2">{c.id}</span>
                        <span>{c.title}</span>
                      </button>
                    </h2>

                    <div className="text-xs text-slate-600 space-y-1">
                      <div className="font-medium text-slate-700">Top Evidence Reasons:</div>
                      <ul className="list-disc list-inside space-y-0.5 text-slate-600">
                        {c.top_evidence_reasons.map((reason, idx) => (
                          <li key={idx}>{reason}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-3 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
                    <div className="lg:text-right">
                      <div className="text-sm font-bold font-mono tabular-nums text-slate-900">
                        {formatInrMinor(c.total_flagged_amount_minor, true)}
                      </div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                        Last activity: {lastAct.localLabel} ({lastAct.tzLabel})
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectCase(c.id)}
                      className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap"
                    >
                      Open Investigation
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
