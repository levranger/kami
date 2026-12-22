import { NextResponse } from "next/server";
import { changeVisit, liveDeps, type ChangeInput, type Outcome, type Visit } from "./changeVisit";
import { syncTracked } from "./expressPending";
import { createTask, getContact } from "@/lib/ghl/client";
import { alertLev } from "@/lib/alerts";

// Answers Mia (GHL) when she looks up, moves or cancels a client's own visit.
// The client gives the phone and last name. If Mangomint has another last name (often their
// Instagram handle), the GHL contact's first name is accepted instead and Yeva is asked to fix it.
// Phone with no name match: only the exact visit date unlocks it.
// { contactId, action: "lookup" | "move" | "cancel", phone, lastName (or last_name),
//   currentDate, currentTime, newDate, newTime, reason }
// If it can't be done, Yeva gets a task with everything needed to finish it.

const YEVA_USER_ID = process.env.MORNING_BRIEF_ASSIGNEE ?? "NHvoFD7uCvjGoEiAUrQI";
const FOLLOW_UP_DAYS = 5;
const SERVICE: Record<number, string> = { 42: "Botox", 43: "Daxxify", 44: "New Patient Consultation", 45: "Laser Consultation", 46: "Filler", 53: "Laser hair removal", 58: "Must Have", 82: "All You Need $120" };

const s = (v: unknown) => String(v ?? "").trim();
const when = (local: string) =>
  new Date(`${local.slice(0, 16)}:00Z`).toLocaleString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
const services = (v: Visit) => [...new Set(v.appointmentParts.map((p) => SERVICE[p.serviceId] ?? "treatment"))].join(" + ");
const describe = (v: Visit) => `${services(v)}, ${when(v.startAtLocal)}`;

function reply(outcome: string, done: boolean, message: string, v?: Visit, all: Visit[] = v ? [v] : []) {
  return NextResponse.json({
    ok: true, done, outcome, message,
    date: v?.startAtLocal.slice(0, 10) ?? "",
    time: v?.startAtLocal.slice(11, 16) ?? "",
    serviceId: v?.appointmentParts[0]?.serviceId ?? 0,
    staffId: v?.appointmentParts[0]?.staffId ?? 0,
    // Machine-readable list, so Mia can check availability for the right service and provider.
    visits: all.map((x) => `${x.startAtLocal.slice(0, 10)} ${x.startAtLocal.slice(11, 16)} serviceId ${x.appointmentParts[0]?.serviceId} staffId ${x.appointmentParts[0]?.staffId}`).join("; "),
  });
}

/** Runs one lookup, move or cancel and answers with the same fields every time. Callers check the key first. */
export async function handleVisitChange(b: Record<string, unknown>) {
  const action = s(b.action).toLowerCase() as ChangeInput["action"];
  if (!["lookup", "move", "cancel"].includes(action)) return reply("bad_request", false, "Use action lookup, move or cancel.");
  const input: ChangeInput = {
    action, phone: s(b.phone), lastName: s(b.lastName ?? b.last_name),
    currentDate: s(b.currentDate) || undefined, currentTime: s(b.currentTime) || undefined,
    newDate: s(b.newDate) || undefined, newTime: s(b.newTime) || undefined,
  };
  const contactId = s(b.contactId);
  input.firstName = s(b.firstName ?? b.first_name) || undefined;
  if (!input.firstName && contactId) {
    input.firstName = (await getContact(contactId).catch(() => null))?.firstName?.trim() || undefined;
  }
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
  console.log("[booking-change]", JSON.stringify({ action, outcome: r.outcome, matchedBy: r.matchedBy, why: r.outcome === "team" ? r.why : undefined }));

  if (r.onFile && r.outcome !== "verify" && r.outcome !== "not_found") {
    await task(
      `Fix name in Mangomint: ${r.onFile}`,
      `Mangomint has this client as "${r.onFile}", but they gave the last name "${input.lastName}" (phone ${input.phone}). Mia matched them by ${r.matchedBy === "first" ? "phone and first name" : "phone and visit date"}. Please update the name in Mangomint so lookups work next time.`,
      24,
    );
  }

  switch (r.outcome) {
    case "found":
      return reply("found", true, `Upcoming: ${r.visits.map(describe).join("; ")}.`, r.visits[0], r.visits);
    case "choose":
      return reply("choose", false, `Nothing was changed. Ask which visit they mean: ${r.visits.map(describe).join("; ")}.`, undefined, r.visits);
    case "verify":
      return reply("verify", false, input.currentDate
        ? "Nothing was changed. The name and date don't match the booking for this phone. Ask them to check the date once. If it still doesn't match, hand off."
        : "Nothing was changed. There is a booking under this phone, but under a different name. Do not share any details. Ask the client the date of their appointment, then call again with currentDate.");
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
      if (r.late) {
        // Lev, Dec 22 2026: inside 24 hours Mia first offers a free move within 7 days; if they still cancel, the late fee applies.
        await task(
          `Charge late cancel fee: ${input.lastName}`,
          `Canceled by DM less than 24 hours before: ${describe(r.visit)}.\nReason: ${reason}\nPhone ${input.phone}\nMia offered a free move within 7 days and they declined, so it is saved in Mangomint as a Late Cancellation. Per Kami's policy, charge the late cancellation fee to the card on file. If there is no card, note it on the client.`,
          1,
        );
        return reply("canceled", true, "Done. The visit is canceled. It was less than 24 hours away, so it is saved as a late cancellation and Kami's late cancellation fee applies per the policy they accepted. Tell the client kindly that it's canceled, that the late cancellation fee applies since it was within 24 hours, and that they're welcome back any time. Do not give an amount.", r.visit);
      }
      await task(`Win back: ${input.lastName} canceled`, `Canceled ${describe(r.visit)}.\nReason: ${reason}\nPhone ${input.phone}\nMia already offered to move it once. Send a friendly message and offer a new time. Skip this if they have rebooked.`, FOLLOW_UP_DAYS * 24);
      return reply("canceled", true, "Done. The visit is canceled with no fee. Tell the client it's canceled and they're welcome back any time.", r.visit);
    }
  }
}
