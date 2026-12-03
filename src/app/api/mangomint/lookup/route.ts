import { NextResponse } from "next/server";
import { findUpcoming } from "@/lib/mangomint/store";

// Lookup used by the GoHighLevel AI agent (Mia) to see a client's upcoming
// appointment. Requires the shared key AND a matching phone + last name.
//
// POST /api/mangomint/lookup
// Header: Authorization: Bearer <MIA_LOOKUP_KEY>
// Body:   { "phone": "786 555 1234", "last_name": "Villamizar" }

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const expected = process.env.MIA_LOOKUP_KEY;
  const auth = req.headers.get("authorization") ?? "";
  if (!expected || auth !== `Bearer ${expected}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let body: { phone?: string; last_name?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid json" }, { status: 400 });
  }

  const phone = String(body.phone ?? "");
  const lastName = String(body.last_name ?? "");
  if (!phone || !lastName) {
    return NextResponse.json({
      ok: true,
      found: false,
      message: "Ask the client for the phone number and last name used for the booking.",
    });
  }

  try {
    const appointments = await findUpcoming(phone, lastName);
    if (appointments.length === 0) {
      return NextResponse.json({
        ok: true,
        found: false,
        message: "No upcoming appointment matches this phone and last name. Do not guess; hand off to the team.",
      });
    }
    return NextResponse.json({ ok: true, found: true, appointments });
  } catch (err) {
    console.error("[mangomint-lookup] failed", err);
    return NextResponse.json({ ok: false, found: false, message: "Lookup unavailable; hand off to the team." });
  }
}
