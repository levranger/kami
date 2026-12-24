import { NextResponse } from "next/server";
import { expressAudit, upcomingUnconfirmed } from "@/lib/mangomint/expressPending";
import { capiEnabled, metaEventStats } from "@/lib/meta/capi";

// Read-only numbers for the no-expiry experiment (see ops/mia/EXPERIMENT-no-expiry.md).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const keys = [process.env.CRON_SECRET, process.env.MORNING_BRIEF_KEY].filter(Boolean);
  if (!keys.some((k) => auth === `Bearer ${k}`)) return NextResponse.json({ ok: false }, { status: 401 });
  const since = new URL(req.url).searchParams.get("since") ?? "2026-12-20";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(since)) return NextResponse.json({ ok: false, error: "since must be YYYY-MM-DD" }, { status: 400 });
  const [audit, upcoming, meta] = await Promise.all([expressAudit(since), upcomingUnconfirmed(48), metaEventStats(7).catch(() => [])]);
  return NextResponse.json({ ok: true, audit, upcomingUnconfirmed48h: upcoming, metaCapi: { enabled: capiEnabled(), last7d: meta } });
}
