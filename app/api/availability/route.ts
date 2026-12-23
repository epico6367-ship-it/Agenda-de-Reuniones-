import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { isAllowedMeetingDate, listBookedSlots, validTimeZone } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const from = request.nextUrl.searchParams.get("from");
  const timeZone = request.nextUrl.searchParams.get("timezone");
  if (!from || !validTimeZone(timeZone) || !isAllowedMeetingDate(from, timeZone)) {
    return NextResponse.json({ error: "La fecha inicial o la zona horaria no son válidas." }, { status: 400 });
  }
  try {
    const bookings = await listBookedSlots(from, timeZone);
    const username = await currentUser();
    return NextResponse.json({
      bookedSlots: bookings.map(({ slot }) => slot),
      bookings: bookings.map(({ createdBy, ...booking }) => ({
        ...booking,
        canCancel: Boolean(username && createdBy === username),
      })),
    }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Could not load meeting availability:", error);
    return NextResponse.json({ error: "La disponibilidad no está disponible temporalmente. Inténtalo más tarde." }, { status: 503 });
  }
}
