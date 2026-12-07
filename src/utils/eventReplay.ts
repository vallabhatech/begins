import type { CashOutEvent, IncidentReport, ReviewPriority, Transaction } from '../types/scrn';

type Transfer = Pick<Transaction, 'id' | 'from_account_id' | 'to_account_id' | 'amount_minor' | 'event_time' | 'observed_at'> & {kind: 'transfer'};
type Withdrawal = Pick<CashOutEvent, 'id' | 'account_id' | 'amount_minor' | 'status' | 'event_time' | 'observed_at'> & {kind: 'withdrawal'};
type Report = Pick<IncidentReport, 'id' | 'account_id' | 'event_time' | 'observed_at'> & {kind: 'report'};
export type RecordReceived = Transfer | Withdrawal | Report;

export const reviewThreshold = {minutes: 30, percent: 65, branches: 2} as const;

export function incoming(transactions: Transaction[], withdrawals: CashOutEvent[], reports: IncidentReport[]): RecordReceived[] {
  // Strip fixture prose, labels, and case/scenario metadata at the input boundary.
  return [
    ...transactions.map(({id, from_account_id, to_account_id, amount_minor, event_time, observed_at}) =>
      ({kind: 'transfer' as const, id, from_account_id, to_account_id, amount_minor, event_time, observed_at})),
    ...withdrawals.map(({id, account_id, status, amount_minor, event_time, observed_at}) =>
      ({kind: 'withdrawal' as const, id, account_id, status, amount_minor, event_time, observed_at})),
    ...reports.map(({id, account_id, event_time, observed_at}) =>
      ({kind: 'report' as const, id, account_id, event_time, observed_at})),
  ];
}

const time = Date.parse;
const money = (minor: number) => new Intl.NumberFormat('en-IN', {style:'currency', currency:'INR', maximumFractionDigits:2}).format(minor/100);
const byId = (a: RecordReceived, b: RecordReceived) => a.id < b.id ? -1 : Number(a.id > b.id);
const byEvent = (a: RecordReceived, b: RecordReceived) => time(a.event_time)-time(b.event_time) || byId(a,b);

interface Decision { priority: ReviewPriority; ids: string[]; reason: string }

export function priorityFromVisible(records: readonly RecordReceived[]): Decision {
  const transfers = records.filter((r): r is Transfer => r.kind === 'transfer').sort(byEvent);
  let decision: Decision = {priority:'Standard Review', ids:[], reason:'No observed trail has crossed a review threshold.'};
  for (const credit of transfers) {
    const onward = transfers.filter(t => t.from_account_id === credit.to_account_id && t.id !== credit.id &&
      time(t.event_time) >= time(credit.event_time));
    const rapid = onward.filter(t => time(t.event_time)-time(credit.event_time) <= reviewThreshold.minutes*60000);
    const sum = rapid.reduce((total,t) => total+t.amount_minor,0);
    if (decision.priority === 'Standard Review' && credit.amount_minor > 0 && sum*100 >= credit.amount_minor*reviewThreshold.percent) {
      decision = {priority:'Elevated Review', ids:[credit.id,...rapid.map(t=>t.id)],
        reason:credit.to_account_id+' received '+money(credit.amount_minor)+' from '+credit.from_account_id+' at '+credit.event_time+
          '. Within 30 minutes its outgoing transfers totaled '+money(sum)+' ('+(100*sum/credit.amount_minor).toFixed(1)+'% of the credit, threshold 65%).'};
    }
    if (new Set(onward.map(t=>t.to_account_id)).size < reviewThreshold.branches) continue;
    // Follow only time-respecting paths formed by already visible transfers.
    const paths = new Map<string,string[]>();
    paths.set(credit.to_account_id,[credit.id]);
    for (const withdrawal of records.filter((r):r is Withdrawal => r.kind === 'withdrawal').sort(byEvent)) {
      for (const t of transfers) {
        if (time(t.event_time)<time(credit.event_time) || time(t.event_time)>time(withdrawal.event_time)) continue;
        const path = paths.get(t.from_account_id);
        if (path && !paths.has(t.to_account_id)) paths.set(t.to_account_id,[...path,t.id]);
      }
      const path = paths.get(withdrawal.account_id);
      if (path) return {priority:'Urgent Review', ids:[...new Set([...path,...onward.map(t=>t.id),withdrawal.id])],
        reason:credit.to_account_id+' forwarded funds to multiple accounts. A linked withdrawal of '+money(withdrawal.amount_minor)+' at '+withdrawal.account_id+' was observed at '+withdrawal.observed_at+' ('+withdrawal.status+').'};
    }
  }
  return decision;
}

export function replayAt(records: readonly RecordReceived[], step: number) {
  // Equal observation instants are revealed by ascending, case-sensitive record ID.
  const sorted = [...records].sort((a,b)=>time(a.observed_at)-time(b.observed_at) || byId(a,b));
  const visible = sorted.slice(0, Math.max(0,step));
  let first: {record: RecordReceived; decision: Decision} | undefined;
  for (let n=1; n<=visible.length; n++) {
    const decision = priorityFromVisible(visible.slice(0,n));
    if (decision.priority !== 'Standard Review') { first = {record:visible[n-1],decision}; break; }
  }
  const finished = visible.length === sorted.length;
  const withdrawals = visible.filter((r):r is Withdrawal=>r.kind==='withdrawal').sort(byEvent);
  const comparison = finished ? withdrawals.map(record=>({record,
    leadSeconds:first ? (time(record.event_time)-time(first.record.observed_at))/1000 : null})) : null;
  return {visible, first, current:priorityFromVisible(visible), comparison};
}
