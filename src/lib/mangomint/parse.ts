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

export function parseMangomintEvent(payload: Json): ParsedAppointment {
  const client = child(payload, ["client", "customer"]) ?? payload;
  const appt = child(payload, ["appointment"]) ?? payload;
  return {
    eventType: pick(payload, ["webhookType", "eventType", "event", "type"]),
    appointmentId: pick(appt, ["appointmentId", "id"]),
    clientId: pick(client, ["clientId", "id"]),
    firstName: pick(client, ["firstName", "first_name", "givenName"]),
    lastName: pick(client, ["lastName", "last_name", "familyName", "surname"]),
    phoneDigits: digitsOnly(pick(client, ["phone", "phoneNumber", "mobilePhone", "cellPhone", "mobile"])),
    email: pick(client, ["email", "emailAddress"]),
    services: [...collect(appt, ["serviceName", "service"])],
    staff: [...collect(appt, ["staffName", "staffMember", "staff", "providerName"])],
    date: pick(appt, ["date", "startDate", "appointmentDate"]),
    time: pick(appt, ["time", "startTime", "appointmentTime"]),
    total: pick(appt, ["totalForAllServices", "total", "totalPrice", "price"]),
  };
}
