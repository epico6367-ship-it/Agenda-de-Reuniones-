import assert from "node:assert/strict";
import test from "node:test";
import { isAllowedMeetingDate, localDateInZone, meetingInstant, MEETING_TIMES, validTimeZone } from "./db";

test("the selected date window includes today and the sixth following day", () => {
  const zone = "America/Los_Angeles";
  const today = localDateInZone(new Date(), zone);
  const [year, month, day] = today.split("-").map(Number);
  const addDays = (count: number) => {
    const date = new Date(Date.UTC(year, month - 1, day + count));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
  };
  assert.equal(isAllowedMeetingDate(today, zone), true);
  assert.equal(isAllowedMeetingDate(addDays(6), zone), true);
  assert.equal(isAllowedMeetingDate(addDays(7), zone), false);
});

test("the date validator rejects past, malformed, and impossible dates", () => {
  const zone = "Pacific/Auckland";
  const today = localDateInZone(new Date(), zone);
  const [year, month, day] = today.split("-").map(Number);
  const yesterday = new Date(Date.UTC(year, month - 1, day - 1));
  const past = `${yesterday.getUTCFullYear()}-${String(yesterday.getUTCMonth() + 1).padStart(2, "0")}-${String(yesterday.getUTCDate()).padStart(2, "0")}`;
  assert.equal(isAllowedMeetingDate(past, zone), false);
  assert.equal(isAllowedMeetingDate("2026-02-30", zone), false);
  assert.equal(isAllowedMeetingDate("today", zone), false);
});

test("timezones are checked and only the six half-hour openings are schedulable", () => {
  assert.equal(validTimeZone("America/New_York"), true);
  assert.equal(validTimeZone("not/a-timezone"), false);
  assert.equal(MEETING_TIMES.size, 6);
  assert.deepEqual([...MEETING_TIMES], ["14:00", "14:30", "15:00", "15:30", "16:00", "16:30"]);
});

test("bookings preserve the selected local time across daylight-saving offsets", () => {
  assert.equal(meetingInstant("2026-07-20", "14:30", "America/Los_Angeles").toISOString(), "2026-07-20T21:30:00.000Z");
  assert.equal(meetingInstant("2026-12-22", "14:30", "America/Los_Angeles").toISOString(), "2026-12-22T22:30:00.000Z");
});
