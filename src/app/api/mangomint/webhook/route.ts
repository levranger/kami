import { NextResponse } from "next/server";
import { parseMangomintEvent } from "@/lib/mangomint/parse";
import { logEvent, upsertAppointment } from "@/lib/mangomint/store";

// Receives Mangomint webhooks (appointment created/updated/deleted, sale
// completed), stores them, and forwards the raw event to GoHighLevel.
// Mangomint URL: https://kamiaesthetics.com/api/mangomint/webhook?key=<MANGOMINT_WEBHOOK_SECRET>

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function forwardToGHL(raw: string) {
  const url = process.env.GHL_WEBHOOK_URL;
  if (!url) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: raw,
      signal: controller.signal,
    });
    if (!res.ok) console.error("[mangomint-webhook] GHL responded", res.status);
  } catch (err) {
    console.error("[mangomint-webhook] GHL forward failed", err);
  } finally {
    clearTimeout(timer);
  }
}

// Field names and types only, plus values for date/time-like keys (no personal data).
function describe(v: unknown, depth = 0): unknown {
  if (Array.isArray(v)) return v.length ? [describe(v[0], depth + 1)] : [];
  if (!v || typeof v !== "object" || depth > 3) return typeof v;
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    out[k] = /date|time|start|end|duration/i.test(k) && (typeof val === "string" || typeof val === "number")
      ? val
      : describe(val, depth + 1);
  }
  return out;
}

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
  console.log("[mangomint-webhook] received", JSON.stringify({
    eventType: parsed.eventType,
    appointmentId: parsed.appointmentId,
    hasPhone: Boolean(parsed.phoneDigits),
    hasLastName: Boolean(parsed.lastName),
    date: parsed.date,
    topKeys: payload && typeof payload === "object" ? Object.keys(payload as object).slice(0, 15) : [],
    shape: describe((payload as Record<string, unknown>)?.appointment),
  }));

  // Storage and forwarding are independent: a failure in one never blocks the other.
  const results = await Promise.allSettled([
    logEvent(parsed.eventType, payload).then(() => upsertAppointment(parsed, payload)),
    forwardToGHL(raw),
  ]);
  if (results[0].status === "rejected") console.error("[mangomint-webhook] store failed", results[0].reason);
  else console.log("[mangomint-webhook] stored", parsed.appointmentId);

  // Always 200 so Mangomint doesn't retry endlessly; errors are in the logs.
  return NextResponse.json({ ok: true });
}
