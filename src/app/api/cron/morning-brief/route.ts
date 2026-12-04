import { NextResponse } from "next/server";
import { Resend } from "resend";
import { buildBrief, renderEmail } from "@/lib/followups/brief";

// Morning follow-up brief. Vercel Cron calls this with "Authorization: Bearer <CRON_SECRET>".
// Manual run: GET /api/cron/morning-brief?dry=1 with the same header returns the list
// without creating tasks or sending email.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const keys = [process.env.CRON_SECRET, process.env.MORNING_BRIEF_KEY].filter(Boolean);
  if (!keys.some((k) => auth === `Bearer ${k}`)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const url = new URL(req.url);
  const dryRun = url.searchParams.get("dry") === "1";
  if (!dryRun && process.env.MORNING_BRIEF_ENABLED !== "true") {
    return NextResponse.json({ ok: true, skipped: "MORNING_BRIEF_ENABLED is not true" });
  }

  try {
    const brief = await buildBrief({ dryRun });
    const email = renderEmail(brief);
    let emailed = false;
    if (!dryRun && email.count > 0) {
      const to = (process.env.MORNING_BRIEF_TO ?? "Yevapolshkova@gmail.com").split(",").map((s) => s.trim());
      const from = process.env.BOOKING_FROM_EMAIL ?? "bookings@kamiaesthetics.com";
      const r = await new Resend(process.env.RESEND_API_KEY).emails.send({
        from: `Kami Follow ups <${from}>`,
        to,
        subject: email.subject,
        html: email.html,
      });
      emailed = !r.error;
      if (r.error) brief.errors.push(`email: ${JSON.stringify(r.error)}`);
    }
    console.log("[morning-brief]", JSON.stringify({ dryRun, conversations: brief.conversations, reviewed: brief.reviewed, items: brief.items.length, errors: brief.errors.length }));
    return NextResponse.json({ ok: true, dryRun, emailed, subject: email.subject, ...brief });
  } catch (e) {
    console.error("[morning-brief] failed", e);
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
