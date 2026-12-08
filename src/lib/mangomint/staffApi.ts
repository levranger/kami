// Creates Express Booking appointments through Mangomint's staff web app API
// (the same requests app.mangomint.com sends). Unofficial: if Mangomint changes
// it, calls fail and the caller falls back to a GHL task for Yeva.
//
// Credentials come only from env: MANGOMINT_BOT_EMAIL / MANGOMINT_BOT_PASSWORD.
// The session token is cached in Postgres so we sign in rarely.

import { sql } from "@/lib/db";

const BASE = "https://app.mangomint.com";
// Headers the web app sends with every request; Mangomint may reject requests without them.
const APP_HEADERS: Record<string, string> = {
  "X-Mt-App-Version": process.env.MANGOMINT_APP_VERSION ?? "61869edb01eb63fda37377830bf0966df70934e4",
  "X-Mt-App-Version-Timestamp": process.env.MANGOMINT_APP_VERSION_TS ?? "2026-12-07T17:22:52-08:00",
  "X-Mt-Api-Version-Flags": "SeatPricingAware,ManualPaymentReversalAware,TXBackedRefundAware,AdditionalPayrollAccountPricingAware,FormSaveAndContinue,SubscriptionCreditsAware,OffersAware,SaleLineUuidAware,ClientAccountBalanceMembershipAware,RefundsInSaleList,GroupBookingAware,CreateEmptySaleSrcAware,RefundsAware,WebChatAware,SaleFeesAware,BookableByAgentInternalAware,GroupServicesAware,GuidanceValidationErrorsAware",
  "X-Mt-Request-Priority": "high",
  Origin: "https://app.mangomint.com",
  Referer: "https://app.mangomint.com/login",
  "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36",
};
const LOCATION_ID = 1;
const EXPRESS_DEADLINE_MINS = 1440; // matches the 24h default in Mangomint settings

type Session = { tokenId: string; cookie?: string };

async function loadSession(): Promise<Session | null> {
  await sql`CREATE TABLE IF NOT EXISTS mangomint_staff_session (id int PRIMARY KEY, token_id text NOT NULL, cookie text, updated_at timestamptz NOT NULL DEFAULT now())`;
  const rows = (await sql`SELECT token_id, cookie FROM mangomint_staff_session WHERE id = 1`) as { token_id: string; cookie: string | null }[];
  return rows[0] ? { tokenId: rows[0].token_id, cookie: rows[0].cookie ?? undefined } : null;
}

async function saveSession(s: Session) {
  await sql`INSERT INTO mangomint_staff_session (id, token_id, cookie) VALUES (1, ${s.tokenId}, ${s.cookie ?? null})
            ON CONFLICT (id) DO UPDATE SET token_id = EXCLUDED.token_id, cookie = EXCLUDED.cookie, updated_at = now()`;
}

// Finds the auth token id in the login response (a UUID under a key like
// "authTokenId"); field name isn't documented, so search for it.
function findTokenId(v: unknown, depth = 0): string | null {
  if (!v || typeof v !== "object" || depth > 4) return null;
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    if (typeof val === "string" && /token/i.test(k) && /^[0-9a-f-]{36}$/i.test(val)) return val;
  }
  for (const val of Object.values(v as Record<string, unknown>)) {
    const hit = findTokenId(val, depth + 1);
    if (hit) return hit;
  }
  return null;
}

// Same request the Mangomint web app sends at sign-in. The session lives in the
// mtSession cookie (valid ~90 days). If Mangomint ever asks for a 2FA code,
// this fails and bookings fall back to Yeva.
async function signIn(twoFactorCode: string | null = null): Promise<Session> {
  const email = process.env.MANGOMINT_BOT_EMAIL;
  const password = process.env.MANGOMINT_BOT_PASSWORD;
  if (!email || !password) throw new Error("Mangomint bot credentials are not set");
  const res = await fetch(`${BASE}/api/v2/auth/login`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-Mt-Auth-Token-Id": "unknown", ...APP_HEADERS },
    body: JSON.stringify({ email: email.trim(), password, twoFactorCode }),
    cache: "no-store",
  });
  if (!res.ok) {
    // Error body is Mangomint's message (e.g. wrong credentials); it never contains the password.
    const msg = (await res.text()).slice(0, 300);
    throw new Error(`Mangomint sign-in failed: ${res.status} ${msg}`);
  }
  const data = (await res.json()) as unknown;
  const setCookie = res.headers.get("set-cookie") ?? "";
  const m = setCookie.match(/mtSession=[^;]+/);
  if (!m) throw new Error("Mangomint sign-in returned no session cookie");
  const s = { tokenId: findTokenId(data) ?? "unknown", cookie: m[0] };
  console.log("[mangomint-staff] signed in", JSON.stringify({ hasTokenId: s.tokenId !== "unknown", topKeys: data && typeof data === "object" ? Object.keys(data as object).slice(0, 12) : [] }));
  await saveSession(s);
  return s;
}

/**
 * Read-only check. With a 2FA code (typed by Lev/Yeva into the URL), signs in
 * fresh and stores the ~90 day session; without one, reuses the stored session.
 */
export async function checkConnection(phone: string, twoFactorCode?: string) {
  if (twoFactorCode) await signIn(twoFactorCode.trim());
  const clientId = await findClientByPhone(phone);
  return { ok: true, foundClient: clientId !== null };
}

async function mm<T>(method: string, path: string, body?: unknown, retried = false): Promise<T> {
  const s = (await loadSession()) ?? (await signIn());
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Mt-Auth-Token-Id": s.tokenId,
      ...APP_HEADERS,
      ...(s.cookie ? { Cookie: s.cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  if ((res.status === 401 || res.status === 403) && !retried) {
    await signIn();
    return mm<T>(method, path, body, true);
  }
  const text = await res.text();
  if (!res.ok) throw new Error(`Mangomint ${method} ${path} -> ${res.status}: ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text) : {}) as T;
}

const digits = (p: string) => p.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");

export async function findClientByPhone(phone: string): Promise<number | null> {
  const d = digits(phone);
  const data = await mm<Record<string, unknown>>("POST", "/api/v1/appointments/client-search", {
    text: d, includePackages: false, includeMemberships: true, includeClientServiceSettings: true,
  });
  const list = (data.clients ?? data.results ?? data.items ?? []) as { id: number; phone?: string; mobilePhone?: string }[];
  if (!Array.isArray(list) || list.length === 0) console.log("[mangomint-staff] client-search keys", JSON.stringify(Object.keys(data ?? {}).slice(0, 12)));
  const hit = list.find((c) => digits(String(c.phone ?? c.mobilePhone ?? "")) === d) ?? null;
  return hit ? hit.id : null;
}

export async function createClient(firstName: string, lastName: string, phone: string): Promise<number> {
  const data = await mm<Record<string, unknown>>("PUT", "/api/v1/clients", {
    firstName, lastName, email: null, phone: digits(phone), source: "Instagram DM (Mia)", sendReminderText: true, findClientMatch: true,
  });
  const id = (data.id ?? (data.client as { id?: number } | undefined)?.id) as number | undefined;
  if (!id) throw new Error("Mangomint client create returned no id");
  return id;
}

export type ExpressBookingInput = {
  firstName: string;
  lastName: string;
  phone: string;
  serviceId: number;
  staffId: number;
  startLocal: string; // "2026-12-24T10:00" (Miami time)
  durationMins: number;
  notes?: string;
};

export async function createExpressBooking(input: ExpressBookingInput) {
  const clientId = (await findClientByPhone(input.phone)) ?? (await createClient(input.firstName, input.lastName, input.phone));
  const appt = await mm<Record<string, unknown>>("PUT", "/api/v1/appointments", {
    clientId,
    notes: input.notes ?? null,
    locationId: LOCATION_ID,
    parts: [{
      durationInMins: input.durationMins,
      serviceId: String(input.serviceId),
      startAtLocal: input.startLocal,
      processingTimeDuration: null,
      finishingTimeDuration: null,
      staffId: input.staffId,
      userAdjustedTime: false,
      staffRequestedType: "Anyone",
      additionalStaffRequestedType: null,
      serviceOptionIds: [],
      resourceIds: [],
    }],
    appClientSupportsProcessingTime: true,
    appClientSupportsRepeatAppointments: true,
    appClientSupportsBufferTime: true,
    appClientSupportsResourcesV2: true,
    appClientIsCustomizationAwareV2: true,
    appClientSupportsFileAttachments: true,
    appointmentGroupId: null,
    fileAttachmentIds: [],
    sendClientUpdateNotification: false,
    requireFinalizationSettings: {
      deadlineInMins: EXPRESS_DEADLINE_MINS,
      requireCardOnFile: true,
      requirePrepay: false,
      prepayDepositFlat: null,
      prepayDepositPct: null,
    },
  });
  return { clientId, appointment: appt };
}
