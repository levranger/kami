import { NextResponse } from "next/server";
import { sweepUnconfirmed } from "@/lib/mangomint/expressPending";
import { captureHandoffs } from "@/lib/handoffs";
import { flushMetaEvents } from "@/lib/meta/capi";
import { runCallList } from "@/lib/mangomint/callList";

// Runs the unconfirmed-hold flow (quiet renewals, day-after nudge, 2-day confirm ask,
// day-before call list for Yeva) several times a day via Vercel Cron.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const keys = [process.env.CRON_SECRET, process.env.MORNING_BRIEF_KEY].filter(Boolean);
  if (!keys.some((k) => auth === `Bearer ${k}`)) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    const acted = await sweepUnconfirmed();
    // Everyone else still Unconfirmed the day before goes on Yeva's call list.
    const calls = await runCallList();
    // Also save any new Mia handoffs (see src/lib/handoffs.ts); never blocks the sweep.
    const meta = await flushMetaEvents().catch((err) => { console.error("[cron-express] meta flush failed", String(err).slice(0, 300)); return null; });
    if (meta) console.log("[cron-express] meta", JSON.stringify(meta));
    const handoffs = await captureHandoffs().catch((err) => { console.error("[cron-express] handoff capture failed", err); return null; });
    return NextResponse.json({ ok: true, acted, calls, handoffs });
  } catch (err) {
    console.error("[cron-express] failed", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
