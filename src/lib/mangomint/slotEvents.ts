// Reacts to cancellations and no-shows from the Mangomint webhook (Lev, Dec 22 2026):
//  - A visit cancelled with less than 24 hours to go frees a slot that is hard to refill,
//    so Yeva gets an email right away to offer it (waitlist, story, recent leads).
//  - A no-show gets a task for Yeva to charge the no-show fee.
// Mangomint's own "Appointment cancellation follow up" flow still sends the rebook texts.

import { sql } from "@/lib/db";
import type { ParsedAppointment } from "@/lib/mangomint/parse";
import { minutesUntilLocal } from "@/lib/mangomint/staffApi";
import { emailYeva, taskForYeva } from "@/lib/yeva";

let ready: Promise<unknown> | null = null;
function ensureSchema() {
  if (!ready) {
    ready = sql`CREATE TABLE IF NOT EXISTS slot_events (appointment_id text NOT NULL, kind text NOT NULL, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (appointment_id, kind))`.catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

/** Pure: what to do for this event. */
export function slotAction(kind: string, minsUntil: number | null): "slot_open" | "no_show_fee" | null {
  if (kind === "no_show") return "no_show_fee";
  if ((kind === "canceled" || kind === "late_canceled") && minsUntil !== null && minsUntil > 30 && minsUntil < 24 * 60) return "slot_open";
  return null;
}

function nice(date: string, time: string): string {
  const [h, m] = time.split(":").map(Number);
  const d = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  return `${d} at ${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** Never throws. */
export async function onSlotEvent(kind: string, p: ParsedAppointment): Promise<void> {
  try {
    if (!p.appointmentId || !p.date || !p.time) return;
    const mins = minutesUntilLocal(`${p.date}T${p.time}`);
    const action = slotAction(kind, mins);
    if (!action) return;
    await ensureSchema();
    const claimed = (await sql`INSERT INTO slot_events (appointment_id, kind) VALUES (${p.appointmentId}, ${action}) ON CONFLICT DO NOTHING RETURNING kind`) as unknown[];
    if (!claimed.length) return;
    const name = `${p.firstName ?? ""} ${p.lastName ?? ""}`.trim() || "A client";
    const service = p.services.join(", ") || "an appointment";
    const staff = p.staff.join(", ") || "the provider";
    const when = nice(p.date, p.time);
    if (action === "slot_open") {
      await emailYeva(
        `Slot opened: ${staff}, ${when}`,
        `${name} just cancelled ${service} with ${staff} on ${when} (less than 24 hours away).\n\n` +
          `Ideas to fill it today:\n` +
          `1. Check the Mangomint waitlist for that day.\n` +
          `2. Post the open time in Instagram stories.\n` +
          `3. Message clients who asked for an earlier time or went quiet recently.\n`,
      );
    } else {
      await taskForYeva({
        phone: p.phoneDigits || null,
        title: `Charge no-show fee: ${name}`,
        body:
          `${name} was marked a no-show for ${service} with ${staff} on ${when}.\n` +
          `Per Kami's policy, charge the no-show fee to the card on file in Mangomint. If there is no card, note it on the client.\n` +
          `The rebook texts go out automatically from Mangomint, no need to send one.`,
        dueInMins: 60,
      });
    }
    console.log("[slot-events]", action, p.appointmentId);
  } catch (err) {
    console.error("[slot-events] failed", err);
  }
}
