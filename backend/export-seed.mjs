import * as f from '../src/data/mockScenarios.ts';
import {writeFileSync} from 'node:fs';
const cases = f.DEMO_SCENARIOS.map(s => f.buildCaseForScenario(s.id));
const logs = f.DEMO_SCENARIOS.flatMap(s => f.buildEventLogForScenario(s.id));
writeFileSync(new URL('./seed.json', import.meta.url), JSON.stringify({
  initial: f.createInitialSeedState(), cases, logs, accounts: f.ACCOUNTS, devices: f.DEVICES,
  customers: f.CUSTOMERS, counterparties: f.COUNTERPARTIES, ips: f.IP_ADDRESSES,
  transactions: f.TRANSACTIONS, reports: f.INCIDENT_REPORTS, cashouts: f.CASHOUT_EVENTS,
  windows: f.REPLAY_WINDOWS, truth: f.EVALUATION_GROUND_TRUTH
}));
