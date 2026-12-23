import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "billease_team_session";
const SESSION_DURATION = 60 * 60 * 12;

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
    return isAllowedUsername(username) ? username : null;
  } catch {
    return null;
  }
}

export function isAllowedUsername(username: unknown): username is string {
  if (typeof username !== "string" || !/^[a-zA-Z0-9_-]{1,40}$/.test(username)) return false;
  return username === "emilio";
}
