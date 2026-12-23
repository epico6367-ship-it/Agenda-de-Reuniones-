import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { cancelBooking } from "@/lib/db";

export const runtime = "nodejs";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const username = await currentUser();
  if (!username) {
    return NextResponse.json({ error: "Inicia sesión para cancelar una reunión." }, { status: 401 });
  }

  const { id } = await params;
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "No se encontró la reunión o no tienes permiso para cancelarla." }, { status: 404 });
  }

  try {
    const cancelled = await cancelBooking(id, username);
    if (!cancelled) {
      return NextResponse.json({ error: "No se encontró la reunión o no tienes permiso para cancelarla." }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Could not cancel meeting booking:", error);
    return NextResponse.json({ error: "No se pudo cancelar la reunión. Inténtalo más tarde." }, { status: 503 });
  }
}
