import assert from "node:assert/strict";
import test from "node:test";
import { hashPassword, isValidUsername, securelyMatches, verifyPassword } from "./auth";

test("usernames accept generic account names but reject invalid input", () => {
  assert.equal(isValidUsername("user"), true);
  assert.equal(isValidUsername("admin_2"), true);
  assert.equal(isValidUsername("ab"), false);
  assert.equal(isValidUsername("user name"), false);
  assert.equal(isValidUsername(null), false);
});

test("passwords are salted and verified without storing their plaintext", async () => {
  const firstHash = await hashPassword("private-password");
  const secondHash = await hashPassword("private-password");
  assert.notEqual(firstHash, secondHash);
  assert.equal(await verifyPassword("private-password", firstHash), true);
  assert.equal(await verifyPassword("other-password", firstHash), false);
  assert.equal(await verifyPassword("private-password", "invalid"), false);
});

test("invitation code comparisons reject empty or unequal values", () => {
  assert.equal(securelyMatches("secret", "secret"), true);
  assert.equal(securelyMatches("secreT", "secret"), false);
  assert.equal(securelyMatches("", ""), false);
});
