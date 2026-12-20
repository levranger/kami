import { NextResponse } from "next/server";
import { sweepUnconfirmed } from "@/lib/mangomint/expressPending";

// Runs the unconfirmed-hold flow (quiet renewals, day-after nudge, 2-day confirm ask,
// day-before call list for Yeva) several times a day via Vercel Cron.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const keys = [process.env.CRON_SECRET, process.env.MORNING_BRIEF_KEY].filter(Boolean);
  if (!keys.some((k) => auth === `Bearer ${k}`)) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    const acted = await sweepUnconfirmed();
    return NextResponse.json({ ok: true, acted });
  } catch (err) {
    console.error("[cron-express] failed", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
