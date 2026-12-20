import test from 'node:test';
import assert from 'node:assert/strict';
import { slotInDay } from '../src/lib/mangomint/expressPending';

// Shape recorded from booking.mangomint.com on Dec 20, 2026.
const open = { firstAvailableLocalDate: '2026-12-22', availabilityByDays: { '2026-12-22': { slotsAvailable: true, morningAvailableSlots: [], afternoonAvailableSlots: [{ startAtLocal: '2026-12-22T16:15:00' }, { startAtLocal: '2026-12-22T16:30:00' }], eveningAvailableSlots: [], timeGroupWithMinTimePriorSlotsAvailable: null, onlineBookingMinTimePrior: 0, allowJoinWaitlist: true } } };
const full = { availabilityByDays: { '2026-12-23': { slotsAvailable: false, morningAvailableSlots: [], afternoonAvailableSlots: [], eveningAvailableSlots: [] } } };

test('reads open, taken, full and unreadable days', () => {
  assert.equal(slotInDay(open, '2026-12-22', '16:15'), true);
  assert.equal(slotInDay(open, '2026-12-22', '17:15'), false);
  assert.equal(slotInDay(full, '2026-12-23', '16:15'), false);
  assert.equal(slotInDay({ result: open }, '2026-12-22', '16:30'), true);
  assert.equal(slotInDay({ error: 'x' }, '2026-12-22', '16:15'), null);
});
