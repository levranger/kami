import { sql } from "@/lib/db";
import { alertLev } from "@/lib/alerts";
import { createTask, getMessages, listRecentConversations, type GhlMessage } from "@/lib/ghl/client";
import { findClientByPhone, hasRecentAppointment } from "@/lib/mangomint/staffApi";

// Safety net for bookings that silently never happened (Angie Casanova, Dec 15):
// a client picked a time and sent a phone number in the DMs, but no booking exists.
// Runs at most once an hour (piggybacks on Mangomint webhooks). For each miss it
// creates a GHL task for Yeva and emails Lev, once per contact.

const YEVA_USER_ID = process.env.MORNING_BRIEF_ASSIGNEE ?? "NHvoFD7uCvjGoEiAUrQI";
const LOOKBACK_HOURS = 36;
const GRACE_MINUTES = 20; // give Mia / the client time to finish before calling it a miss

let ready: Promise<unknown> | null = null;
function ensureSchema() {
  if (!ready) {
    ready = (async () => {
      await sql`CREATE TABLE IF NOT EXISTS missed_booking_flags (contact_id text PRIMARY KEY, flagged_at timestamptz NOT NULL DEFAULT now(), phone_tail text)`;
      await sql`CREATE TABLE IF NOT EXISTS job_runs (job text PRIMARY KEY, last_run timestamptz NOT NULL)`;
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

const PHONE = /(?:\+?1[\s.-]?)?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})\b/;
const TIME_OFFER = /\b\d{1,2}(:\d{2})?\s?(AM|PM)\b/i;

/** Pure logic, exported for tests: returns the phone the client sent if this thread looks like a picked time + phone. */
export function findPhoneAfterTimeOffer(msgs: GhlMessage[], nowMs = Date.now()): string | null {
  const since = nowMs - LOOKBACK_HOURS * 3600 * 1000;
  const graceCut = nowMs - GRACE_MINUTES * 60 * 1000;
  let offeredTime = false;
  for (const m of msgs) {
    const t = m.dateAdded ? Date.parse(m.dateAdded) : 0;
    if (m.direction === "outbound" && TIME_OFFER.test(m.body ?? "")) offeredTime = true;
    if (m.direction === "inbound" && offeredTime && t >= since && t <= graceCut) {
      const hit = (m.body ?? "").match(PHONE);
      if (hit) return `${hit[1]}${hit[2]}${hit[3]}`;
    }
  }
  return null;
}

async function claimHourlyRun(): Promise<boolean> {
  const r = (await sql`
    INSERT INTO job_runs (job, last_run) VALUES ('missed-bookings', now())
    ON CONFLICT (job) DO UPDATE SET last_run = now()
    WHERE job_runs.last_run < now() - interval '55 minutes'
    RETURNING job
  `) as unknown[];
  return r.length > 0;
}

export async function checkMissedBookings(opts: { force?: boolean } = {}): Promise<{ checked: number; missed: string[] }> {
  await ensureSchema();
  if (!opts.force && !(await claimHourlyRun())) return { checked: 0, missed: [] };
  const convs = await listRecentConversations(Date.now() - LOOKBACK_HOURS * 3600 * 1000, 120);
  const social = convs.filter((c) => /INSTAGRAM|FACEBOOK|MESSENGER/i.test(c.lastMessageType ?? ""));
  const missed: string[] = [];
  for (const c of social) {
    try {
      const flagged = (await sql`SELECT 1 FROM missed_booking_flags WHERE contact_id = ${c.contactId}`) as unknown[];
      if (flagged.length) continue;
      const msgs = await getMessages(c.id, 40);
      const phone = findPhoneAfterTimeOffer(msgs);
      if (!phone) continue;
      // Booked by Mia's Express Booking?
      const tracked = (await sql`SELECT 1 FROM express_pending WHERE contact_id = ${c.contactId} AND created_at > now() - interval '4 days'`) as unknown[];
      if (tracked.length) continue;
      // Booked any other way (by hand, online)?
      const clientId = await findClientByPhone(phone);
      if (clientId && (await hasRecentAppointment(clientId))) continue;

      await sql`INSERT INTO missed_booking_flags (contact_id, phone_tail) VALUES (${c.contactId}, ${phone.slice(-4)}) ON CONFLICT DO NOTHING`;
      const name = c.fullName || c.contactName || "Client";
      missed.push(name);
      await createTask(c.contactId, {
        title: `Possibly missed booking: ${name}`,
        body: `${name} picked a time and sent a phone number in the DMs, but there is no appointment for them in Mangomint. Please read the chat, book the time they picked and message them.`,
        dueDate: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        assignedTo: YEVA_USER_ID,
      }).catch((err) => console.error("[missed-bookings] task failed", err));
      await alertLev(
        `missed-booking:${c.contactId}`,
        `Possible missed booking: ${name}`,
        `${name} picked a time and sent a phone number (ending ${phone.slice(-4)}) in the DMs, but no appointment exists in Mangomint. Yeva has a GHL task. Check the chat in GHL Conversations.`,
        { force: true },
      );
    } catch (err) {
      console.error("[missed-bookings] check failed for a conversation", err);
    }
  }
  console.log("[missed-bookings] done", JSON.stringify({ checked: social.length, missed: missed.length }));
  return { checked: social.length, missed };
}
