import { NextResponse } from "next/server";
import { parseMangomintEvent } from "@/lib/mangomint/parse";
import { logEvent, upsertAppointment } from "@/lib/mangomint/store";
import { classifyMangomintEvent } from "@/lib/mangomint/classify";
import { onMangomintWebhook, sweepUnconfirmed } from "@/lib/mangomint/expressPending";
import { wasCanceledByMia } from "@/lib/mangomint/changeVisit";
import { waitUntil } from "@vercel/functions";
import { checkMissedBookings } from "@/lib/missedBookings";
import { onSlotEvent } from "@/lib/mangomint/slotEvents";
import { flushMetaEvents, onMangomintForMeta } from "@/lib/meta/capi";

// Receives Mangomint webhooks (appointment created/updated/deleted, sale
// completed), stores them, and forwards the raw event to GoHighLevel.
// Mangomint URL: https://kamiaesthetics.com/api/mangomint/webhook?key=<MANGOMINT_WEBHOOK_SECRET>

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function forwardToGHL(body: string) {
  const url = process.env.GHL_WEBHOOK_URL;
  if (!url) return;
  // GHL's inbound webhook is sometimes slow; give it 8s and retry once.
  for (let attempt = 1; attempt <= 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        signal: controller.signal,
      });
      if (res.ok) return;
      console.error("[mangomint-webhook] GHL responded", res.status, "attempt", attempt);
    } catch (err) {
      console.error("[mangomint-webhook] GHL forward failed, attempt", attempt, err);
    } finally {
      clearTimeout(timer);
    }
  }
}

export const maxDuration = 60;

export async function POST(req: Request) {
  const secret = process.env.MANGOMINT_WEBHOOK_SECRET;
  const key = new URL(req.url).searchParams.get("key");
  if (!secret || key !== secret) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const raw = await req.text();
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false, error: "invalid json" }, { status: 400 });
  }

  const parsed = parseMangomintEvent(payload);
  const event = classifyMangomintEvent(payload);
  // Mia's own cancellations already create a follow-up task with the client's reason, so GHL
  // gets a different event name and its "canceled" workflow doesn't add a second task.
  const byMia =
    (event.kind === "canceled" || event.kind === "late_canceled") && parsed.appointmentId
      ? await wasCanceledByMia(parsed.appointmentId).catch(() => false)
      : false;
  const kamiEvent = byMia ? "canceled_by_mia" : event.kind;
  console.log("[mangomint-webhook] received", JSON.stringify({
    eventType: parsed.eventType,
    kind: kamiEvent,
    cancellationType: event.cancellationType,
    oldDateTime: event.oldDateTime,
    newDateTime: event.newDateTime,
    appointmentId: parsed.appointmentId,
    hasPhone: Boolean(parsed.phoneDigits),
    hasLastName: Boolean(parsed.lastName),
    date: parsed.date,
    topKeys: payload && typeof payload === "object" ? Object.keys(payload as object).slice(0, 15) : [],
  }));

  // Storage and forwarding are independent: a failure in one never blocks the other.
  const results = await Promise.allSettled([
    logEvent(parsed.eventType, payload).then(() => upsertAppointment(parsed, payload)),
    // Express Bookings made by Mia: notice when the client completes one, remind Yeva when they don't.
    onMangomintWebhook(payload).then(() => sweepUnconfirmed()),
    // GHL gets the raw event plus our plain-language kind, so workflows can branch on "kamiEvent".
    forwardToGHL(JSON.stringify({ ...(payload as object), kamiEvent, kamiOldDateTime: event.oldDateTime, kamiNewDateTime: event.newDateTime })),
  ]);
  if (results[0].status === "rejected") console.error("[mangomint-webhook] store failed", results[0].reason);
  else console.log("[mangomint-webhook] stored", parsed.appointmentId);
  if (results[1].status === "rejected") console.error("[mangomint-webhook] express tracking failed", results[1].reason);

  // Safety net for DMs where a client picked a time and sent a phone but no booking exists.
  // Runs after the response (at most hourly) so Mangomint never waits on it.
  waitUntil(checkMissedBookings().catch((err) => console.error("[missed-bookings] failed", err)));
  // Late cancellation -> Yeva gets the open slot to refill; no-show -> fee task for Yeva.
  waitUntil(onSlotEvent(event.kind, parsed));
  // Meta Conversions API: confirmed bookings and completed sales only, no treatment data (queued; sent only when enabled).
  waitUntil(onMangomintForMeta(event.kind, payload, parsed).then(() => flushMetaEvents()).catch((err) => console.error("[meta-capi] failed", String(err).slice(0, 300))));

  // Always 200 so Mangomint doesn't retry endlessly; errors are in the logs.
  return NextResponse.json({ ok: true });
}
