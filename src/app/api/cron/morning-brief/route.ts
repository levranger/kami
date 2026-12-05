import { NextResponse } from "next/server";
import { Resend } from "resend";
import { buildBrief, claimTodaysRun, renderEmail } from "@/lib/followups/brief";
import { createTask, deleteTask } from "@/lib/ghl/client";

const LEV_USER_ID = "wBKqXu9HwO40OhcTCkBM";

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

  // Cleanup of a test task: ?cleanup=<contactId>:<taskId>
  const cleanup = url.searchParams.get("cleanup");
  if (cleanup) {
    const [contactId, taskId] = cleanup.split(":");
    await deleteTask(contactId, taskId);
    return NextResponse.json({ ok: true, deleted: taskId });
  }

  // Test mode: one real task (assigned to Lev, not recorded) + the email to Lev only.
  if (url.searchParams.get("test") === "1") {
    const brief = await buildBrief({ dryRun: true });
    const email = renderEmail(brief);
    const it = brief.items.find((i) => i.kind === "ghosted") ?? brief.items[0];
    let task: unknown = null;
    if (it) {
      const label = it.kind === "waiting_on_us" ? "Waiting on us" : it.kind === "promised_date" ? "Promised to get back" : "Follow up (went quiet)";
      task = await createTask(it.contactId, {
        title: `[TEST] ${label}: ${it.name}`,
        body: `${it.reason}\n\nTheir last message: "${it.lastClientMessage}"\n\nSuggested reply (${it.language}):\n${it.suggestedReply}\n\nTEST task from the morning follow-up brief. Safe to delete.`,
        dueDate: `${it.dueDate}T21:00:00.000Z`,
        assignedTo: LEV_USER_ID,
      });
    }
    const r = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: `Kami Follow ups <${process.env.BOOKING_FROM_EMAIL ?? "bookings@kamiaesthetics.com"}>`,
      to: ["levranger@gmail.com"],
      subject: `[TEST] ${email.subject}`,
      html: email.html,
    });
    return NextResponse.json({ ok: true, test: true, contactId: it?.contactId, name: it?.name, task, emailError: r.error ?? null, emailId: r.data?.id ?? null });
  }
  if (!dryRun && process.env.MORNING_BRIEF_ENABLED !== "true") {
    return NextResponse.json({ ok: true, skipped: "MORNING_BRIEF_ENABLED is not true" });
  }

  // Vercel Cron runs in UTC, so vercel.json schedules two slots (14:45 and 15:45 UTC).
  // Only the one that lands at 10 AM New York time does the work, which keeps the
  // send at 10:45 AM local through daylight saving changes.
  const fromCron = !!process.env.CRON_SECRET && auth === `Bearer ${process.env.CRON_SECRET}`;
  if (fromCron && !dryRun) {
    const nyHour = Number(
      new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(new Date()),
    );
    if (nyHour !== 10) {
      console.log(`[morning-brief] skipped slot, New York hour is ${nyHour}`);
      return NextResponse.json({ ok: true, skipped: `New York hour is ${nyHour}, not 10` });
    }
  }

  try {
    // Vercel Hobby crons fire anywhere inside the scheduled hour, so both slots can land
    // in the 10 AM hour. Claim today's run in the database so only one goes out.
    if (fromCron && !dryRun && !(await claimTodaysRun())) {
      console.log("[morning-brief] already ran today, skipping");
      return NextResponse.json({ ok: true, skipped: "already ran today" });
    }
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
