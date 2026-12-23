import { NextRequest, NextResponse } from "next/server";
import { hashPassword, isValidUsername, securelyMatches } from "@/lib/auth";
import { createAdminUser } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ingresa los datos de la cuenta." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Ingresa los datos de la cuenta." }, { status: 400 });
  }

  const fields = body as Record<string, unknown>;
  const username = fields.username;
  const password = fields.password;
  const invitationCode = fields.invitationCode;
  const configuredCode = process.env.ADMIN_INVITE_CODE;
  const production = process.env.NODE_ENV === "production";
  if (!configuredCode || (production && configuredCode.length < 32)) {
    return NextResponse.json({ error: "El registro de administradores no está configurado." }, { status: 503 });
  }
  if (!isValidUsername(username) || typeof password !== "string" || password.length > 256) {
    return NextResponse.json({ error: "Usa un usuario de 3 a 40 caracteres y una contraseña válida." }, { status: 400 });
  }
  if (password.length < (production ? 16 : 12)) {
    return NextResponse.json({
      error: production ? "La contraseña debe tener al menos 16 caracteres." : "La contraseña debe tener al menos 12 caracteres.",
    }, { status: 400 });
  }
  if (typeof invitationCode !== "string" || !securelyMatches(invitationCode, configuredCode)) {
    return NextResponse.json({ error: "El código de invitación no es válido." }, { status: 403 });
  }

  try {
    const created = await createAdminUser(username, await hashPassword(password));
    if (!created) return NextResponse.json({ error: "Ese nombre de usuario ya está en uso." }, { status: 409 });
    return NextResponse.json({ success: true, username }, { status: 201 });
  } catch (error) {
    console.error("Could not register administrator:", error);
    return NextResponse.json({ error: "No se pudo crear la cuenta. Inténtalo más tarde." }, { status: 503 });
  }
}
