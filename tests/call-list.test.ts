import test from 'node:test';
import assert from 'node:assert/strict';
import { pickCalls, type CallAppt } from '../src/lib/mangomint/callList';
import { slotAction } from '../src/lib/mangomint/slotEvents';

const a = (id: number, start: string, o: Partial<CallAppt> = {}): CallAppt => ({ id, startAtLocal: start, workflowStatus: 'Unconfirmed', cancelledAt: null, ...o });

test('picks unconfirmed visits within 21 hours', () => {
  const now = '2026-12-22T13:35';
  const r = pickCalls([a(1, '2026-12-23T09:00'), a(2, '2026-12-23T11:00'), a(3, '2026-12-22T14:00')], now, new Set());
  assert.deepEqual(r.map((x) => x.id), [1]); // 2 is 21h25m away, 3 is under an hour away
});

test('from 4 PM, all of tomorrow is picked', () => {
  const r = pickCalls([a(1, '2026-12-23T18:30'), a(2, '2026-12-24T10:00')], '2026-12-22T16:35', new Set());
  assert.deepEqual(r.map((x) => x.id), [1]);
});

test('confirmed, cancelled, already handled and duplicate visits are skipped', () => {
  const now = '2026-12-22T16:35';
  const r = pickCalls([
    a(1, '2026-12-23T10:00', { workflowStatus: 'Confirmed' }),
    a(2, '2026-12-23T10:00', { cancelledAt: 'x' }),
    a(3, '2026-12-23T10:00'),
    a(4, '2026-12-23T11:00'),
    a(4, '2026-12-23T11:00'),
  ], now, new Set(['3']));
  assert.deepEqual(r.map((x) => x.id), [4]);
});

test('slot actions', () => {
  assert.equal(slotAction('no_show', null), 'no_show_fee');
  assert.equal(slotAction('late_canceled', 120), 'slot_open');
  assert.equal(slotAction('canceled', 600), 'slot_open');
  assert.equal(slotAction('canceled', 3000), null);
  assert.equal(slotAction('canceled', 10), null);
  assert.equal(slotAction('rescheduled', 120), null);
});
