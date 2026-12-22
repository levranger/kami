// Day-before call list for appointments that are still "Unconfirmed" in Mangomint
// (Lev, Dec 22 2026). Mia's Express holds already get their own call task from
// expressPending.ts, so this covers everything else: staff-made bookings, online
// bookings, and staff Express holds.
//
// Mangomint texts a confirmation request 1 day before. We give the client about
// 3 hours to answer, then put whoever is still Unconfirmed on Yeva's list:
//   - visits starting within 21 hours, or
//   - visits tomorrow, from the 4:35 PM run on (so late-afternoon visits are not
//     left for the morning of the visit).
// Each appointment gets one task, ever. Runs from the express cron (5 times a day).

import { sql } from "@/lib/db";
import { mm } from "@/lib/mangomint/staffApi";
import { taskForYeva } from "@/lib/yeva";

export type CallAppt = {
  id: number;
  startAtLocal: string;
  workflowStatus?: string | null;
  cancelledAt?: string | null;
  finalizeDeadlineAt?: string | null;
  finalizedAt?: string | null;
  createdByFullName?: string | null;
  client?: { id?: number; firstName?: string; lastName?: string; phone?: string | null } | null;
  appointmentParts?: { staffId?: number | null; serviceId?: number | null; price?: string | null }[];
};

const SERVICE: Record<number, string> = { 42: "Botox", 43: "Daxxify", 44: "New Patient Consultation", 45: "Laser Consultation", 46: "Filler", 53: "Laser hair removal", 58: "Must Have", 82: "All You Need $120" };
const STAFF_NAMES: Record<number, string> = { 7: "Valeriia T. (injectables)", 8: "Valeriia P. (laser)" };
const STAFF_IDS = (process.env.MANGOMINT_CALL_STAFF_IDS ?? "7,8").split(",").map((s) => Number(s.trim())).filter(Boolean);

const minute = (local: string) => local.slice(0, 16);
const minsBetween = (a: string, b: string) => (Date.parse(`${minute(b)}:00Z`) - Date.parse(`${minute(a)}:00Z`)) / 60000;

export function miamiNowLocal(d = new Date()): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(d);
  const g = (k: string) => p.find((x) => x.type === k)?.value ?? "00";
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}`;
}

/** Pure: which appointments go on Yeva's call list right now. */
export function pickCalls(appts: CallAppt[], now: string, skip: Set<string>): CallAppt[] {
  const hour = Number(now.slice(11, 13));
  const tomorrow = new Date(Date.parse(`${now.slice(0, 10)}T12:00:00Z`) + 24 * 3600e3).toISOString().slice(0, 10);
  const seen = new Set<number>();
  return appts
    .filter((a) => {
      if (seen.has(a.id)) return false;
      seen.add(a.id);
      if (skip.has(String(a.id))) return false;
      if (a.cancelledAt || a.workflowStatus !== "Unconfirmed") return false;
      const mins = minsBetween(now, a.startAtLocal);
      if (mins < 60) return false;
      return mins <= 21 * 60 || (a.startAtLocal.slice(0, 10) === tomorrow && hour >= 16);
    })
    .sort((x, y) => x.startAtLocal.localeCompare(y.startAtLocal));
}

function whenText(local: string, now: string): string {
  const day = local.slice(0, 10) === now.slice(0, 10) ? "today" : "tomorrow";
  const [h, m] = local.slice(11, 16).split(":").map(Number);
  return `${day} at ${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

let ready: Promise<unknown> | null = null;
function ensureSchema() {
  if (!ready) {
    ready = sql`CREATE TABLE IF NOT EXISTS unconfirmed_calls (appointment_id text PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), via text)`.catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

async function loadAppointments(startDate: string): Promise<CallAppt[]> {
  const out: CallAppt[] = [];
  for (const staffId of STAFF_IDS) {
    const d = await mm<{ appointments?: { byId?: Record<string, CallAppt> } }>("POST", "/api/v1/appointments", {
      startDate, numDays: 2, objectId: staffId, objectType: "Staff", showAllAppointments: false, forceIncludeAppointmentId: null,
    });
    out.push(...Object.values(d.appointments?.byId ?? {}));
  }
  return out;
}

/** Creates call tasks for Yeva. Returns how many were added. Never throws. */
export async function runCallList(): Promise<number> {
  const now = miamiNowLocal();
  const hour = Number(now.slice(11, 13));
  if (hour < 8 || hour >= 20) return 0;
  try {
    await ensureSchema();
    const appts = await loadAppointments(now.slice(0, 10));
    const ids = appts.map((a) => String(a.id));
    if (!ids.length) return 0;
    const done = (await sql`SELECT appointment_id FROM unconfirmed_calls WHERE appointment_id = ANY(${ids})`) as { appointment_id: string }[];
    // Mia's holds (they have a GHL contact) get their own call task in expressPending.ts.
    const mia = (await sql`SELECT appointment_id FROM express_pending WHERE contact_id IS NOT NULL AND appointment_id = ANY(${ids})`.catch(() => [])) as { appointment_id: string }[];
    const skip = new Set([...done, ...mia].map((r) => r.appointment_id));
    const picks = pickCalls(appts, now, skip);
    let added = 0;
    for (const a of picks) {
      // Claim first so two cron runs never create the same task.
      const claimed = (await sql`INSERT INTO unconfirmed_calls (appointment_id) VALUES (${String(a.id)}) ON CONFLICT DO NOTHING RETURNING appointment_id`) as unknown[];
      if (!claimed.length) continue;
      const svc = (await sql`SELECT services FROM mangomint_appointments WHERE appointment_id = ${String(a.id)}`.catch(() => [])) as { services: string[] }[];
      const byId = [...new Set((a.appointmentParts ?? []).map((p) => SERVICE[p.serviceId ?? 0]).filter(Boolean))].join(" + ");
      const service = svc[0]?.services?.join(", ") || byId || "their appointment";
      const name = `${a.client?.firstName ?? ""} ${a.client?.lastName ?? ""}`.trim() || "Client";
      const staff = [...new Set((a.appointmentParts ?? []).map((p) => STAFF_NAMES[p.staffId ?? 0] ?? "staff"))].join(" + ");
      const when = whenText(a.startAtLocal, now);
      const hold = a.finalizeDeadlineAt && !a.finalizedAt ? " They also haven't completed the Express Booking link (card + forms)." : "";
      const via = await taskForYeva({
        phone: a.client?.phone ?? null,
        title: `Call to confirm: ${name}, ${when}`,
        body:
          `${name} has ${service} with ${staff} ${when} and hasn't confirmed Mangomint's confirmation text.${hold}\n` +
          `Phone: ${a.client?.phone ?? "not on file"}\nBooked by: ${a.createdByFullName ?? "unknown"}\n\n` +
          `Please call or text to confirm. If they confirm, mark the appointment Confirmed in Mangomint. ` +
          `If you can't reach them, you decide whether to keep the slot or release it.`,
      });
      await sql`UPDATE unconfirmed_calls SET via = ${via} WHERE appointment_id = ${String(a.id)}`;
      added++;
    }
    if (added) console.log("[call-list] added", added);
    return added;
  } catch (err) {
    console.error("[call-list] failed", err);
    return 0;
  }
}
