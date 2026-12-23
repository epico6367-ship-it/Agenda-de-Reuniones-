import { NextRequest, NextResponse } from "next/server";
import { createSession, hashPassword, isValidUsername, verifyPassword } from "@/lib/auth";
import { ensureBootstrapAdmin, getAdminPasswordHash } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ingresa tu usuario y contraseña." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Ingresa tu usuario y contraseña." }, { status: 400 });
  }
  const fields = body as Record<string, unknown>;
  const username = fields.username;
  const password = fields.password;
  const bootstrapUsername = process.env.AUTH_USERNAME;
  const configuredPassword = process.env.AUTH_PASSWORD;
  const invitationCode = process.env.ADMIN_INVITE_CODE;
  const production = process.env.NODE_ENV === "production";
  if (
    !isValidUsername(bootstrapUsername) ||
    !configuredPassword ||
    configuredPassword.length < (production ? 16 : 1) ||
    !process.env.SESSION_SECRET ||
    process.env.SESSION_SECRET.length < 32 ||
    (production && (!invitationCode || invitationCode.length < 32))
  ) {
    return NextResponse.json({ error: "El acceso del equipo no está configurado correctamente." }, { status: 503 });
  }
  try {
    let bootstrapHash = await getAdminPasswordHash(bootstrapUsername);
    if (!bootstrapHash) {
      await ensureBootstrapAdmin(bootstrapUsername, await hashPassword(configuredPassword));
      bootstrapHash = await getAdminPasswordHash(bootstrapUsername);
    }
    const storedHash = isValidUsername(username)
      ? username === bootstrapUsername ? bootstrapHash : await getAdminPasswordHash(username)
      : null;
    const passwordMatches = typeof password === "string" && password.length <= 256 && storedHash
      ? await verifyPassword(password, storedHash)
      : false;
    if (!isValidUsername(username) || !passwordMatches) {
      return NextResponse.json({ error: "El usuario o la contraseña no son correctos." }, { status: 401 });
    }
    await createSession(username);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Could not authenticate administrator:", error);
    return NextResponse.json({ error: "El acceso del equipo no está configurado correctamente." }, { status: 503 });
  }
}
