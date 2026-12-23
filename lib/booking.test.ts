import assert from "node:assert/strict";
import test from "node:test";
import { localDateInZone } from "./db";
import { validateBookingDetails } from "./booking";

const validBooking = () => ({
  name: "  Alex Example  ",
  email: "  alex@example.com ",
  description: "  Agenda overview ",
  date: localDateInZone(new Date(), "UTC"),
  time: "16:30",
  timeZone: "UTC",
});

test("booking input is normalized and accepted when required fields are valid", () => {
  const result = validateBookingDetails(validBooking());
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.details.name, "Alex Example");
    assert.equal(result.details.email, "alex@example.com");
    assert.equal(result.details.description, "Agenda overview");
  }
});

test("server-side booking validation rejects malformed bodies and email addresses", () => {
  assert.equal(validateBookingDetails(null).success, false);
  assert.equal(validateBookingDetails([]).success, false);
  assert.equal(validateBookingDetails({ ...validBooking(), email: "not-an-email" }).success, false);
  assert.equal(validateBookingDetails({ ...validBooking(), name: "" }).success, false);
  assert.equal(validateBookingDetails({ ...validBooking(), name: "a".repeat(101) }).success, false);
  assert.equal(validateBookingDetails({ ...validBooking(), time: "17:00" }).success, false);
});

test("booking names accept a single name and Unicode punctuation", () => {
  assert.equal(validateBookingDetails({ ...validBooking(), name: "王" }).success, true);
  const result = validateBookingDetails({ ...validBooking(), name: "Ana-María O’Connor" });
  assert.equal(result.success, true);
  if (result.success) assert.equal(result.details.name, "Ana-María O’Connor");
});

test("optional descriptions remain optional but cannot exceed the limit", () => {
  const { description: _description, ...withoutDescription } = validBooking();
  assert.equal(validateBookingDetails(withoutDescription).success, true);
  assert.equal(validateBookingDetails({ ...validBooking(), description: "a".repeat(1001) }).success, false);
});
