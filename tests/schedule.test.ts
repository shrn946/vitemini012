import test from 'node:test';
import assert from 'node:assert/strict';
import { nextSlot, toUTC } from '../src/schedule.ts';
import { defaults } from '../src/match.ts';
test('Karachi wall times convert to UTC, booked days respect limits', () => {
  const now = Date.parse('2026-01-01T05:30:00Z');
  assert.equal(toUTC('2026-01-01T11:00', defaults.zone), '2026-01-01T06:00:00.000Z');
  const due = nextSlot(defaults, [], now);
  const job = {
    id: 'id',
    due,
    state: 'queued',
    data: {},
    created_at: ''
  };
  assert.equal(nextSlot(defaults, [job], now), '2026-01-01T12:00:00.000Z');
  assert.equal(nextSlot({
    ...defaults,
    limit: 1
  }, [job], now), '2026-01-02T06:00:00.000Z');
});
