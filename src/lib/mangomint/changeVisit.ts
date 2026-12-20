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
export type Deps = {
  clientIds(phone: string, lastName: string): Promise<number[]>;
  upcoming(clientId: number): Promise<Visit[]>;
  getVisit(id: number): Promise<Visit>;
  saveMove(id: number, body: unknown): Promise<unknown>;
  cancel(id: number): Promise<unknown>;
  isFree(serviceId: number, staffId: number, local: string): Promise<boolean | null>;
  markCanceling(id: number, on: boolean): Promise<void>;
  now(): string; // Miami local, "2026-12-19T23:50"
};

export type Outcome =
  | { outcome: "found" | "choose"; visits: Visit[] }
  | { outcome: "not_found" | "bad_time" | "slot_taken" }
  | { outcome: "moved"; visit: Visit; from: string; to: string; priceChanged: boolean }
  | { outcome: "canceled"; visit: Visit }
  | { outcome: "team"; why: string; visit?: Visit };

const digits = (p: string) => p.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
const norm = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}]/gu, "");
const minute = (local: string) => local.slice(0, 16);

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
  currentDate?: string; // YYYY-MM-DD, to pick one of several visits
  currentTime?: string; // HH:MM
  newDate?: string;
  newTime?: string;
};

export async function changeVisit(input: ChangeInput, d: Deps): Promise<Outcome> {
  const ids = await d.clientIds(input.phone, input.lastName);
  if (!ids.length) return { outcome: "not_found" };
  const now = d.now();
  const all = (await Promise.all(ids.map((id) => d.upcoming(id)))).flat()
    .filter((v) => !v.cancelledAt && minute(v.startAtLocal) > now)
    .sort((a, b) => a.startAtLocal.localeCompare(b.startAtLocal));
  if (!all.length) return { outcome: "not_found" };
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
    await d.markCanceling(v.id, true);
    try {
      await d.cancel(v.id);
    } catch (err) {
      // The request may have gone through before the error: look before saying it failed.
      const after = await d.getVisit(v.id).catch(() => null);
      if (!after?.cancelledAt) {
        await d.markCanceling(v.id, false).catch(() => undefined);
        throw err;
      }
    }
    return { outcome: "canceled", visit: v };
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
  async clientIds(phone, lastName) {
    const d = digits(phone);
    const ln = norm(lastName);
    if (d.length < 10 || !ln) return [];
    const data = await mm<Record<string, unknown>>("POST", "/api/v1/appointments/client-search", {
      text: d, includePackages: false, includeMemberships: true, includeClientServiceSettings: true,
    });
    return ((data.clients ?? data.results ?? data.items ?? []) as { id: number; phone?: string; mobilePhone?: string; lastName?: string }[])
      .filter((c) => digits(String(c.phone ?? c.mobilePhone ?? "")) === d && norm(c.lastName ?? "") === ln)
      .map((c) => c.id);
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
  cancel: (id) => mm("DELETE", `/api/v1/appointments/${id}`, { appClientSupportsRepeatAppointments: true, cancellationType: "NormalCancellation" }),
  isFree: slotIsFree,
  async markCanceling(id, on) {
    await ensureSchema();
    if (on) await sql`INSERT INTO mia_cancellations (appointment_id) VALUES (${String(id)}) ON CONFLICT DO NOTHING`;
    else await sql`DELETE FROM mia_cancellations WHERE appointment_id = ${String(id)}`;
  },
  now: () => new Date().toLocaleString("sv-SE", { timeZone: "America/New_York" }).replace(" ", "T").slice(0, 16),
};
