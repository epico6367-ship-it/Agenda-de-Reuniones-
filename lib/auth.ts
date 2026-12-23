import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "agenda_admin_session";
const SESSION_DURATION = 60 * 60 * 12;
const PASSWORD_KEY_LENGTH = 64;

function derivePasswordKey(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, PASSWORD_KEY_LENGTH, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("base64url");
  const key = await derivePasswordKey(password, salt);
  return `scrypt$${salt}$${key.toString("base64url")}`;
}

export async function verifyPassword(password: string, encoded: string) {
  const [algorithm, salt, encodedKey, ...extra] = encoded.split("$");
  if (algorithm !== "scrypt" || !salt || !encodedKey || extra.length) return false;

  const expected = Buffer.from(encodedKey, "base64url");
  if (expected.length !== PASSWORD_KEY_LENGTH) return false;
  const actual = await derivePasswordKey(password, salt);
  return timingSafeEqual(expected, actual);
}

export function securelyMatches(value: string, expectedValue: string) {
  const actual = Buffer.from(value);
  const expected = Buffer.from(expectedValue);
  return actual.length > 0 && actual.length === expected.length && timingSafeEqual(actual, expected);
}

function sessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be set to a random value of at least 32 characters.");
  }
  return secret;
}

function signature(payload: string) {
  return createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
}

export async function createSession(username: string) {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_DURATION;
  const payload = `${username}.${expiresAt}`;
  const jar = await cookies();
  jar.set(COOKIE_NAME, `${payload}.${signature(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DURATION,
  });
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete(COOKIE_NAME);
}

export async function currentUser(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  const [username, expiry, suppliedSignature, ...extra] = token.split(".");
  if (!username || !expiry || !suppliedSignature || extra.length || !/^\d+$/.test(expiry)) return null;
  if (Number(expiry) <= Math.floor(Date.now() / 1000)) return null;
  try {
    const payload = `${username}.${expiry}`;
    const expected = Buffer.from(signature(payload));
    const actual = Buffer.from(suppliedSignature);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
    return isValidUsername(username) ? username : null;
  } catch {
    return null;
  }
}

export function isValidUsername(username: unknown): username is string {
  return typeof username === "string" && /^[a-zA-Z0-9_-]{3,40}$/.test(username);
}
