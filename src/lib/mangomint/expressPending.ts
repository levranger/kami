import { sql } from "@/lib/db";
import { createTask } from "@/lib/ghl/client";

// Tracks appointments Mia created with Express Booking until the client
// completes them (adds a card in Mangomint's link). Mangomint has no
// "express booking completed" webhook, so we watch "appointment updated"
// events for a change in the finalization fields, and remind Yeva with a GHL
// task when a booking is still unconfirmed after a few hours.

const REMIND_AFTER_HOURS = Number(process.env.EXPRESS_REMIND_AFTER_HOURS ?? 3);
const DEADLINE_HOURS = 24; // Mangomint auto-cancels unconfirmed bookings after this
const YEVA_USER_ID = process.env.MORNING_BRIEF_ASSIGNEE ?? "NHvoFD7uCvjGoEiAUrQI";

// Field names that describe Express Booking state ("pending completion").
const FINAL_KEY = /final|pending|complet|confirm|cardonfile|deadline/i;

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);

let ready: Promise<unknown> | null = null;
function ensureSchema() {
  if (!ready) {
    ready = sql`
      CREATE TABLE IF NOT EXISTS express_pending (
        appointment_id text PRIMARY KEY,
        contact_id text,
        first_name text,
        service text,
        appt_local text,
        created_at timestamptz NOT NULL DEFAULT now(),
        status text NOT NULL DEFAULT 'pending',
        status_at timestamptz,
        reminded_at timestamptz,
        signals jsonb
      )
    `.catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

/** Collects finalization-related fields (name -> value) up to 2 levels deep. Values are flags, dates or statuses, never personal data. */
export function finalizationSignals(appt: unknown, depth = 0, prefix = ""): Record<string, unknown> {
  const o = obj(appt);
  const out: Record<string, unknown> = {};
  if (!o || depth > 2) return out;
  for (const [k, v] of Object.entries(o)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (FINAL_KEY.test(k) && (v === null || ["boolean", "number", "string"].includes(typeof v))) out[path] = v;
    else if (obj(v)) Object.assign(out, finalizationSignals(v, depth + 1, path));
  }
  return out;
}

/** Decides from the after state (and before state) whether the client completed Express Booking. */
export function looksConfirmed(after: Record<string, unknown>, before: Record<string, unknown>): boolean | null {
  let verdict: boolean | null = null;
  for (const [k, v] of Object.entries(after)) {
    const name = k.split(".").pop()!.toLowerCase();
    const changed = JSON.stringify(before[k]) !== JSON.stringify(v);
    const pendingish = /pending|requir|needs|awaiting/.test(name) && !/settings/.test(k.toLowerCase());
    const doneish = /(finaliz|complet|confirm)(ed|edat|edon|at)?$/.test(name) || /^is(finaliz|complet|confirm)/.test(name);
    if (pendingish && typeof v === "boolean") verdict = !v;
    else if (pendingish && v === null && changed) verdict = true;
    else if (doneish && (v === true || (typeof v === "string" && v.length > 0 && changed))) verdict = true;
    else if (/status$/.test(name) && typeof v === "string") {
      if (/pending|awaiting|unfinal|incomplete/i.test(v)) verdict = false;
      else if (changed && /confirm|final|complete|booked|scheduled/i.test(v)) verdict = true;
    }
  }
  return verdict;
}

export async function trackExpressBooking(input: {
  appointmentId: string;
  contactId: string | null;
  firstName: string;
  service: string;
  apptLocal: string;
  appointment: unknown;
}) {
  await ensureSchema();
  const signals = finalizationSignals(input.appointment);
  console.log("[express-pending] tracking", JSON.stringify({ appointmentId: input.appointmentId, signals }));
  await sql`
    INSERT INTO express_pending (appointment_id, contact_id, first_name, service, appt_local, signals)
    VALUES (${input.appointmentId}, ${input.contactId}, ${input.firstName}, ${input.service}, ${input.apptLocal}, ${JSON.stringify({ created: signals })})
    ON CONFLICT (appointment_id) DO NOTHING
  `;
}

/** Called for every Mangomint webhook. Updates tracked Express Bookings. */
export async function onMangomintWebhook(payload: unknown) {
  const root = obj(payload) ?? {};
  const cur = obj(root.appointment);
  const prev = obj(root.prevAppointment);
  const id = cur?.id ?? prev?.id;
  if (id === undefined || id === null) return;
  await ensureSchema();
  const rows = (await sql`SELECT status FROM express_pending WHERE appointment_id = ${String(id)}`) as { status: string }[];
  if (!rows[0] || rows[0].status !== "pending") return;

  const type = String(root.webhookType ?? root.eventType ?? "").toLowerCase();
  // Mangomint sends no webhook when a staff Express Booking is created (still pending);
  // "Appointment created" arrives only once the client completes it (card added).
  if (type.includes("create")) {
    await sql`UPDATE express_pending SET status = 'confirmed', status_at = now() WHERE appointment_id = ${String(id)}`;
    console.log("[express-pending] confirmed", id);
    return;
  }
  if (type.includes("delete")) {
    await sql`UPDATE express_pending SET status = 'canceled', status_at = now() WHERE appointment_id = ${String(id)}`;
    console.log("[express-pending] canceled", id);
    return;
  }
  const after = finalizationSignals(cur);
  const before = finalizationSignals(prev);
  const verdict = looksConfirmed(after, before);
  // Log only the finalization fields so we can see exactly what Mangomint changes.
  console.log("[express-pending] update", JSON.stringify({ appointmentId: id, type, before, after, verdict }));
  await sql`
    UPDATE express_pending
    SET signals = coalesce(signals, '{}'::jsonb) || ${JSON.stringify({ [`update_${Date.now()}`]: { before, after, verdict } })}::jsonb,
        status = CASE WHEN ${verdict === true} THEN 'confirmed' ELSE status END,
        status_at = CASE WHEN ${verdict === true} THEN now() ELSE status_at END
    WHERE appointment_id = ${String(id)}
  `;
}

/** Creates a task for Yeva for each Express Booking still unconfirmed after REMIND_AFTER_HOURS. Safe to call often. */
export async function sweepUnconfirmed(): Promise<number> {
  await ensureSchema();
  // Catch confirmations whose webhook arrived before this logic existed (or raced the insert).
  await sql`
    UPDATE express_pending ep SET status = 'confirmed', status_at = now()
    WHERE ep.status = 'pending' AND EXISTS (
      SELECT 1 FROM mangomint_events e
      WHERE e.event_type ILIKE '%creat%'
        AND e.payload->'appointment'->>'id' = ep.appointment_id
        AND e.received_at >= ep.created_at - interval '1 minute'
    )
  `.catch((err) => console.error("[express-pending] backfill failed", err));
  const due = (await sql`
    UPDATE express_pending SET reminded_at = now()
    WHERE status = 'pending' AND reminded_at IS NULL
      AND created_at < now() - make_interval(hours => ${REMIND_AFTER_HOURS})
      AND created_at > now() - make_interval(hours => ${DEADLINE_HOURS})
    RETURNING appointment_id, contact_id, first_name, service, appt_local, created_at
  `) as { appointment_id: string; contact_id: string | null; first_name: string; service: string; appt_local: string; created_at: string }[];

  for (const r of due) {
    if (!r.contact_id) continue;
    const cancelAt = new Date(new Date(r.created_at).getTime() + DEADLINE_HOURS * 3600_000);
    const cancelText = cancelAt.toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit" });
    try {
      await createTask(r.contact_id, {
        title: `Express Booking not confirmed: ${r.first_name}`,
        body:
          `${r.first_name} was booked by Mia for ${r.service} on ${r.appt_local.replace("T", " at ")} but hasn't added a card in Mangomint's link yet.\n` +
          `Mangomint will cancel it automatically around ${cancelText} if it stays unconfirmed.\n` +
          `Please send a friendly nudge in the DM (or resend the link from the appointment in Mangomint).`,
        dueDate: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        assignedTo: YEVA_USER_ID,
      });
      console.log("[express-pending] reminder task", r.appointment_id);
    } catch (err) {
      console.error("[express-pending] reminder task failed", r.appointment_id, err);
      await sql`UPDATE express_pending SET reminded_at = NULL WHERE appointment_id = ${r.appointment_id}`;
    }
  }
  return due.length;
}

export async function listTracked(limit = 10) {
  await ensureSchema();
  return (await sql`
    SELECT appointment_id, status, created_at, status_at, reminded_at, signals
    FROM express_pending ORDER BY created_at DESC LIMIT ${limit}
  `) as unknown[];
}

/** Latest Express Booking for a GHL contact: used by Mia to answer "did my booking go through?". */
export async function latestForContact(contactId: string) {
  await ensureSchema();
  await sweepUnconfirmed().catch(() => 0);
  const rows = (await sql`
    SELECT status, service, appt_local FROM express_pending
    WHERE contact_id = ${contactId} ORDER BY created_at DESC LIMIT 1
  `) as { status: string; service: string; appt_local: string }[];
  return rows[0] ?? null;
}
