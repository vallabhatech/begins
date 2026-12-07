import test from 'node:test';
import assert from 'node:assert/strict';
import {TRANSACTIONS, CASHOUT_EVENTS, INCIDENT_REPORTS, buildCaseForScenario} from '../data/mockScenarios.ts';
import {incoming, replayAt, priorityFromVisible} from './eventReplay.ts';
import type {DemoScenarioId} from '../types/scrn';

function records(id: DemoScenarioId) {
  const c = buildCaseForScenario(id);
  return incoming(TRANSACTIONS.filter(t=>c.transaction_ids.includes(t.id)),
    CASHOUT_EVENTS.filter(t=>c.cashout_ids.includes(t.id)), INCIDENT_REPORTS.filter(t=>c.incident_report_ids.includes(t.id)));
}
const main = records('victim-to-cashout');

test('all five replay outcomes follow the incoming evidence', () => {
  const expected = [
    ['victim-to-cashout','TXN-SIM-1042-B','Urgent Review',465],
    ['delayed-incident-report','TXN-SIM-4018-B','Elevated Review',3780],
    ['split-fanout-path','TXN-SIM-5021-C','Urgent Review',930],
    ['benign-lookalike',undefined,'Standard Review',undefined],
    ['shared-ip-noise',undefined,'Standard Review',undefined],
  ] as const;
  for (const [id,first,priority,lead] of expected) {
    const input = records(id);
    const end = replayAt(input,input.length);
    assert.equal(end.first?.record.id,first,id);
    assert.equal(end.current.priority,priority,id);
    assert.equal(end.comparison?.[0]?.leadSeconds,lead,id);
    if (!first) assert.deepEqual(end.comparison,[]);
  }
});

test('first crossing uses only the incoming credit and the first observed onward transfer', () => {
  assert.equal(replayAt(main,2).first,undefined);
  const frame = replayAt(main,3);
  assert.deepEqual(frame.current.ids,['TXN-SIM-1042-A','TXN-SIM-1042-B']);
  assert.equal(frame.first?.record.observed_at,'2026-12-05T04:23:15Z');
  assert.match(frame.current.reason,/73\.5%/);
  assert.equal(frame.comparison,null);
});

test('a late withdrawal remains hidden even when other records have arrived since it occurred', () => {
  const report = main.find(r=>r.kind==='report')!;
  const intervening = {...report,id:'OTHER',event_time:'2026-12-05T04:32:00Z',observed_at:'2026-12-05T04:33:00Z'};
  const frame = replayAt([...main,intervening],5);
  assert.equal(frame.visible.at(-1)?.id,'OTHER');
  assert.ok(frame.visible.every(r=>r.kind!=='withdrawal'));
  assert.equal(frame.current.priority,'Elevated Review');
  assert.equal(frame.comparison,null);
  assert.deepEqual(frame.first,replayAt(main,3).first);
});

test('every prefix is reproducible after rewind and permutation, and its IDs are visible', () => {
  const shuffled = [...main].reverse();
  for (let n=main.length;n>=0;n--) {
    const frame = replayAt(main,n);
    assert.deepEqual(frame,replayAt(shuffled,n));
    assert.deepEqual(frame.current,priorityFromVisible(frame.visible));
    assert.ok(frame.current.ids.every(id=>frame.visible.some(r=>r.id===id)));
    if (n<main.length) assert.equal(frame.comparison,null);
  }
  assert.deepEqual(replayAt(main,0).visible,[]);
  const tie = [main[1],main[0]].map(r=>({...r,observed_at:main[0].observed_at}));
  assert.deepEqual(replayAt(tie,2).visible.map(r=>r.id),tie.map(r=>r.id).sort());
});

test('a late alert yields a negative lead and a withdrawal alone cannot open review', () => {
  const delayed = main.map(r=>r.id.endsWith('1042-B')?{...r,observed_at:'2026-12-05T04:40:00Z'}:r);
  assert.equal(replayAt(delayed,delayed.length).comparison?.[0].leadSeconds,-540);
  const onlyWithdrawal = main.filter(r=>r.kind==='withdrawal');
  assert.equal(replayAt(onlyWithdrawal,1).comparison?.[0].leadSeconds,null);
});
