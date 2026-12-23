import { isAllowedMeetingDate, MEETING_TIMES, validTimeZone } from "@/lib/db";

export type BookingDetails = {
  name: string;
  email: string;
  description: string;
  date: string;
  time: string;
  timeZone: string;
};

type BookingValidation =
  | { success: true; details: BookingDetails }
  | { success: false; error: string };

export function validateBookingDetails(body: unknown): BookingValidation {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { success: false, error: "Ingresa datos válidos para reservar." };
  }
  const fields = body as Record<string, unknown>;
  const name = typeof fields.name === "string" ? fields.name.trim() : "";
  const email = typeof fields.email === "string" ? fields.email.trim() : "";
  const description = typeof fields.description === "string" ? fields.description.trim() : "";
  const date = typeof fields.date === "string" ? fields.date : "";
  const time = typeof fields.time === "string" ? fields.time : "";
  const timeZone = typeof fields.timeZone === "string" ? fields.timeZone : "";

  if (name.length === 0 || name.length > 100) {
    return { success: false, error: "Ingresa un nombre (máximo 100 caracteres)." };
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, error: "Ingresa un correo electrónico válido." };
  }
  if (description.length > 1000) {
    return { success: false, error: "La descripción debe tener 1.000 caracteres o menos." };
  }
  if (!validTimeZone(timeZone) || !isAllowedMeetingDate(date, timeZone) || !MEETING_TIMES.has(time)) {
    return { success: false, error: "Elige un horario disponible dentro de los próximos siete días." };
  }
  return {
    success: true,
    details: { name, email, description, date, time, timeZone },
  };
}
