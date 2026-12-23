import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { validateBookingDetails } from "@/lib/booking";
import { createBooking } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const username = await currentUser();
  if (!username) return NextResponse.json({ error: "Inicia sesión como administrador para agendar una reunión." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ingresa datos válidos para reservar." }, { status: 400 });
  }
  const result = validateBookingDetails(body);
  if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
  try {
    const created = await createBooking(result.details, username);
    if (!created) {
      return NextResponse.json({ error: "Ese horario acaba de reservarse. Elige otro disponible." }, { status: 409 });
    }
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error("Could not save meeting booking:", error);
    return NextResponse.json({ error: "Las reservas no están disponibles temporalmente. Inténtalo más tarde." }, { status: 503 });
  }
}
