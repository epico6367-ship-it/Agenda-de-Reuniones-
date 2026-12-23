import assert from "node:assert/strict";
import test from "node:test";
import { isAllowedUsername } from "./auth";

test("Emilio is the only allowed administrator account", () => {
  assert.equal(isAllowedUsername("emilio"), true);
  assert.equal(isAllowedUsername("guillermo"), false);
  assert.equal(isAllowedUsername("colon"), false);
  assert.equal(isAllowedUsername("Emilio"), false);
  assert.equal(isAllowedUsername(null), false);
});
