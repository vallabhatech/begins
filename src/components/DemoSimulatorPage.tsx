import { useState } from 'react';
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw } from 'lucide-react';
import { DEMO_SCENARIOS, EVALUATION_GROUND_TRUTH } from '../data/mockScenarios';
import type { DemoScenarioId, SimulatedEventLogItem } from '../types/scrn';
import { formatUtcToLocal } from '../utils/scrnLogic';

interface DemoSimulatorPageProps {
  activeScenarios: DemoScenarioId[];
  eventLog: SimulatedEventLogItem[];
  onRunScenario: (scenarioId: DemoScenarioId) => Promise<string>;
  onResetDemo: () => Promise<void>;
  onOpenCase: (caseId: string) => void;
}

export function DemoSimulatorPage({
  activeScenarios,
  eventLog,
  onRunScenario,
  onResetDemo,
  onOpenCase,
}: DemoSimulatorPageProps) {
  const [selectedScenario, setSelectedScenario] = useState<DemoScenarioId>('victim-to-cashout');
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [visibleSteps, setVisibleSteps] = useState<number | null>(null);
  const [lastCaseId, setLastCaseId] = useState<string | null>(null);
  const [showGroundTruth, setShowGroundTruth] = useState(false);

  const scenarioEvents = eventLog
    .filter((ev) => ev.scenario_id === selectedScenario)
    .sort((a, b) => a.event_time.localeCompare(b.event_time));

  const displayedEvents =
    visibleSteps === null ? scenarioEvents : scenarioEvents.slice(0, visibleSteps);

  const handleRun = async () => {
    setRunning(true);
    setPaused(false);
    const total = Math.max(scenarioEvents.length, 3);
    setVisibleSteps(1);
    const caseId = await onRunScenario(selectedScenario);
    setLastCaseId(caseId);

    for (let step = 2; step <= total; step++) {
      await new Promise((r) => setTimeout(r, 120));
      setVisibleSteps(step);
    }
    setVisibleSteps(null);
    setRunning(false);
  };

  const handleTogglePauseReplay = () => {
    if (paused) {
      setPaused(false);
      setVisibleSteps(null);
    } else {
      setPaused(true);
      setVisibleSteps(Math.max(1, Math.ceil(scenarioEvents.length / 2)));
    }
  };

  const scenarioDef = DEMO_SCENARIOS.find((s) => s.id === selectedScenario) ?? DEMO_SCENARIOS[0];
  const gt = EVALUATION_GROUND_TRUTH[selectedScenario];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-mono text-slate-500">
            DETERMINISTIC SEEDED FIXTURES · SIMULATED STREAM
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Demo Simulator</h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Execute deterministic seeded scenarios to generate simulated banking events and inspect how SCRN assembles evidence-backed cases.
          </p>
        </div>

        <button
          type="button"
          onClick={onResetDemo}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset Demo to Seeded Baseline</span>
        </button>
      </div>

      {/* Scenario Selector Cards */}
      <section aria-label="Select synthetic scenario" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {DEMO_SCENARIOS.map((sc) => {
          const isSelected = selectedScenario === sc.id;
          const isActive = activeScenarios.includes(sc.id);
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => {
                setSelectedScenario(sc.id);
                setVisibleSteps(null);
                setPaused(false);
              }}
              aria-pressed={isSelected}
              className={`text-left p-4 rounded-lg border transition-colors space-y-1.5 ${
                isSelected
                  ? 'bg-blue-50/70 border-blue-600'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-mono">
                <span className="text-slate-500">{sc.seed_code}</span>
                <span className={isActive ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                  {isActive ? 'Loaded in Store' : 'Ready to Run'}
                </span>
              </div>
              <div className="text-sm font-semibold text-slate-900">{sc.title}</div>
              <p className="text-xs text-slate-600 leading-relaxed">{sc.description}</p>
            </button>
          );
        })}
      </section>

      {/* Run Controls & Generated Event Log */}
      <section aria-label="Scenario execution and event stream" className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{scenarioDef.title}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Seeded deterministic execution ({scenarioDef.seed_code}) · Same scenario always yields identical entities and timestamps.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRun}
              disabled={running}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{running ? 'Running Scenario…' : 'Run Selected Scenario'}</span>
            </button>

            <button
              type="button"
              onClick={handleTogglePauseReplay}
              disabled={scenarioEvents.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40"
            >
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{paused ? 'Resume Full Stream' : 'Pause Mid-Stream'}</span>
            </button>

            {(lastCaseId || scenarioEvents[0]?.linked_case_id) && (
              <button
                type="button"
                onClick={() => onOpenCase(lastCaseId ?? scenarioEvents[0].linked_case_id)}
                className="px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100"
              >
                Open Assembled Case
              </button>
            )}
          </div>
        </div>

        {/* Event table */}
        {displayedEvents.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            This scenario has not been executed yet. Click <strong>Run Selected Scenario</strong> to generate its synthetic event stream.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-2.5 px-4">Event Kind</th>
                  <th className="py-2.5 px-4">Simulated Event Summary</th>
                  <th className="py-2.5 px-4">event_time (Local)</th>
                  <th className="py-2.5 px-4">observed_at (Local)</th>
                  <th className="py-2.5 px-4">Processing Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {displayedEvents.map((ev) => {
                  const evtFmt = formatUtcToLocal(ev.event_time);
                  const obsFmt = formatUtcToLocal(ev.observed_at);
                  return (
                    <tr key={ev.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-semibold text-slate-800 whitespace-nowrap">
                        {ev.event_kind}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">
                        <div>{ev.summary}</div>
                        {ev.is_cross_institution && (
                          <span className="font-mono text-amber-700">
                            SIMULATED CROSS-INSTITUTION DATA
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {evtFmt.localLabel}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {obsFmt.localLabel}
                      </td>
                      <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                        <span className={ev.processed ? 'text-emerald-700 font-semibold' : 'text-amber-700'}>
                          {ev.processed ? `Processed → ${ev.linked_case_id}` : 'Pending'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Strictly Separated Evaluation-Only Ground Truth Panel */}
      <section
        aria-label="Evaluation-only ground truth reference"
        className="bg-slate-100 border border-slate-300 rounded-lg p-5 space-y-3"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-mono font-semibold text-slate-700">
              EVALUATION-ONLY FIXTURE REFERENCE (HIDDEN FROM INVESTIGATOR WORKFLOW)
            </span>
            <p className="text-xs text-slate-600 mt-0.5">
              Separate ground-truth labels used exclusively for benchmark evaluation, never shown inside Case Queue or Case Detail.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowGroundTruth((v) => !v)}
            aria-expanded={showGroundTruth}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 shrink-0"
          >
            <span>{showGroundTruth ? 'Hide Ground Truth' : 'Reveal Evaluation Ground Truth'}</span>
            {showGroundTruth ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {showGroundTruth && (
          <div className="bg-white border border-slate-200 rounded-md p-4 text-xs space-y-1.5">
            <div>
              <span className="font-semibold text-slate-800">Evaluation Label: </span>
              <span className="font-mono text-slate-900">{gt.evaluation_label}</span>
            </div>
            <div>
              <span className="font-semibold text-slate-800">Expected Investigator Outcome: </span>
              <span className="text-slate-700">{gt.expected_review_outcome}</span>
            </div>
            <div>
              <span className="font-semibold text-slate-800">Fixture Notes: </span>
              <span className="text-slate-600">{gt.notes}</span>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
