
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { determineCheckoutStatusByShiftDuration } from './attendance.service.js';

const time = (hour, minute = 0) =>
  new Date(Date.UTC(1970, 0, 1, hour, minute));

const local = (iso) => new Date(iso);

const dayShift = {
  startTime: time(9),
  endTime: time(18),
};

const nightShift = {
  startTime: time(22),
  endTime: time(6),
};

const zone = 'Asia/Kolkata';

function calculate({ shift, checkIn, checkOut }) {
  return determineCheckoutStatusByShiftDuration({
    checkInTime: checkIn,
    checkOutTime: checkOut,
    shift,
    timeZone: zone,
  });
}

test('day shift: percentage boundaries follow the agreed rules', async (t) => {
  const checkIn = local('2026-12-11T03:30:00.000Z'); // 09:00 IST

  const cases = [
    { label: '20%', minutes: 108, status: 'INCOMPLETE', review: true },
    { label: 'exactly 25%', minutes: 135, status: 'INCOMPLETE', review: true },
    { label: '40%', minutes: 216, status: 'HALF_DAY', review: false },
    { label: 'exactly 50%', minutes: 270, status: 'HALF_DAY', review: false },
    { label: '60%', minutes: 324, status: 'HALF_DAY', review: true },
    { label: 'just below 75%', minutes: 404, status: 'HALF_DAY', review: true },
    { label: 'exactly 75%', minutes: 405, status: 'PRESENT', review: false },
    { label: '90%', minutes: 486, status: 'PRESENT', review: false },
  ];

  for (const item of cases) {
    await t.test(item.label, () => {
      const result = calculate({
        shift: dayShift,
        checkIn,
        checkOut: new Date(checkIn.getTime() + item.minutes * 60_000),
      });

      assert.equal(result.status, item.status);
      assert.equal(result.needsReview, item.review);
      assert.equal(
        result.reviewReason,
        item.review ? 'EARLY_CHECKOUT_DURATION' : null
      );
    });
  }
});

test('overnight shift: checkout after midnight uses the previous shift date', () => {
  // Shift: 22:00 Dec 11 to 06:00 Dec 12.
  // 04:00 is 6 hours out of 8 hours = 75%.
  const result = calculate({
    shift: nightShift,
    checkIn: local('2026-12-11T16:30:00.000Z'), // 22:00 IST Dec 11
    checkOut: local('2026-12-11T22:30:00.000Z'), // 04:00 IST Dec 12
  });

  assert.equal(result.completionPercentage, 75);
  assert.equal(result.status, 'PRESENT');
  assert.equal(result.needsReview, false);
});

test('overnight shift: after-midnight check-in uses full shift duration', () => {
  // Check-in 01:00, checkout 04:00.
  // 3 hours / full 8-hour shift = 37.5%.
  const result = calculate({
    shift: nightShift,
    checkIn: local('2026-12-11T19:30:00.000Z'), // 01:00 IST Dec 12
    checkOut: local('2026-12-11T22:30:00.000Z'), // 04:00 IST Dec 12
  });

  assert.equal(result.completionPercentage, 37.5);
  assert.equal(result.status, 'HALF_DAY');
  assert.equal(result.needsReview, false);
});

test('rejects checkout earlier than check-in', () => {
  assert.throws(
    () =>
      calculate({
        shift: dayShift,
        checkIn: local('2026-12-11T04:00:00.000Z'),
        checkOut: local('2026-12-11T03:59:00.000Z'),
      }),
    /Valid checkout time after check-in/
  );
});

test('normal checkout and manual ADD_CHECKOUT both call the shared percentage helper', async () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const source = await readFile(
    path.join(here, 'attendance.service.js'),
    'utf8'
  );

  const occurrences =
    source.match(/determineCheckoutStatusByShiftDuration\(/g) || [];

  // One declaration plus two call sites:
  // normal checkout and manual ADD_CHECKOUT.
  assert.ok(
    occurrences.length >= 3,
    `Expected helper declaration and both call sites; found ${occurrences.length}`
  );

  assert.match(
    source,
    /checkOutTime:\s*newCheckOut[\s\S]{0,180}checkInTime:\s*previousCheckIn\.eventTime/
  );
});

test('late check-in uses full scheduled shift duration as denominator', async (t) => {
  // Shift 09:00-18:00 = 540 minutes.
  // Late arrival at 12:00. Denominator remains 540 minutes.
  const checkIn = local('2026-12-11T06:30:00.000Z'); // 12:00 IST

  const cases = [
    {
      label: '72 minutes = 13.33%',
      minutes: 72,
      status: 'INCOMPLETE',
      review: true,
      percentage: 13.33,
    },
    {
      label: '108 minutes = 20%',
      minutes: 108,
      status: 'INCOMPLETE',
      review: true,
      percentage: 20,
    },
    {
      label: '216 minutes = 40%',
      minutes: 216,
      status: 'HALF_DAY',
      review: false,
      percentage: 40,
    },
    {
      label: '360 minutes = 66.67%',
      minutes: 360,
      status: 'HALF_DAY',
      review: true,
      percentage: 66.67,
    },
  ];

  for (const item of cases) {
    await t.test(item.label, () => {
      const result = calculate({
        shift: dayShift,
        checkIn,
        checkOut: new Date(checkIn.getTime() + item.minutes * 60_000),
      });

      assert.equal(result.status, item.status);
      assert.equal(result.needsReview, item.review);

      assert.ok(
        Math.abs(result.completionPercentage - item.percentage) < 0.01,
        `Expected ${item.percentage}%, got ${result.completionPercentage}%`
      );
    });
  }
});

test('on-time and early check-ins calculate from scheduled shift start', () => {
  const earlyCheckIn = local('2026-12-11T02:30:00.000Z'); // 08:00 IST

  const result = calculate({
    shift: dayShift,
    checkIn: earlyCheckIn,
    checkOut: local('2026-12-11T05:18:00.000Z'), // 10:48 IST
  });

  assert.equal(result.completionPercentage, 20);
  assert.equal(result.status, 'INCOMPLETE');
  assert.equal(result.needsReview, true);
});
