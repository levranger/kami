import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { alertLev } from "@/lib/alerts";
import { pingGhl } from "@/lib/ghl/client";
import { findClientByPhone, sessionAgeDays } from "@/lib/mangomint/staffApi";
import { checkMissedBookings } from "@/lib/missedBookings";
import { sweepUnconfirmed } from "@/lib/mangomint/expressPending";

// Daily health check for the booking automation (Vercel Cron, "Authorization: Bearer <CRON_SECRET>").
// Emails Lev when something is broken or about to break, BEFORE a client hits it:
// - GHL API token rejected (Mia's actions and our DMs stop)
// - Mangomint read fails (session expired, 2FA asked, or their API changed)
// - Mangomint session getting old (~90 day cookie): reminder to renew with Yeva
// - No Mangomint webhooks for 2 days (confirmations and the "all set" DM stop)
// ?test=1 sends one test alert email regardless of results.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const SESSION_WARN_DAYS = Number(process.env.MANGOMINT_SESSION_WARN_DAYS ?? 75);
const KAMI_PHONE = "9544697153";

export async function GET(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const keys = [process.env.CRON_SECRET, process.env.MORNING_BRIEF_KEY].filter(Boolean);
  if (!keys.some((k) => auth === `Bearer ${k}`)) return NextResponse.json({ ok: false }, { status: 401 });

  const results: Record<string, string> = {};
  const problems: string[] = [];

  try {
    await pingGhl();
    results.ghl = "ok";
  } catch (err) {
    results.ghl = "failed";
    problems.push(`GoHighLevel API token rejected or GHL down. Mia's booking actions and our DMs will fail. Check the Private Integration token in GHL Settings and update GHL_API_TOKEN in Vercel.\nError: ${String(err).slice(0, 300)}`);
  }

  try {
    await findClientByPhone(KAMI_PHONE);
    results.mangomint = "ok";
  } catch (err) {
    results.mangomint = "failed";
    problems.push(`Mangomint read failed. Express Booking will fail and every booking falls back to Yeva by hand. Usually the sign-in expired or Mangomint asked for a 2FA code (renew with Yeva). If the sign-in works, Mangomint may have changed their API.\nError: ${String(err).slice(0, 300)}`);
  }

  const age = await sessionAgeDays().catch(() => null);
  results.sessionAgeDays = String(age);

  const last = (await sql`SELECT EXTRACT(EPOCH FROM now() - max(received_at)) / 3600 AS hours FROM mangomint_events`.catch(() => [])) as { hours: number | string | null }[];
  const hours = last[0]?.hours == null ? null : Math.round(Number(last[0].hours));
  results.lastWebhookHoursAgo = String(hours);
  if (hours === null || hours > 48) {
    problems.push(`No Mangomint webhook in ${hours ?? "?"} hours. Booking confirmations and the automatic "you're all set" DM depend on it. Check Mangomint Settings, Webhooks.`);
  }

  // Also run the missed-booking safety net daily, in case no webhook arrived to trigger it.
  const swept = await sweepUnconfirmed().catch((err) => { console.error("[health] express sweep failed", err); return null; });
  const missed = await checkMissedBookings({ force: true }).catch((err) => { console.error("[health] missed-bookings failed", err); return null; });
  results.missedBookingsChecked = String(missed?.checked ?? "failed");
  results.expressSwept = String(swept ?? "failed");

  const test = new URL(req.url).searchParams.get("test") === "1";
  if (problems.length) {
    await alertLev("health-check", `${problems.length} problem${problems.length > 1 ? "s" : ""} found`, problems.join("\n\n"));
  }
  if (age !== null && age >= SESSION_WARN_DAYS && results.mangomint === "ok") {
    await alertLev(
      "mangomint-session-age",
      `Mangomint sign-in is ${age} days old, renew soon`,
      `The server's Mangomint session is ${age} days old and these usually last about 90 days. When it expires the server signs in again by itself, but if Mangomint asks for a 2FA code then, bookings fall back to Yeva until it's renewed.\n\nPick a quiet moment with Yeva (she receives the code by text) to renew it.`,
    );
  }
  if (test) {
    await alertLev("health-test", "Test alert (health check)", `This is a test of the Kami automation alerts. Current status:\n${Object.entries(results).map(([k, v]) => `${k}: ${v}`).join("\n")}`, { force: true });
  }
  return NextResponse.json({ ok: problems.length === 0, results, problems: problems.length });
}
