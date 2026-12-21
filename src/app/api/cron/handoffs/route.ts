import { NextResponse } from "next/server";
import { auditHandoffs, captureHandoffs } from "@/lib/handoffs";
import { alertLev } from "@/lib/alerts";

// Mia handoff log. Daily cron: ?mode=audit (captures, audits with AI, emails Lev).
// ?mode=capture&days=7 only saves handoffs (used for a backfill). ?send=0 skips the email.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const keys = [process.env.CRON_SECRET, process.env.MORNING_BRIEF_KEY].filter(Boolean);
  if (!keys.some((k) => auth === `Bearer ${k}`)) return NextResponse.json({ ok: false }, { status: 401 });
  const url = new URL(req.url);
  try {
    if (url.searchParams.get("mode") === "capture") {
      const days = Math.min(14, Math.max(1, Number(url.searchParams.get("days") ?? 2)));
      return NextResponse.json({ ok: true, ...(await captureHandoffs(Date.now() - days * 86400_000)) });
    }
    const r = await auditHandoffs({ send: url.searchParams.get("send") !== "0" });
    return NextResponse.json({ ok: true, day: r.day, audited: r.audited, handoffs: r.handoffs, capture: r.capture });
  } catch (err) {
    console.error("[handoffs] failed", err);
    await alertLev("handoff-audit", "Mia handoff audit failed", String(err).slice(0, 500));
    return NextResponse.json({ ok: false, error: String(err).slice(0, 300) }, { status: 500 });
  }
}
