import { sql } from "@/lib/db";
import { digitsOnly, parseMangomintEvent, type ParsedAppointment } from "./parse";

let schemaReady: Promise<unknown> | null = null;

function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      // Every raw event, for debugging and for tightening the parser later.
      await sql`
        CREATE TABLE IF NOT EXISTS mangomint_events (
          id bigserial PRIMARY KEY,
          received_at timestamptz NOT NULL DEFAULT now(),
          event_type text,
          payload jsonb NOT NULL
        )
      `;
      // Latest known state of each appointment.
      await sql`
        CREATE TABLE IF NOT EXISTS mangomint_appointments (
          appointment_id text PRIMARY KEY,
          client_id text,
          first_name text,
          last_name text,
          phone_digits text,
          email text,
          services text[] NOT NULL DEFAULT '{}',
          staff text[] NOT NULL DEFAULT '{}',
          appt_date text,
          appt_time text,
          total text,
          status text NOT NULL DEFAULT 'booked',
          updated_at timestamptz NOT NULL DEFAULT now(),
          payload jsonb NOT NULL
        )
      `;
      await sql`CREATE INDEX IF NOT EXISTS mangomint_appointments_phone_idx ON mangomint_appointments (phone_digits)`;
      // Repair rows stored before the parser knew Mangomint's real shape
      // (they have no date and may hold the staff member's name instead of the client's).
      const stale = (await sql`SELECT payload FROM mangomint_appointments WHERE appt_date IS NULL LIMIT 500`) as { payload: unknown }[];
      for (const r of stale) {
        const p = parseMangomintEvent(r.payload);
        if (!p.appointmentId || !p.date) continue;
        await sql`
          UPDATE mangomint_appointments SET
            client_id = ${p.clientId}, first_name = ${p.firstName}, last_name = ${p.lastName},
            phone_digits = ${p.phoneDigits}, email = ${p.email}, services = ${p.services}, staff = ${p.staff},
            appt_date = ${p.date}, appt_time = ${p.time}, total = ${p.total}
          WHERE appointment_id = ${p.appointmentId}
        `;
      }
    })().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}

export async function logEvent(eventType: string | null, payload: unknown) {
  await ensureSchema();
  await sql`INSERT INTO mangomint_events (event_type, payload) VALUES (${eventType}, ${JSON.stringify(payload)})`;
}

export async function upsertAppointment(a: ParsedAppointment, payload: unknown) {
  if (!a.appointmentId) return; // sale events etc. without an appointment id are only logged
  await ensureSchema();
  const status = (a.eventType ?? "").toLowerCase().includes("delete") ? "canceled" : "booked";
  await sql`
    INSERT INTO mangomint_appointments (
      appointment_id, client_id, first_name, last_name, phone_digits, email,
      services, staff, appt_date, appt_time, total, status, payload
    ) VALUES (
      ${a.appointmentId}, ${a.clientId}, ${a.firstName}, ${a.lastName}, ${a.phoneDigits}, ${a.email},
      ${a.services}, ${a.staff}, ${a.date}, ${a.time}, ${a.total}, ${status}, ${JSON.stringify(payload)}
    )
    ON CONFLICT (appointment_id) DO UPDATE SET
      client_id = COALESCE(EXCLUDED.client_id, mangomint_appointments.client_id),
      first_name = COALESCE(EXCLUDED.first_name, mangomint_appointments.first_name),
      last_name = COALESCE(EXCLUDED.last_name, mangomint_appointments.last_name),
      phone_digits = COALESCE(NULLIF(EXCLUDED.phone_digits, ''), mangomint_appointments.phone_digits),
      email = COALESCE(EXCLUDED.email, mangomint_appointments.email),
      services = CASE WHEN cardinality(EXCLUDED.services) > 0 THEN EXCLUDED.services ELSE mangomint_appointments.services END,
      staff = CASE WHEN cardinality(EXCLUDED.staff) > 0 THEN EXCLUDED.staff ELSE mangomint_appointments.staff END,
      appt_date = COALESCE(EXCLUDED.appt_date, mangomint_appointments.appt_date),
      appt_time = COALESCE(EXCLUDED.appt_time, mangomint_appointments.appt_time),
      total = COALESCE(EXCLUDED.total, mangomint_appointments.total),
      status = EXCLUDED.status,
      updated_at = now(),
      payload = EXCLUDED.payload
  `;
}

export type AppointmentSummary = {
  services: string[];
  staff: string[];
  date: string | null;
  time: string | null;
  total: string | null;
};

/**
 * Upcoming (not canceled) appointments for a client. Requires BOTH the phone
 * number and the last name to match, so a stranger can't look up someone else.
 */
export async function findUpcoming(phone: string, lastName: string): Promise<AppointmentSummary[]> {
  await ensureSchema();
  const digits = digitsOnly(phone);
  const ln = lastName.trim().toLowerCase();
  if (digits.length < 10 || !ln) return [];
  const rows = (await sql`
    SELECT services, staff, appt_date, appt_time, total
    FROM mangomint_appointments
    WHERE phone_digits = ${digits}
      AND lower(last_name) = ${ln}
      AND status <> 'canceled'
    ORDER BY appt_date, appt_time
    LIMIT 20
  `) as { services: string[]; staff: string[]; appt_date: string | null; appt_time: string | null; total: string | null }[];

  // Keep today and later (Miami time). Dates come from Mangomint as local dates.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
  return rows
    .filter((r) => {
      const d = r.appt_date ? new Date(r.appt_date) : null;
      if (!d || Number.isNaN(d.getTime())) return true; // unknown format: keep, let the agent read it
      return d.toISOString().slice(0, 10) >= today;
    })
    .slice(0, 5)
    .map((r) => ({ services: r.services, staff: r.staff, date: r.appt_date, time: r.appt_time, total: r.total }));
}
