import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { neon } from "@neondatabase/serverless";

type BookingDetails = {
  name: string;
  email: string;
  description: string;
  date: string;
  time: string;
  timeZone: string;
};

type UpcomingMeeting = {
  id: string;
  guestName: string;
  guestEmail: string;
  description: string | null;
  startsAt: string;
};

type MeetingAvailability = {
  id: string;
  slot: string;
  guestName: string;
  description: string | null;
  createdBy: string | null;
};

type LocalBooking = {
  id: string;
  guest_name: string;
  guest_email: string;
  description: string | null;
  created_by: string | null;
  starts_at: string;
  meeting_date: string;
  meeting_time: string;
  time_zone: string;
};

let localDatabase: DatabaseSync | undefined;

function database() {
  const connectionString = process.env.DATABASE_URL;
  if (connectionString) return neon(connectionString);
  if (process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL is not configured. Add your Neon connection string to the environment.");
  }
  return null;
}

function localStore() {
  if (localDatabase) return localDatabase;
  const directory = join(process.cwd(), ".data");
  mkdirSync(directory, { recursive: true });
  localDatabase = new DatabaseSync(join(directory, "meetings.sqlite"));
  localDatabase.exec(`
    CREATE TABLE IF NOT EXISTS meeting_bookings (
      id TEXT PRIMARY KEY,
      guest_name TEXT NOT NULL,
      guest_email TEXT NOT NULL,
      description TEXT,
      created_by TEXT,
      starts_at TEXT NOT NULL UNIQUE,
      meeting_date TEXT NOT NULL,
      meeting_time TEXT NOT NULL,
      time_zone TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  localDatabase.exec(`
    CREATE TABLE IF NOT EXISTS admin_users (
      username TEXT PRIMARY KEY,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  const columns = localDatabase.prepare("PRAGMA table_info(meeting_bookings)").all() as Array<{ name: string }>;
  if (!columns.some(({ name }) => name === "created_by")) {
    localDatabase.exec("ALTER TABLE meeting_bookings ADD COLUMN created_by TEXT");
  }
  return localDatabase;
}

export async function getAdminPasswordHash(username: string): Promise<string | null> {
  const sql = database();
  if (sql) {
    const rows = await sql`
      SELECT password_hash AS "passwordHash"
      FROM admin_users
      WHERE username = ${username}
      LIMIT 1
    `;
    return (rows[0]?.passwordHash as string | undefined) ?? null;
  }
  const row = localStore().prepare(`
    SELECT password_hash FROM admin_users WHERE username = ?
  `).get(username) as { password_hash: string } | undefined;
  return row?.password_hash ?? null;
}

export async function ensureBootstrapAdmin(username: string, passwordHash: string) {
  const sql = database();
  if (sql) {
    await sql`
      INSERT INTO admin_users (username, password_hash)
      VALUES (${username}, ${passwordHash})
      ON CONFLICT (username) DO NOTHING
    `;
    return;
  }
  localStore().prepare(`
    INSERT OR IGNORE INTO admin_users (username, password_hash) VALUES (?, ?)
  `).run(username, passwordHash);
}

export async function createAdminUser(username: string, passwordHash: string): Promise<boolean> {
  const sql = database();
  if (sql) {
    const rows = await sql`
      INSERT INTO admin_users (username, password_hash)
      VALUES (${username}, ${passwordHash})
      ON CONFLICT (username) DO NOTHING
      RETURNING username
    `;
    return rows.length > 0;
  }
  const result = localStore().prepare(`
    INSERT OR IGNORE INTO admin_users (username, password_hash) VALUES (?, ?)
  `).run(username, passwordHash);
  return result.changes > 0;
}

export function localDateInZone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function dateTimeInZone(date: Date, timeZone: string) {
  const values = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date).map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}

export function meetingInstant(date: string, time: string, timeZone: string) {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let candidate = target;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const displayed = dateTimeInZone(new Date(candidate), timeZone);
    const represented = Date.parse(`${displayed}:00Z`);
    const difference = target - represented;
    if (difference === 0) break;
    candidate += difference;
  }
  return new Date(candidate);
}

export async function listBookedSlots(from: string, timeZone: string): Promise<MeetingAvailability[]> {
  const sql = database();
  if (sql) {
    const rows = await sql`
      SELECT
        id,
        to_char(starts_at AT TIME ZONE ${timeZone}, 'YYYY-MM-DD"T"HH24:MI') AS slot,
        guest_name AS "guestName",
        description,
        created_by AS "createdBy"
      FROM meeting_bookings
      WHERE starts_at >= (${from}::date::timestamp AT TIME ZONE ${timeZone})
        AND starts_at < ((${from}::date + 7)::timestamp AT TIME ZONE ${timeZone})
    `;
    return rows.map((row) => ({
      id: row.id as string,
      slot: row.slot as string,
      guestName: row.guestName as string,
      description: row.description as string | null,
      createdBy: row.createdBy as string | null,
    }));
  }

  const end = new Date(Date.parse(`${from}T00:00:00Z`) + 7 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const bookings = localStore().prepare(`
    SELECT id, starts_at, guest_name, description, created_by
    FROM meeting_bookings
  `).all() as Pick<LocalBooking, "id" | "starts_at" | "guest_name" | "description" | "created_by">[];
  return bookings
    .map(({ id, starts_at, guest_name, description, created_by }) => ({
      id,
      slot: dateTimeInZone(new Date(starts_at), timeZone),
      guestName: guest_name,
      description,
      createdBy: created_by,
    }))
    .filter(({ slot }) => slot.slice(0, 10) >= from && slot.slice(0, 10) < end);
}

export async function createBooking(details: BookingDetails, createdBy: string) {
  const startsAt = meetingInstant(details.date, details.time, details.timeZone);
  if (startsAt.getTime() <= Date.now()) return false;
  const sql = database();
  if (sql) {
    const inserted = await sql`
      INSERT INTO meeting_bookings (guest_name, guest_email, description, created_by, starts_at)
      SELECT ${details.name}, ${details.email}, ${details.description || null}, ${createdBy}, ${startsAt.toISOString()}
      WHERE ${startsAt.toISOString()}::timestamptz > now()
      ON CONFLICT (starts_at) DO NOTHING
      RETURNING id
    `;
    return inserted.length > 0;
  }

  const inserted = localStore().prepare(`
    INSERT INTO meeting_bookings
      (id, guest_name, guest_email, description, created_by, starts_at, meeting_date, meeting_time, time_zone)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(starts_at) DO NOTHING
    RETURNING id
  `).get(
    randomUUID(),
    details.name,
    details.email,
    details.description || null,
    createdBy,
    startsAt.toISOString(),
    details.date,
    details.time,
    details.timeZone,
  );
  return Boolean(inserted);
}

export async function cancelBooking(id: string, createdBy: string) {
  const sql = database();
  if (sql) {
    const deleted = await sql`
      DELETE FROM meeting_bookings
      WHERE id = ${id} AND created_by = ${createdBy}
      RETURNING id
    `;
    return deleted.length > 0;
  }
  const result = localStore().prepare(`
    DELETE FROM meeting_bookings
    WHERE id = ? AND created_by = ?
  `).run(id, createdBy);
  return result.changes > 0;
}

export async function getUpcomingMeeting(): Promise<UpcomingMeeting | null> {
  const sql = database();
  if (sql) {
    const rows = await sql`
      SELECT id, guest_name AS "guestName", guest_email AS "guestEmail",
        description, starts_at AS "startsAt"
      FROM meeting_bookings
      WHERE starts_at >= now()
      ORDER BY starts_at ASC
      LIMIT 1
    `;
    return (rows[0] as UpcomingMeeting | undefined) ?? null;
  }

  const row = localStore().prepare(`
    SELECT id, guest_name, guest_email, description, starts_at
    FROM meeting_bookings
    WHERE starts_at >= ?
    ORDER BY starts_at ASC
    LIMIT 1
  `).get(new Date().toISOString()) as Pick<LocalBooking, "id" | "guest_name" | "guest_email" | "description" | "starts_at"> | undefined;
  if (!row) return null;
  return {
    id: row.id,
    guestName: row.guest_name,
    guestEmail: row.guest_email,
    description: row.description,
    startsAt: row.starts_at,
  };
}

export const validTimeZone = (value: string | null): value is string => {
  if (!value || value.length > 100) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

export function isAllowedMeetingDate(date: string, timeZone: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [year, month, day] = date.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) return false;
  const todayText = localDateInZone(new Date(), timeZone);
  const [todayYear, todayMonth, todayDay] = todayText.split("-").map(Number);
  const today = Date.UTC(todayYear, todayMonth - 1, todayDay);
  const difference = (parsed.getTime() - today) / 86_400_000;
  return difference >= 0 && difference < 7;
}

export const MEETING_TIMES = new Set(["14:00", "14:30", "15:00", "15:30", "16:00", "16:30"]);
