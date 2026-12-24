// Meta Conversions API for Instagram DM ads (business messaging).
//
// What is sent, and nothing else:
//   - "LeadSubmitted" when a client's appointment is confirmed in Mangomint (business messaging only
//     supports LeadSubmitted and Purchase)
//   - "Purchase" with the dollar amount when a sale is completed
// Each event carries only Kami's Instagram account ID, the client's Instagram-scoped
// user ID (from the GHL contact), the time, and for Purchase the amount.
// NEVER treatment names, service categories, staff, notes or anything from the
// health/consent form. Kami's dataset is "Health & wellness - other" with Core setup.
//
// Events are queued in Postgres always, and only sent when META_CAPI_ENABLED=true and
// the token is set. Meta accepts events up to 7 days old, so the queue lets us switch on
// later without losing the last week.

import { sql } from "@/lib/db";
import { findContactByPhone, getContactAttribution } from "@/lib/ghl/client";

const GRAPH = `https://graph.facebook.com/${process.env.META_GRAPH_VERSION ?? "v21.0"}`;
const MAX_AGE_S = 7 * 24 * 3600 - 3600; // stay safely inside Meta's 7-day window

export type CapiEventName = "LeadSubmitted" | "Purchase";

export function capiEnabled() {
  return process.env.META_CAPI_ENABLED === "true" && !!process.env.META_CAPI_TOKEN && !!process.env.META_DATASET_ID && !!process.env.META_IG_ACCOUNT_ID;
}

let schemaReady: Promise<unknown> | null = null;
function ensureSchema() {
  schemaReady ??= sql`
    CREATE TABLE IF NOT EXISTS meta_events (
      id serial PRIMARY KEY,
      event_id text UNIQUE NOT NULL,
      event_name text NOT NULL,
      event_time timestamptz NOT NULL,
      phone_digits text,
      contact_id text,
      ig_sid text,
      ad_id text,
      value numeric,
      status text NOT NULL DEFAULT 'queued', -- queued | sent | no_igsid | no_contact | expired | error
      attempts int NOT NULL DEFAULT 0,
      last_error text,
      sent_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now()
    )`.catch((e) => { schemaReady = null; throw e; });
  return schemaReady;
}

/** Builds the Meta payload. Pure, so it can be tested; contains no treatment data by construction. */
export function buildEvent(e: { eventId: string; eventName: CapiEventName; eventTime: Date; igSid: string; igAccountId: string; value?: number | null }) {
  const ev: Record<string, unknown> = {
    event_name: e.eventName,
    event_time: Math.floor(e.eventTime.getTime() / 1000),
    event_id: e.eventId,
    action_source: "business_messaging",
    messaging_channel: "instagram",
    user_data: { ig_account_id: e.igAccountId, ig_sid: e.igSid },
  };
  if (e.eventName === "Purchase" && e.value && e.value > 0) ev.custom_data = { currency: "USD", value: Math.round(e.value * 100) / 100 };
  return ev;
}

/** Queue an event from a Mangomint webhook. Idempotent per eventId. */
export async function queueEvent(e: { eventId: string; eventName: CapiEventName; eventTime: Date; phoneDigits: string; value?: number | null }) {
  if (!e.phoneDigits || e.phoneDigits.length < 10) return;
  await ensureSchema();
  await sql`INSERT INTO meta_events (event_id, event_name, event_time, phone_digits, value)
    VALUES (${e.eventId}, ${e.eventName}, ${e.eventTime.toISOString()}, ${e.phoneDigits}, ${e.value ?? null})
    ON CONFLICT (event_id) DO NOTHING`;
}

type Row = { id: number; event_id: string; event_name: CapiEventName; event_time: string; phone_digits: string; contact_id: string | null; ig_sid: string | null; value: string | null; attempts: number };

/** Resolve contacts, then send queued events (when enabled). Safe to call often. */
export async function flushMetaEvents(limit = 50) {
  await ensureSchema();
  await sql`UPDATE meta_events SET status = 'expired' WHERE status = 'queued' AND event_time < now() - make_interval(secs => ${MAX_AGE_S})`;
  const rows = (await sql`SELECT id, event_id, event_name, event_time, phone_digits, contact_id, ig_sid, value, attempts
    FROM meta_events WHERE status = 'queued' AND attempts < 5 ORDER BY event_time LIMIT ${limit}`) as Row[];

  // 1. Find the GHL contact and its Instagram-scoped ID (only clients who came through Instagram DMs have one).
  for (const r of rows) {
    if (r.ig_sid) continue;
    try {
      const contactId = r.contact_id ?? (await findContactByPhone(r.phone_digits));
      if (!contactId) { await sql`UPDATE meta_events SET status = 'no_contact' WHERE id = ${r.id}`; r.ig_sid = null; continue; }
      const a = await getContactAttribution(contactId);
      if (!a.igSid) { await sql`UPDATE meta_events SET status = 'no_igsid', contact_id = ${contactId} WHERE id = ${r.id}`; continue; }
      await sql`UPDATE meta_events SET contact_id = ${contactId}, ig_sid = ${a.igSid}, ad_id = ${a.adId} WHERE id = ${r.id}`;
      r.contact_id = contactId; r.ig_sid = a.igSid;
    } catch (err) {
      await sql`UPDATE meta_events SET attempts = attempts + 1, last_error = ${String(err).slice(0, 300)} WHERE id = ${r.id}`;
    }
  }

  if (!capiEnabled()) return { sent: 0, enabled: false };
  const ready = rows.filter((r) => r.ig_sid);
  if (!ready.length) return { sent: 0, enabled: true };

  const igAccountId = process.env.META_IG_ACCOUNT_ID!;
  const data = ready.map((r) => buildEvent({
    eventId: r.event_id, eventName: r.event_name, eventTime: new Date(r.event_time), igSid: r.ig_sid!, igAccountId,
    value: r.value === null ? null : Number(r.value),
  }));
  const body = new URLSearchParams({ data: JSON.stringify(data), access_token: process.env.META_CAPI_TOKEN! });
  if (process.env.META_CAPI_TEST_CODE) body.set("test_event_code", process.env.META_CAPI_TEST_CODE);
  const ids = ready.map((r) => r.id);
  try {
    const res = await fetch(`${GRAPH}/${process.env.META_DATASET_ID}/events`, { method: "POST", body });
    const text = await res.text();
    if (!res.ok) throw new Error(`${res.status}: ${text.slice(0, 300)}`);
    await sql`UPDATE meta_events SET status = 'sent', sent_at = now(), attempts = attempts + 1, last_error = NULL WHERE id = ANY(${ids})`;
    console.log("[meta-capi] sent", ready.length, text.slice(0, 200));
    return { sent: ready.length, enabled: true };
  } catch (err) {
    // Never log the token: the error text comes from Meta's response body only.
    await sql`UPDATE meta_events SET attempts = attempts + 1, last_error = ${String(err).slice(0, 300)} WHERE id = ANY(${ids})`;
    await sql`UPDATE meta_events SET status = 'error' WHERE id = ANY(${ids}) AND attempts >= 5`;
    console.error("[meta-capi] send failed", String(err).slice(0, 300));
    return { sent: 0, enabled: true, error: true };
  }
}

/** Counts for the morning brief / stats endpoint. */
export async function metaEventStats(days = 7) {
  await ensureSchema();
  return sql`SELECT event_name, status, count(*)::int AS n FROM meta_events
    WHERE created_at > now() - make_interval(days => ${days}) GROUP BY 1, 2 ORDER BY 1, 2`;
}

/** Map a Mangomint webhook to a queued event. Only confirmed bookings and completed sales. */
export async function onMangomintForMeta(kind: string, payload: unknown, p: { appointmentId: string | null; phoneDigits: string; total: string | null }) {
  const root = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
  if (kind === "booked" && p.appointmentId) {
    await queueEvent({ eventId: `sched-${p.appointmentId}`, eventName: "LeadSubmitted", eventTime: new Date(), phoneDigits: p.phoneDigits });
  } else if (kind === "sale_completed") {
    const sale = (root.sale && typeof root.sale === "object" ? root.sale : {}) as Record<string, unknown>;
    const saleId = sale.id ?? root.saleId ?? p.appointmentId;
    const total = Number(sale.total ?? sale.totalPrice ?? p.total ?? 0);
    if (!saleId) { console.log("[meta-capi] sale without id, keys:", Object.keys(root).slice(0, 15)); return; }
    await queueEvent({ eventId: `sale-${saleId}`, eventName: "Purchase", eventTime: new Date(), phoneDigits: p.phoneDigits, value: total > 0 ? total : null });
  }
}
