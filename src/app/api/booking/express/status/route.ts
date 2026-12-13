import { NextResponse } from "next/server";
import { latestForContact } from "@/lib/mangomint/expressPending";

// Mia (GHL) asks whether a client's Express Booking was confirmed.
// GET /api/booking/express/status?contactId=<GHL contact id>
// Returns only the status, service and time of that contact's latest Express Booking
// (no names, phones or card data), so it needs no secret.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const contactId = new URL(req.url).searchParams.get("contactId") ?? "";
  if (!/^[A-Za-z0-9]{10,40}$/.test(contactId)) return NextResponse.json({ found: false });
  try {
    const r = await latestForContact(contactId);
    if (!r) return NextResponse.json({ found: false });
    const [date, time] = r.appt_local.split("T");
    return NextResponse.json({ found: true, confirmed: r.status === "confirmed", status: r.status, service: r.service, date, time });
  } catch (err) {
    console.error("[express-status] failed", err);
    return NextResponse.json({ found: false, error: "unavailable" });
  }
}
