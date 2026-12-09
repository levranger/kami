import { NextResponse } from "next/server";
import { createExpressBooking, checkConnection } from "@/lib/mangomint/staffApi";
import { createTask } from "@/lib/ghl/client";

// Called by Mia (GHL) when a client picked a time and gave name + phone.
// Creates the appointment in Mangomint with Express Booking on, so Mangomint
// texts the client to add a card and confirm. If anything fails, Yeva gets a
// GHL task with everything she needs to book it by hand.
// URL: https://kamiaesthetics.com/api/booking/express?key=<EXPRESS_BOOKING_SECRET>

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const YEVA_USER_ID = process.env.MORNING_BRIEF_ASSIGNEE ?? "NHvoFD7uCvjGoEiAUrQI";

// Default lengths when Mia doesn't send one (minutes). Laser 45 matches Mangomint.
const DEFAULT_DURATION: Record<number, number> = { 42: 30, 43: 30, 46: 45, 53: 45, 58: 60 };
const SERVICE_NAME: Record<number, string> = { 42: "Botox", 43: "Daxxify", 46: "Filler", 53: "Laser hair removal", 58: "Must Have" };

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
export async function GET(req: Request) {
  const url = new URL(req.url);
  const secret = process.env.EXPRESS_BOOKING_SECRET;
  if (!secret || url.searchParams.get("key") !== secret) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    // One-off live test approved by Lev: books a fixed after-hours laser slot for
    // Lev's own client record so Mangomint texts him the Express Booking link.
    if (url.searchParams.get("testBooking") === "lev-2026-12-11") {
      const r = await createExpressBooking({
        firstName: "Lev", lastName: "Polshkov", phone: "5617229464",
        serviceId: 53, staffId: 8, startLocal: "2026-12-11T22:00", durationMins: 45,
        notes: "TEST by Mia automation, cancel me",
      });
      const a = (r.appointment ?? {}) as Record<string, unknown>;
      console.log("[express-booking] test booking", JSON.stringify({ clientId: r.clientId, keys: Object.keys(a).slice(0, 20) }));
      return NextResponse.json({ ok: true, clientId: r.clientId, appointmentKeys: Object.keys(a).slice(0, 20), id: a.id ?? (a.appointment as { id?: unknown } | undefined)?.id ?? null });
    }
    return NextResponse.json(await checkConnection(url.searchParams.get("checkPhone") ?? "", url.searchParams.get("code") ?? undefined));
  } catch (err) {
    console.error("[express-booking] check failed", err);
    return NextResponse.json({ ok: false, error: String(err).slice(0, 200) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const secret = process.env.EXPRESS_BOOKING_SECRET;
  if (!secret || new URL(req.url).searchParams.get("key") !== secret) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let b: Body;
  try {
    b = (await req.json()) as Body;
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
      return NextResponse.json({ ok: true, created: true });
    } catch (err) {
      console.error("[express-booking] failed, falling back to Yeva", err);
    }
  } else {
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
    }
  }
  return NextResponse.json({ ok: true, created: false, fallback: "yeva_task" });
}
