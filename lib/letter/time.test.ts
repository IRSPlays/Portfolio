import { test } from "node:test";
import assert from "node:assert/strict";
import { revealInstant, addYears, countdown, formatCountdown, formatAgo, formatDate, zoneCity } from "./time.ts";

test("revealInstant is local midnight in the zone", () => {
  assert.equal(revealInstant("2031-12-12", "Asia/Singapore"), Date.UTC(2031, 11, 11, 16));
  assert.equal(revealInstant("2027-03-14", "America/New_York"), Date.UTC(2027, 2, 14, 5));
  assert.equal(revealInstant("2027-03-15", "America/New_York"), Date.UTC(2027, 2, 15, 4));
  assert.equal(revealInstant("2030-06-01", "UTC"), Date.UTC(2030, 5, 1));
  assert.equal(revealInstant("2028-01-01", "Pacific/Kiritimati"), Date.UTC(2027, 11, 31, 10));
});

test("addYears keeps the calendar day in the zone", () => {
  const now = Date.UTC(2026, 11, 12, 15); // 23:00 in Singapore
  assert.equal(addYears(now, 5, "Asia/Singapore"), "2031-12-12");
  assert.equal(addYears(now, 1, "America/New_York"), "2027-12-12");
  assert.equal(addYears(Date.UTC(2028, 1, 29, 12), 1, "UTC"), "2029-02-28");
});

test("countdown is calendar-year aware", () => {
  const now = Date.UTC(2026, 11, 12, 0);
  assert.deepEqual(countdown(Date.UTC(2031, 11, 12, 0), now), { y: 5, d: 0, h: 0, m: 0, s: 0 });
  assert.deepEqual(countdown(Date.UTC(2027, 6, 14, 5, 6, 7), now), { y: 0, d: 214, h: 5, m: 6, s: 7 });
  assert.deepEqual(countdown(now - 5, now), { y: 0, d: 0, h: 0, m: 0, s: 0 });
});

test("formatCountdown drops a 0 year", () => {
  assert.equal(formatCountdown({ y: 3, d: 41, h: 6, m: 12, s: 9 }), "opens in 3y 41d 06h 12m 09s");
  assert.equal(formatCountdown({ y: 0, d: 2, h: 0, m: 5, s: 0 }), "opens in 2d 00h 05m 00s");
});

test("formatAgo", () => {
  const now = Date.UTC(2026, 11, 12);
  assert.equal(formatAgo(Date.UTC(2022, 2, 14), now), "4 years, 8 months ago");
  assert.equal(formatAgo(Date.UTC(2025, 11, 12), now), "1 year ago");
  assert.equal(formatAgo(Date.UTC(2026, 9, 1), now), "2 months ago");
  assert.equal(formatAgo(Date.UTC(2026, 11, 2), now), "10 days ago");
  assert.equal(formatAgo(now - 3600e3, now), "today");
});

test("formatDate and zoneCity", () => {
  assert.equal(formatDate(Date.UTC(2026, 11, 12, 3), "Asia/Singapore"), "12 December 2026");
  assert.equal(zoneCity("Asia/Singapore"), "Singapore");
  assert.equal(zoneCity("America/New_York"), "New York");
});
