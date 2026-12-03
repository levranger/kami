// Tolerant extraction of the fields we need from Mangomint webhook payloads.
// Mangomint documents the fields (client name, phone, service, staff, date,
// time, total...) but not their exact JSON keys, so we search the payload by
// normalized key name. The full raw payload is always stored too, so these
// rules can be tightened once real events are seen.

type Json = unknown;

const norm = (k: string) => k.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Depth-first search for the first primitive value whose key matches. */
function pick(obj: Json, keys: string[], depth = 0): string | null {
  if (!obj || typeof obj !== "object" || depth > 6) return null;
  const wanted = keys.map(norm);
  const entries = Array.isArray(obj) ? obj.map((v, i) => [String(i), v] as const) : Object.entries(obj);
  for (const [k, v] of entries) {
    if (wanted.includes(norm(k)) && v !== null && typeof v !== "object") return String(v);
  }
  for (const [, v] of entries) {
    const found = pick(v, keys, depth + 1);
    if (found !== null) return found;
  }
  return null;
}

/** Find the first nested object stored under one of these keys. */
function child(obj: Json, keys: string[], depth = 0): Json {
  if (!obj || typeof obj !== "object" || depth > 4) return null;
  const wanted = keys.map(norm);
  for (const [k, v] of Object.entries(obj)) {
    if (wanted.includes(norm(k)) && v && typeof v === "object") return v;
  }
  for (const v of Object.values(obj)) {
    const found = child(v, keys, depth + 1);
    if (found) return found;
  }
  return null;
}

/** Collect every service / staff name that appears in the payload. */
function collect(obj: Json, keys: string[], out = new Set<string>(), depth = 0): Set<string> {
  if (!obj || typeof obj !== "object" || depth > 6) return out;
  const wanted = keys.map(norm);
  for (const [k, v] of Object.entries(obj)) {
    if (wanted.includes(norm(k)) && typeof v === "string" && v.trim()) out.add(v.trim());
    else if (v && typeof v === "object") collect(v, keys, out, depth + 1);
  }
  return out;
}

export const digitsOnly = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "").slice(-10);

export type ParsedAppointment = {
  eventType: string | null; // Created / Updated / Deleted / SaleCompleted
  appointmentId: string | null;
  clientId: string | null;
  firstName: string | null;
  lastName: string | null;
  phoneDigits: string;
  email: string | null;
  services: string[];
  staff: string[];
  date: string | null; // local date as sent by Mangomint
  time: string | null; // local time as sent by Mangomint
  total: string | null;
};

type Obj = Record<string, unknown>;
const asObj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null);

function personName(v: unknown): string | null {
  const o = asObj(v);
  if (!o) return str(v);
  return str(o.fullName) ?? str(o.name) ?? ([str(o.firstName), str(o.lastName)].filter(Boolean).join(" ") || null);
}

/**
 * Real Mangomint shape (seen Dec 2026):
 * { webhookType, appointment: { id, dateTime: "2026-12-10T10:00:00", totalPrice,
 *   clientInfo: { firstName, lastName, phone, email },
 *   services: [{ dateTime, service: { name }, staff: [{...}], price }] } }
 * Sales use eventType "SaleCompleted". The tolerant search is only a fallback.
 */
export function parseMangomintEvent(payload: Json): ParsedAppointment {
  const root = asObj(payload) ?? {};
  const appt = asObj(root.appointment) ?? asObj(child(payload, ["appointment"])) ?? root;
  const client =
    asObj(appt.clientInfo) ?? asObj(root.clientInfo) ?? asObj(appt.client) ?? asObj(root.client) ??
    asObj(child(payload, ["clientInfo", "client", "customer"])) ?? {};

  const lines = Array.isArray(appt.services) ? (appt.services as unknown[]).map(asObj).filter(Boolean) as Obj[] : [];
  const services = lines.map((l) => personName(l.service) ?? str(l.serviceName)).filter(Boolean) as string[];
  const staff = lines
    .flatMap((l) => (Array.isArray(l.staff) ? l.staff : l.staff ? [l.staff] : []))
    .map(personName)
    .filter(Boolean) as string[];

  const dateTime = str(appt.dateTime) ?? str(lines[0]?.dateTime) ?? pick(appt, ["startDateTime", "start", "startTime"]);
  const [d, t] = dateTime && dateTime.includes("T") ? dateTime.split("T") : [dateTime, null];

  return {
    eventType: str(root.webhookType) ?? str(root.eventType) ?? pick(payload, ["event", "type"]),
    appointmentId: str(appt.id) ?? pick(appt, ["appointmentId"]),
    clientId: str(client.id),
    firstName: str(client.firstName),
    lastName: str(client.lastName),
    phoneDigits: digitsOnly(str(client.phone) ?? str(client.phoneNumber) ?? str(client.mobilePhone)),
    email: str(client.email),
    services: [...new Set(services)],
    staff: [...new Set(staff)],
    date: d ? d.slice(0, 10) : null,
    time: t ? t.slice(0, 5) : null,
    total: str(appt.totalPrice) ?? str(appt.totalForAllServices) ?? str(root.total),
  };
}
