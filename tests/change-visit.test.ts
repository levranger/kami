import test from 'node:test';
import assert from 'node:assert/strict';
import { changeVisit, moveBody, shiftLocal, type Deps, type Visit } from '../src/lib/mangomint/changeVisit';

const part = (start: string, o = {}) => ({ serviceId: 45, staffId: 8, startAtLocal: start, durationInMins: 30, processingTimeDuration: null, finishingTimeDuration: null, price: '149.00', additionalStaffId: null, staffRequestedType: 'Anyone', additionalStaffRequestedType: null, serviceOptionIds: [], resourceIds: [3], ...o });
const visit = (o: Partial<Visit> = {}): Visit => ({ id: 1, startAtLocal: '2026-12-23T10:00', notes: 'half syringe $399', locationId: 1, client: { id: 5 }, appointmentParts: [part(o.startAtLocal ?? '2026-12-23T10:00')], updatedAt: 'u1', cancelledAt: null, finalizeDeadlineAt: null, finalizedAt: null, repeatInfo: null, appointmentGroupId: null, saleId: null, ...o });

function fake(visits: Visit[], o: Partial<Deps> = {}) {
  const calls: string[] = [];
  const d: Deps = {
    clientIds: async () => [{ id: 5, firstName: 'Ana', lastName: 'Diaz' }],
    upcoming: async () => visits,
    getVisit: async (id) => visits.find((v) => v.id === id)!,
    saveMove: async (id, body) => { calls.push('move'); const v = visits.find((x) => x.id === id)!; const b = body as ReturnType<typeof moveBody>; v.startAtLocal = b.parts[0].startAtLocal; },
    cancel: async (_id, late) => { calls.push(late ? 'cancel-late' : 'cancel'); },
    isFree: async () => true,
    markCanceling: async (_id, on) => { calls.push(on ? 'mark' : 'unmark'); },
    now: () => '2026-12-20T09:00',
    ...o,
  };
  return { d, calls };
}
const who = { phone: '7865551234', lastName: 'Diaz' };
const move = { ...who, action: 'move' as const, newDate: '2026-12-24', newTime: '11:30' };

test('move shifts every part and keeps notes, provider and resources', () => {
  const b = moveBody(visit({ appointmentParts: [part('2026-12-23T10:00'), part('2026-12-23T10:30', { staffId: 7 })] }), '2026-12-24T11:30');
  assert.deepEqual(b.parts.map((p) => p.startAtLocal), ['2026-12-24T11:30', '2026-12-24T12:00']);
  assert.deepEqual([b.notes, b.parts[1].staffId, b.parts[0].resourceIds, b.expectedUpdatedAt], ['half syringe $399', 7, [3], 'u1']);
  assert.equal(shiftLocal('2026-12-31T23:45', 30), '2027-01-01T00:15');
});

test('moves one visit and reports old and new time', async () => {
  const { d, calls } = fake([visit()]);
  const r = await changeVisit(move, d);
  assert.equal(r.outcome, 'moved');
  if (r.outcome === 'moved') assert.deepEqual([r.from, r.to, r.priceChanged], ['2026-12-23T10:00', '2026-12-24T11:30', false]);
  assert.equal((await changeVisit(move, d)).outcome, 'moved'); // repeated call
  assert.deepEqual(calls, ['move']);
});

test('a repeated move is a success even with another visit booked', async () => {
  const { d, calls } = fake([visit(), visit({ id: 2, startAtLocal: '2026-12-28T15:00' })]);
  const m = { ...move, currentDate: '2026-12-23' };
  const r1 = await changeVisit(m, d), r2 = await changeVisit(m, d);
  assert.ok(r1.outcome === 'moved' && r2.outcome === 'moved' && r2.visit.id === 1);
  assert.deepEqual(calls, ['move']);
});

test('never moves when the slot is taken, unknown or in the past', async () => {
  for (const [free, want] of [[false, 'slot_taken'], [null, 'team']] as const) {
    const { d, calls } = fake([visit()], { isFree: async () => free });
    assert.equal((await changeVisit(move, d)).outcome, want);
    assert.deepEqual(calls, []);
  }
  const { d, calls } = fake([visit()]);
  for (const bad of [{ newDate: '2026-12-19' }, { newTime: '' }, { newDate: 'tomorrow' }, { newDate: '2026-13-45' }]) assert.equal((await changeVisit({ ...move, ...bad }, d)).outcome, 'bad_time');
  assert.deepEqual(calls, []);
});

test('asks which visit instead of guessing', async () => {
  const two = () => [visit(), visit({ id: 2, startAtLocal: '2026-12-28T15:00' })];
  const { d, calls } = fake(two());
  assert.equal((await changeVisit({ ...who, action: 'cancel' }, d)).outcome, 'choose');
  assert.equal((await changeVisit({ ...who, action: 'cancel', currentDate: '2026-12-25' }, d)).outcome, 'choose');
  assert.deepEqual(calls, []);
  const r = await changeVisit({ ...who, action: 'cancel', currentDate: '2026-12-28' }, d);
  assert.ok(r.outcome === 'canceled' && r.visit.id === 2);
});

test('unusual visits go to the team', async () => {
  for (const o of [{ appointmentGroupId: 9 }, { repeatInfo: {} }, { saleId: 4 }, { finalizeDeadlineAt: 'x' }, { appointmentParts: [part('2026-12-23T10:00', { additionalStaffId: 7 })] }] as Partial<Visit>[]) {
    const { d, calls } = fake([visit(o)]);
    assert.equal((await changeVisit(move, d)).outcome, 'team');
    assert.deepEqual(calls, []);
  }
  const { d } = fake([visit({ finalizeDeadlineAt: 'x' })]); // an unconfirmed hold can still be canceled
  assert.equal((await changeVisit({ ...who, action: 'cancel' }, d)).outcome, 'canceled');
});

test('past, canceled and unknown visits are not found', async () => {
  for (const v of [visit({ startAtLocal: '2026-12-19T10:00' }), visit({ cancelledAt: 'x' })]) assert.equal((await changeVisit({ ...who, action: 'cancel' }, fake([v]).d)).outcome, 'not_found');
  assert.equal((await changeVisit({ ...who, action: 'lookup' }, fake([visit()], { clientIds: async () => [] }).d)).outcome, 'not_found');
});

test('errors are checked against Mangomint before being reported', async () => {
  const boom = async () => { throw new Error('timeout'); };
  const a = fake([visit()], { cancel: boom });
  await assert.rejects(changeVisit({ ...who, action: 'cancel' }, a.d));
  assert.deepEqual(a.calls, ['mark', 'unmark']);
  const b = fake([visit()], { cancel: boom, getVisit: async () => visit({ cancelledAt: 'now' }) });
  assert.equal((await changeVisit({ ...who, action: 'cancel' }, b.d)).outcome, 'canceled');
  await assert.rejects(changeVisit(move, fake([visit()], { saveMove: boom }).d));
  await assert.rejects(changeVisit(move, fake([visit()], { saveMove: async () => ({}) }).d)); // accepted but unchanged
});

test('flags a price that changed in the move', async () => {
  const v = visit();
  const { d } = fake([v], { getVisit: async () => visit({ startAtLocal: '2026-12-24T11:30', appointmentParts: [part('2026-12-24T11:30', { price: '199.00' })] }) });
  const r = await changeVisit(move, d);
  assert.ok(r.outcome === 'moved' && r.priceChanged);
});

test('finds the client when Mangomint has another last name (Instagram handle)', async () => {
  const salta = { clientIds: async () => [{ id: 5, firstName: 'Salta', lastName: 'Galify' }] };
  const base = { phone: '+1(305)5258897', lastName: 'Galiulina', action: 'lookup' as const };
  const r = await changeVisit({ ...base, firstName: 'Salta' }, fake([visit()], salta).d);
  assert.equal(r.outcome, 'found');
  assert.equal(r.matchedBy, 'first');
  assert.equal(r.onFile, 'Salta Galify');
  // No name match at all: ask for the date, reveal nothing.
  assert.equal((await changeVisit({ ...base, firstName: 'Maria' }, fake([visit()], salta).d)).outcome, 'verify');
  assert.equal((await changeVisit(base, fake([visit()], salta).d)).outcome, 'verify');
  // The right date unlocks it, a wrong one does not.
  const ok = await changeVisit({ ...base, currentDate: '2026-12-23' }, fake([visit()], salta).d);
  assert.ok(ok.outcome === 'found' && ok.matchedBy === 'date');
  assert.equal((await changeVisit({ ...base, currentDate: '2026-12-24' }, fake([visit()], salta).d)).outcome, 'verify');
});

test('last names allow a small typo but not a different name', async () => {
  const { sameName } = await import('../src/lib/mangomint/changeVisit');
  assert.ok(sameName('Villamizar', 'villamisar'));
  assert.ok(sameName('Díaz', 'diaz'));
  assert.ok(!sameName('Galify', 'Galiulina'));
  assert.ok(!sameName('Li', 'Lu'));
  assert.equal((await changeVisit({ ...who, lastName: 'Dias', action: 'lookup' }, fake([visit()]).d)).matchedBy, 'last');
});

test('cancel inside 24 hours is a late cancellation', async () => {
  const { d, calls } = fake([visit({ startAtLocal: '2026-12-23T10:00' })], { now: () => '2026-12-22T15:00' });
  const r = await changeVisit({ ...who, action: 'cancel' }, d);
  assert.ok(r.outcome === 'canceled' && r.late);
  assert.ok(calls.includes('cancel-late') && !calls.includes('cancel'));
});

test('cancel more than 24 hours ahead is a normal cancellation', async () => {
  const { d, calls } = fake([visit({ startAtLocal: '2026-12-25T10:00' })], { now: () => '2026-12-22T15:00' });
  const r = await changeVisit({ ...who, action: 'cancel' }, d);
  assert.ok(r.outcome === 'canceled' && !r.late);
  assert.ok(calls.includes('cancel') && !calls.includes('cancel-late'));
});
