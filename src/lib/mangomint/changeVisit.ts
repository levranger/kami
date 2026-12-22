// Lets Mia look up, move or cancel a client's own visit in Mangomint, using the same
// requests the staff web app sends (recorded Dec 19, 2026 on a test appointment):
//   move:   POST   /api/v1/appointments/{id}   (the whole appointment again, with new times)
//   cancel: DELETE /api/v1/appointments/{id}   { cancellationType: "NormalCancellation" }
//
// Anything unusual (groups, repeats, two providers, already paid, an unconfirmed hold
// being moved) is refused here and goes to a person.

import { sql } from "@/lib/db";
import { mm } from "./staffApi";
import { slotIsFree } from "./expressPending";

export type Part = {
  serviceId: number;
  staffId: number | null;
  startAtLocal: string;
  durationInMins: number;
  processingTimeDuration: number | null;
  finishingTimeDuration: number | null;
  price?: string | null;
  additionalStaffId: number | null;
  staffRequestedType: string;
  additionalStaffRequestedType: string | null;
  serviceOptionIds: number[];
  resourceIds: number[];
};

export type Visit = {
  id: number;
  startAtLocal: string;
  notes: string | null;
  locationId: number;
  client: { id: number };
  appointmentParts: Part[];
  totalPrice?: string | null;
  updatedAt: string | null;
  cancelledAt: string | null;
  cancellationType?: string | null;
  finalizeDeadlineAt: string | null;
  finalizedAt: string | null;
  repeatInfo: unknown;
  appointmentGroupId: unknown;
  saleId: unknown;
  fileAttachments?: { id: number }[];
};

/** Everything that touches the outside world, so tests can replace it. */
/** A Mangomint client whose phone matches the one the client gave. */
export type Candidate = { id: number; firstName: string; lastName: string };

export type Deps = {
  clientIds(phone: string): Promise<Candidate[]>;
  upcoming(clientId: number): Promise<Visit[]>;
  getVisit(id: number): Promise<Visit>;
  saveMove(id: number, body: unknown): Promise<unknown>;
  cancel(id: number, late: boolean): Promise<unknown>;
  isFree(serviceId: number, staffId: number, local: string): Promise<boolean | null>;
  markCanceling(id: number, on: boolean): Promise<void>;
  now(): string; // Miami local, "2026-12-19T23:50"
};

/** How the client was recognized: last name, first name (last name differs in Mangomint), or phone plus the visit date. */
export type MatchedBy = "last" | "first" | "date";

export type Outcome = (
  | { outcome: "found" | "choose"; visits: Visit[] }
  | { outcome: "not_found" | "bad_time" | "slot_taken" | "verify" }
  | { outcome: "moved"; visit: Visit; from: string; to: string; priceChanged: boolean }
  | { outcome: "canceled"; visit: Visit; late: boolean }
  | { outcome: "team"; why: string; visit?: Visit }
) & { matchedBy?: MatchedBy; onFile?: string };

const digits = (p: string) => p.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
const norm = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}]/gu, "");
const minute = (local: string) => local.slice(0, 16);

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}

/** Same name allowing a typo or two (Villamizar / Villamisar), accents and case ignored. */
export function sameName(a: string, b: string): boolean {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const n = Math.min(x.length, y.length);
  return n >= 4 && editDistance(x, y) <= (n <= 6 ? 1 : 2);
}

/** Pure: shifts a local date-time by minutes, with no time zone involved. */
export function shiftLocal(local: string, mins: number): string {
  return new Date(Date.parse(`${minute(local)}:00Z`) + mins * 60000).toISOString().slice(0, 16);
}

const minsBetween = (a: string, b: string) => (Date.parse(`${minute(b)}:00Z`) - Date.parse(`${minute(a)}:00Z`)) / 60000;

/** Pure: why a person has to handle this visit, or null if Mia can. */
export function needsTeam(v: Visit, action: "move" | "cancel", now: string): string | null {
  if (minute(v.startAtLocal) <= now) return "the visit has already started or passed";
  if (v.appointmentGroupId) return "it is part of a group booking";
  if (v.repeatInfo) return "it is a repeating appointment";
  if (v.saleId) return "it already has a sale attached";
  if (action === "cancel") return null;
  if (v.finalizeDeadlineAt && !v.finalizedAt) return "the client has not confirmed the hold with a card yet";
  if (!v.appointmentParts.length || v.appointmentParts.some((p) => !p.staffId)) return "it has no provider set";
  if (v.appointmentParts.some((p) => p.additionalStaffId)) return "it needs two providers";
  return null;
}

/** Pure: the body Mangomint's web app sends when an appointment is moved. Provider, services, notes and lengths stay the same. */
export function moveBody(v: Visit, to: string) {
  const delta = minsBetween(v.startAtLocal, to);
  return {
    clientId: v.client.id,
    notes: v.notes,
    locationId: v.locationId,
    parts: v.appointmentParts.map((p) => ({
      id: null,
      serviceId: p.serviceId,
      startAtLocal: shiftLocal(p.startAtLocal, delta),
      durationInMins: p.durationInMins,
      processingTimeDuration: p.processingTimeDuration,
      finishingTimeDuration: p.finishingTimeDuration,
      userAdjustedTime: true,
      staffId: p.staffId,
      additionalStaffId: p.additionalStaffId,
      staffRequestedType: p.staffRequestedType,
      additionalStaffRequestedType: p.additionalStaffRequestedType,
      serviceOptionIds: p.serviceOptionIds ?? [],
      resourceIds: p.resourceIds ?? [],
    })),
    appClientSupportsProcessingTime: true,
    appClientSupportsRepeatAppointments: true,
    appClientSupportsBufferTime: true,
    appClientSupportsResourcesV2: true,
    appClientIsCustomizationAwareV2: true,
    appClientSupportsFileAttachments: true,
    appointmentGroupId: null,
    fileAttachmentIds: (v.fileAttachments ?? []).map((f) => f.id),
    sendClientUpdateNotification: true, // Mangomint texts the client the new time
    expectedUpdatedAt: v.updatedAt, // refuses if someone edited it in the meantime
    repeatAppointmentExpectedUpdatedAt: null,
  };
}

const prices = (v: Visit) => v.appointmentParts.map((p) => Number(p.price ?? 0)).join("|");

export type ChangeInput = {
  action: "lookup" | "move" | "cancel";
  phone: string;
  lastName: string;
  firstName?: string; // from the GHL contact; used when Mangomint has a different last name (often an Instagram handle)
  currentDate?: string; // YYYY-MM-DD, to pick one of several visits
  currentTime?: string; // HH:MM
  newDate?: string;
  newTime?: string;
};

export async function changeVisit(input: ChangeInput, d: Deps): Promise<Outcome> {
  const cands = await d.clientIds(input.phone);
  if (!cands.length) return { outcome: "not_found" };
  const byLast = cands.filter((c) => sameName(c.lastName, input.lastName));
  const byFirst = byLast.length ? [] : cands.filter((c) => sameName(c.firstName, input.firstName ?? ""));
  const by: MatchedBy = byLast.length ? "last" : byFirst.length ? "first" : "date";
  // Phone matches but no name does: only the exact visit date proves it's them, and nothing is revealed before that.
  if (by === "date" && !input.currentDate) return { outcome: "verify" };
  const picked = by === "last" ? byLast : by === "first" ? byFirst : cands;
  const r = await runChange(input, d, picked.map((c) => c.id), by === "date");
  const onFile = by === "last" ? undefined : picked.map((c) => `${c.firstName} ${c.lastName}`.trim()).join(" / ");
  return { ...r, matchedBy: by, onFile };
}

async function runChange(input: ChangeInput, d: Deps, ids: number[], strict: boolean): Promise<Outcome> {
  const now = d.now();
  const all = (await Promise.all(ids.map((id) => d.upcoming(id)))).flat()
    .filter((v) => !v.cancelledAt && minute(v.startAtLocal) > now)
    .sort((a, b) => a.startAtLocal.localeCompare(b.startAtLocal));
  if (!all.length) return { outcome: strict ? "verify" : "not_found" };
  if (strict) {
    const onDay = all.filter((v) => v.startAtLocal.slice(0, 10) === input.currentDate);
    if (!onDay.length) return { outcome: "verify" };
    if (input.action === "lookup") return { outcome: "found", visits: onDay };
  }
  if (input.action === "lookup") return { outcome: "found", visits: all };

  const to = input.action === "move" ? `${input.newDate ?? ""}T${input.newTime ?? ""}` : "";
  if (input.action === "move" && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(to) || Number.isNaN(Date.parse(`${to}:00Z`)) || to <= now)) return { outcome: "bad_time" };

  const hits = all.filter((v) =>
    (!input.currentDate || v.startAtLocal.slice(0, 10) === input.currentDate) &&
    (!input.currentTime || v.startAtLocal.slice(11, 16) === input.currentTime));
  // Mia may repeat a call: nothing left at the old time but a visit already at the new one means it's done.
  const already = input.action === "move" ? all.find((v) => minute(v.startAtLocal) === to) : undefined;
  if (already && (!hits.length || all.length === 1)) return { outcome: "moved", visit: already, from: to, to, priceChanged: false };
  // Never guess which visit: no date match, or several matches, goes back to the client.
  if (hits.length !== 1) return { outcome: "choose", visits: hits.length ? hits : all };
  const v = hits[0];

  const why = needsTeam(v, input.action, now);
  if (why) return { outcome: "team", why, visit: v };

  if (input.action === "cancel") {
    // Inside 24 hours it is a Late Cancellation in Mangomint (Lev, Dec 22: the fee is charged).
    const late = minsBetween(now, v.startAtLocal) < 24 * 60;
    await d.markCanceling(v.id, true);
    try {
      await d.cancel(v.id, late);
    } catch (err) {
      // The request may have gone through before the error: look before saying it failed.
      const after = await d.getVisit(v.id).catch(() => null);
      if (!after?.cancelledAt) {
        await d.markCanceling(v.id, false).catch(() => undefined);
        throw err;
      }
    }
    return { outcome: "canceled", visit: v, late };
  }

  const from = minute(v.startAtLocal);
  const body = moveBody(v, to);
  for (const p of body.parts) {
    const free = await d.isFree(p.serviceId, p.staffId as number, p.startAtLocal);
    if (free === false) return { outcome: "slot_taken" };
    if (free === null) return { outcome: "team", why: "I could not check that the new time is free", visit: v };
  }
  let failed: unknown = null;
  try {
    await d.saveMove(v.id, body);
  } catch (err) {
    failed = err;
  }
  const after = await d.getVisit(v.id).catch(() => null);
  if (failed && (!after || minute(after.startAtLocal) !== to)) throw failed;
  if (after && minute(after.startAtLocal) !== to) throw new Error("Mangomint accepted the move but the time did not change");
  return { outcome: "moved", visit: after ?? v, from, to, priceChanged: !after || prices(after) !== prices(v) };
}

// ---------- real dependencies ----------

let ready: Promise<unknown> | null = null;
function ensureSchema() {
  if (!ready) {
    ready = sql`CREATE TABLE IF NOT EXISTS mia_cancellations (appointment_id text PRIMARY KEY, at timestamptz NOT NULL DEFAULT now())`.catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

/** Was this cancellation made by Mia? Used by the webhook so GHL doesn't create a second task. */
export async function wasCanceledByMia(appointmentId: string): Promise<boolean> {
  await ensureSchema();
  return ((await sql`SELECT 1 FROM mia_cancellations WHERE appointment_id = ${appointmentId}`) as unknown[]).length > 0;
}

async function getVisit(id: number): Promise<Visit> {
  const r = await mm<Record<string, unknown>>("GET", `/api/v1/appointments/${id}`);
  const v = (r.appointment ?? r) as Visit;
  if (!v?.startAtLocal || !Array.isArray(v.appointmentParts) || !v.client?.id) throw new Error("Mangomint appointment has an unexpected shape");
  return v;
}

export const liveDeps: Deps = {
  async clientIds(phone) {
    const d = digits(phone);
    if (d.length < 10) return [];
    const data = await mm<Record<string, unknown>>("POST", "/api/v1/appointments/client-search", {
      text: d, includePackages: false, includeMemberships: true, includeClientServiceSettings: true,
    });
    return ((data.clients ?? data.results ?? data.items ?? []) as { id: number; phone?: string; mobilePhone?: string; firstName?: string; lastName?: string }[])
      .filter((c) => digits(String(c.phone ?? c.mobilePhone ?? "")) === d)
      .map((c) => ({ id: c.id, firstName: c.firstName ?? "", lastName: c.lastName ?? "" }));
  },
  async upcoming(clientId) {
    const tl = await mm<{ appointmentsById?: Record<string, { cancelledAt?: string | null; startAtLocal?: string }> }>("GET", `/api/v1/clients/${clientId}/timeline`);
    const now = liveDeps.now();
    const ids = Object.entries(tl.appointmentsById ?? {})
      .filter(([, a]) => !a.cancelledAt && (!a.startAtLocal || minute(a.startAtLocal) > now))
      .map(([id]) => Number(id))
      .sort((a, b) => b - a)
      .slice(0, 15);
    return Promise.all(ids.map(getVisit));
  },
  getVisit,
  saveMove: (id, body) => mm("POST", `/api/v1/appointments/${id}`, body),
  cancel: (id, late) => mm("DELETE", `/api/v1/appointments/${id}`, { appClientSupportsRepeatAppointments: true, cancellationType: late ? "LateCancellation" : "NormalCancellation" }),
  isFree: slotIsFree,
  async markCanceling(id, on) {
    await ensureSchema();
    if (on) await sql`INSERT INTO mia_cancellations (appointment_id) VALUES (${String(id)}) ON CONFLICT DO NOTHING`;
    else await sql`DELETE FROM mia_cancellations WHERE appointment_id = ${String(id)}`;
  },
  now: () => new Date().toLocaleString("sv-SE", { timeZone: "America/New_York" }).replace(" ", "T").slice(0, 16),
};
