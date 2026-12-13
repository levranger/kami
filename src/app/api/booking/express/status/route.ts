import { NextResponse } from "next/server";
import { latestForContact, debugRowsForContact } from "@/lib/mangomint/expressPending";

// Mia (GHL) asks whether a client's Express Booking was confirmed.
// GET /api/booking/express/status?contactId=<GHL contact id>
// Returns only the status, service and time of that contact's latest Express Booking
// (no names, phones or card data), so it needs no secret.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const contactId = new URL(req.url).searchParams.get("contactId") ?? "";
  // Always return every field so GHL maps them all (it maps keys from its test call).
  const none = { found: false, confirmed: false, status: "none", service: "", date: "", time: "" };
  if (!/^[A-Za-z0-9]{10,40}$/.test(contactId)) return NextResponse.json(none);
  if (new URL(req.url).searchParams.get("debug") === "1") return NextResponse.json(await debugRowsForContact(contactId));
  try {
    const r = await latestForContact(contactId);
    if (!r) return NextResponse.json(none);
    const [date, time] = r.appt_local.split("T");
    return NextResponse.json({ found: true, confirmed: r.status === "confirmed", status: r.status, service: r.service, date, time });
  } catch (err) {
    console.error("[express-status] failed", err);
    return NextResponse.json({ ...none, status: "unavailable" });
  }
}
