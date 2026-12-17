import { NextResponse } from "next/server";
import { createExpressBooking, checkConnection } from "@/lib/mangomint/staffApi";
import { createTask } from "@/lib/ghl/client";
import { trackExpressBooking, trackConfirmedBooking, sweepUnconfirmed, listTracked } from "@/lib/mangomint/expressPending";
import { waitUntil } from "@vercel/functions";
import { alertLev } from "@/lib/alerts";

// Called by Mia (GHL) when a client picked a time and gave name + phone.
// Creates the appointment in Mangomint with Express Booking on, so Mangomint
// texts the client to add a card and confirm. If anything fails, Yeva gets a
// GHL task with everything she needs to book it by hand.
// URL: https://kamiaesthetics.com/api/booking/express?key=<EXPRESS_BOOKING_SECRET>

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const YEVA_USER_ID = process.env.MORNING_BRIEF_ASSIGNEE ?? "NHvoFD7uCvjGoEiAUrQI";

// Default lengths when Mia doesn't send one (minutes). Laser 45 matches Mangomint.
const DEFAULT_DURATION: Record<number, number> = { 42: 30, 43: 30, 46: 45, 53: 45, 58: 60, 82: 45 };
const SERVICE_NAME: Record<number, string> = { 42: "Botox", 43: "Daxxify", 44: "New Patient Consultation", 45: "Laser Consultation", 46: "Filler", 53: "Laser hair removal", 58: "Must Have", 82: "All You Need $120" };

type Body = {
  contactId?: string;
  firstName?: string;
  lastName?: string;
  fullName?: string;
  phone?: string;
  serviceId?: number | string;
  staffId?: number | string;
  date?: string; // YYYY-MM-DD
  time?: string; // HH:MM 24h
  durationMins?: number | string;
  notes?: string;
};

// Read-only health check: signs in and looks up a client by phone.
// GET /api/booking/express?key=...&checkPhone=5617229464[&code=<2FA code from Mangomint>]
export const maxDuration = 60;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const secret = process.env.EXPRESS_BOOKING_SECRET;
  if (!secret || url.searchParams.get("key") !== secret) return NextResponse.json({ ok: false }, { status: 401 });
  // ?status=1 lists tracked Express Bookings (ids, status and finalization fields only).
  if (url.searchParams.get("status") === "1") {
    const reminded = await sweepUnconfirmed();
    return NextResponse.json({ ok: true, reminded, tracked: await listTracked() });
  }
  try {
    return NextResponse.json(await checkConnection(url.searchParams.get("checkPhone") ?? "", url.searchParams.get("code") ?? undefined));
  } catch (err) {
    console.error("[express-booking] check failed", err);
    return NextResponse.json({ ok: false, error: String(err).slice(0, 200) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const secret = process.env.EXPRESS_BOOKING_SECRET;
  const key = new URL(req.url).searchParams.get("key");
  if (!secret || key !== secret) {
    console.error("[express-booking] unauthorized POST", JSON.stringify({ hasKey: Boolean(key), keyLength: key?.length ?? 0 }));
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let b: Body;
  try {
    b = (await req.json()) as Body;
    console.log("[express-booking] request", JSON.stringify({ keys: Object.keys(b ?? {}), hasContact: Boolean(b?.contactId), serviceId: b?.serviceId, staffId: b?.staffId, date: b?.date, time: b?.time }));
  } catch {
    return NextResponse.json({ ok: false, error: "invalid json" }, { status: 400 });
  }

  const [first, ...rest] = (b.fullName ?? "").trim().split(/\s+/);
  const firstName = (b.firstName ?? first ?? "").trim();
  const lastName = (b.lastName ?? rest.join(" ")).trim();
  const serviceId = Number(b.serviceId);
  const staffId = Number(b.staffId);
  const phone = String(b.phone ?? "");
  const date = String(b.date ?? "");
  const time = String(b.time ?? "");
  const durationMins = Number(b.durationMins) || DEFAULT_DURATION[serviceId] || 30;
  const valid = firstName && phone.replace(/\D/g, "").length >= 10 && serviceId && staffId && /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(time);

  const summary = `${firstName} ${lastName}`.trim() + `, ${phone}, ${SERVICE_NAME[serviceId] ?? `service ${serviceId}`}, ${date} ${time}, staff ${staffId}`;

  if (valid) {
    try {
      const r = await createExpressBooking({ firstName, lastName, phone, serviceId, staffId, startLocal: `${date}T${time}`, durationMins, notes: b.notes });
      console.log("[express-booking] created", JSON.stringify({ clientId: r.clientId, serviceId, staffId, date, time }));
      const appt = (r.appointment as { appointment?: { id?: unknown } })?.appointment;
      if (r.confirmed && appt?.id !== undefined) {
        // Existing client with a valid card on file: booked and confirmed directly, no link.
        waitUntil(
          trackConfirmedBooking({
            appointmentId: String(appt.id),
            contactId: b.contactId ?? null,
            firstName,
            service: SERVICE_NAME[serviceId] ?? `service ${serviceId}`,
            serviceId,
            staffId,
            apptLocal: `${date}T${time}`,
          }).catch((err) => console.error("[express-booking] confirmed tracking failed", err)),
        );
        return NextResponse.json({ ok: true, created: true, confirmed: true });
      }
      if (appt?.id !== undefined) {
        await trackExpressBooking({
          appointmentId: String(appt.id),
          contactId: b.contactId ?? null,
          firstName,
          service: SERVICE_NAME[serviceId] ?? `service ${serviceId}`,
          serviceId,
          staffId,
          apptLocal: `${date}T${time}`,
          appointment: appt,
        }).catch((err) => console.error("[express-booking] tracking failed", err));
      }
      await sweepUnconfirmed().catch((err) => console.error("[express-booking] sweep failed", err));
      return NextResponse.json({ ok: true, created: true, confirmed: false });
    } catch (err) {
      console.error("[express-booking] failed, falling back to Yeva", err);
      const msg = String(err).slice(0, 400);
      const auth = /\b(401|403)\b|2FA|Login2FARequired|sign-in rejected|GHL_API_TOKEN/i.test(msg);
      await alertLev(
        auth ? "mangomint-auth" : "booking-failed",
        auth ? "Mangomint sign-in broken, Mia can't book" : "Express Booking failed, Mia can't book",
        `Mia tried to book ${SERVICE_NAME[serviceId] ?? `service ${serviceId}`} on ${date} at ${time} and Mangomint refused.\n\n` +
          `What happened to the client: Yeva got a GHL task to book it by hand, and Mia sends the client the booking link.\n\n` +
          (auth
            ? "This looks like the Mangomint session expired or Mangomint asked for a 2FA code. Renew the sign-in with Yeva (she gets the code by text)."
            : "This may be a change on Mangomint's side (their API) or a bad slot. If it repeats, the Express Booking code needs a look.") +
          `\n\nError: ${msg}`,
      );
    }
  } else {
    await alertLev("booking-invalid-input", "Mia sent an incomplete booking", `Mia called Express Booking without a full name, phone, service, staff, date or time. Yeva got a task to book it by hand.\n\nService ${serviceId}, staff ${staffId}, ${date} ${time}. Name given: ${firstName ? "yes" : "no"}.`);
    console.error("[express-booking] invalid input, falling back to Yeva", JSON.stringify({ hasName: !!firstName, serviceId, staffId, date, time }));
  }

  if (b.contactId) {
    try {
      await createTask(b.contactId, {
        title: `Book with Express Booking: ${firstName} ${lastName}`.trim(),
        body: `Mia told this client she'll get a confirmation text. Please create the appointment in Mangomint and turn on "Use Express Booking".\n${summary}${b.notes ? `\nNotes: ${b.notes}` : ""}`,
        dueDate: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        assignedTo: YEVA_USER_ID,
      });
    } catch (err) {
      console.error("[express-booking] fallback task failed", err);
      await alertLev("fallback-task-failed", "Booking failed AND Yeva's task failed", `Express Booking failed and the GHL task for Yeva could not be created either, so nobody was told to book this client by hand. Book it now:\n${summary}\n\nError: ${String(err).slice(0, 300)}`, { force: true });
    }
  }
  return NextResponse.json({ ok: true, created: false, confirmed: false, fallback: "yeva_task" });
}
