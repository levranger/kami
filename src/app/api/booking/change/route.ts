import { NextResponse } from "next/server";
import { changeVisit, liveDeps, type ChangeInput, type Outcome, type Visit } from "@/lib/mangomint/changeVisit";
import { syncTracked } from "@/lib/mangomint/expressPending";
import { createTask } from "@/lib/ghl/client";
import { alertLev } from "@/lib/alerts";

// Called by Mia (GHL) to look up, move or cancel a client's own visit.
// The client must give the phone AND last name on the booking.
// POST /api/booking/change?key=<EXPRESS_BOOKING_SECRET>
// { contactId, action: "lookup" | "move" | "cancel", phone, lastName, currentDate, currentTime, newDate, newTime, reason }
//
// Always answers with the same fields, because GHL maps fields from its test call.
// If it can't be done, Yeva gets a task with everything needed to finish it.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const YEVA_USER_ID = process.env.MORNING_BRIEF_ASSIGNEE ?? "NHvoFD7uCvjGoEiAUrQI";
const FOLLOW_UP_DAYS = 5;
const SERVICE: Record<number, string> = { 42: "Botox", 43: "Daxxify", 44: "New Patient Consultation", 45: "Laser Consultation", 46: "Filler", 53: "Laser hair removal", 58: "Must Have", 82: "All You Need $120" };

const s = (v: unknown) => String(v ?? "").trim();
const when = (local: string) =>
  new Date(`${local.slice(0, 16)}:00Z`).toLocaleString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
const services = (v: Visit) => [...new Set(v.appointmentParts.map((p) => SERVICE[p.serviceId] ?? "treatment"))].join(" + ");
const describe = (v: Visit) => `${services(v)}, ${when(v.startAtLocal)}`;

function reply(outcome: string, done: boolean, message: string, v?: Visit) {
  return NextResponse.json({
    ok: true, done, outcome, message,
    date: v?.startAtLocal.slice(0, 10) ?? "",
    time: v?.startAtLocal.slice(11, 16) ?? "",
    serviceId: v?.appointmentParts[0]?.serviceId ?? 0,
    staffId: v?.appointmentParts[0]?.staffId ?? 0,
  });
}

export async function POST(req: Request) {
  const secret = process.env.EXPRESS_BOOKING_SECRET;
  if (!secret || new URL(req.url).searchParams.get("key") !== secret) return NextResponse.json({ ok: false }, { status: 401 });

  let b: Record<string, unknown>;
  try {
    b = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid json" }, { status: 400 });
  }

  const action = s(b.action).toLowerCase() as ChangeInput["action"];
  if (!["lookup", "move", "cancel"].includes(action)) return reply("bad_request", false, "Use action lookup, move or cancel.");
  const input: ChangeInput = {
    action, phone: s(b.phone), lastName: s(b.lastName),
    currentDate: s(b.currentDate) || undefined, currentTime: s(b.currentTime) || undefined,
    newDate: s(b.newDate) || undefined, newTime: s(b.newTime) || undefined,
  };
  const contactId = s(b.contactId);
  const reason = s(b.reason).slice(0, 300) || "not given";
  if (input.phone.replace(/\D/g, "").length < 10 || !input.lastName) {
    return reply("need_details", false, "Ask for the phone number and last name on the booking, then try again.");
  }

  const task = async (title: string, body: string, dueInHours: number) => {
    if (!contactId) return false;
    try {
      await createTask(contactId, { title, body, dueDate: new Date(Date.now() + dueInHours * 3600 * 1000).toISOString(), assignedTo: YEVA_USER_ID });
      return true;
    } catch (err) {
      console.error("[booking-change] task failed", err);
      return false;
    }
  };
  const wanted = action === "move" ? `Move to ${input.newDate} ${input.newTime}` : "Cancel";
  const toTeam = async (why: string, v?: Visit) => {
    const body = `${wanted}${v ? `: ${describe(v)}` : ""}\nLast name ${input.lastName}, phone ${input.phone}\nReason: ${reason}\nMia couldn't do it because ${why}. Please do it in Mangomint and reply to the client.`;
    const ok = await task(`${action === "move" ? "Move" : "Cancel"} visit: ${input.lastName}`, body, 1);
    if (!ok) await alertLev("change-task-failed", "A client asked to move or cancel and Yeva's task failed", body, { force: true });
    return reply("team", false, "NOT done yet. Tell the client the team will confirm the change here shortly. Do not say it is moved or canceled.", v);
  };

  let r: Outcome;
  try {
    r = await changeVisit(input, liveDeps);
  } catch (err) {
    console.error("[booking-change] failed", action, err);
    if (action === "lookup") return reply("unavailable", false, "The lookup is not working right now. Hand off to the team.");
    await alertLev("booking-change-failed", `Mia couldn't ${action} a visit`, `Mangomint refused or didn't answer. Yeva got a task to do it by hand.\n\nError: ${String(err).slice(0, 400)}`);
    return toTeam("Mangomint returned an error");
  }
  console.log("[booking-change]", JSON.stringify({ action, outcome: r.outcome }));

  switch (r.outcome) {
    case "found":
      return reply("found", true, `Upcoming: ${r.visits.map(describe).join("; ")}.`, r.visits[0]);
    case "choose":
      return reply("choose", false, `Nothing was changed. Ask which visit they mean: ${r.visits.map(describe).join("; ")}.`);
    case "not_found":
      return reply("not_found", false, "Nothing was changed. No upcoming visit matches that phone and last name. Ask them to check both once. If it still doesn't match, hand off.");
    case "bad_time":
      return reply("bad_time", false, "Nothing was changed. The new date or time is missing or in the past. Check availability and offer a time first.");
    case "slot_taken":
      return reply("slot_taken", false, "Nothing was changed. That time is not open. Check availability and offer two other times.");
    case "team":
      return toTeam(r.why, r.visit);
    case "moved": {
      await syncTracked(String(r.visit.id), { movedTo: r.to }).catch((err) => console.error("[booking-change] tracking failed", err));
      if (r.priceChanged) {
        await task(`Check price after move: ${input.lastName}`, `Mia moved this visit from ${when(r.from)} to ${when(r.to)} and the price may have changed in Mangomint. Please check it against the change history.`, 12);
      }
      return reply("moved", true, `Done. The visit is now ${describe({ ...r.visit, startAtLocal: r.to })}. Tell the client the new day and time.`, { ...r.visit, startAtLocal: r.to });
    }
    case "canceled": {
      await syncTracked(String(r.visit.id), { canceled: true }).catch((err) => console.error("[booking-change] tracking failed", err));
      await task(`Win back: ${input.lastName} canceled`, `Canceled ${describe(r.visit)}.\nReason: ${reason}\nPhone ${input.phone}\nMia already offered to move it once. Send a friendly message and offer a new time. Skip this if they have rebooked.`, FOLLOW_UP_DAYS * 24);
      return reply("canceled", true, "Done. The visit is canceled with no fee. Tell the client it's canceled and they're welcome back any time.", r.visit);
    }
  }
}
