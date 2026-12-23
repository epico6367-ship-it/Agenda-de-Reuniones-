import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { getUpcomingMeeting } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const username = await currentUser();
  if (!username) return NextResponse.json({ error: "Inicia sesión para ver la agenda del equipo." }, { status: 401 });
  try {
    const meeting = await getUpcomingMeeting();
    return NextResponse.json({ meeting }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Could not load team agenda:", error);
    return NextResponse.json({ error: "La agenda del equipo no está disponible temporalmente." }, { status: 503 });
  }
}
