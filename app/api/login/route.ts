import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createSession, isAllowedUsername } from "@/lib/auth";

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
  const configuredPassword = process.env.AUTH_PASSWORD ?? "";
  if (!configuredPassword || !process.env.SESSION_SECRET) {
    return NextResponse.json({ error: "El acceso del equipo no está configurado correctamente." }, { status: 503 });
  }
  const submittedPassword = typeof password === "string" ? password : "";
  const expected = Buffer.from(configuredPassword);
  const actual = Buffer.from(submittedPassword);
  const passwordMatches = expected.length > 0 && expected.length === actual.length && timingSafeEqual(expected, actual);
  if (!isAllowedUsername(username) || !passwordMatches) {
    return NextResponse.json({ error: "El usuario o la contraseña no son correctos." }, { status: 401 });
  }
  try {
    await createSession(username);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Could not create team session:", error);
    return NextResponse.json({ error: "El acceso del equipo no está configurado correctamente." }, { status: 503 });
  }
}
