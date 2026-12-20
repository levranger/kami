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
// Holds never expire before the visit (Lev, Dec 20): the Express deadline is the appointment time
// itself (Mangomint allows up to 30 days). Clients are reminded gently and Yeva calls the day before.
const EXPRESS_MIN_MINS = 60;
const EXPRESS_MAX_MINS = 30 * 24 * 60;

/** Minutes from now until a Miami local time like "2026-12-24T10:00". */
export function minutesUntilLocal(startLocal: string, now = new Date()): number {
  const [d, t] = startLocal.split("T");
  const [Y, M, D] = d.split("-").map(Number);
  const [h, m] = (t ?? "00:00").split(":").map(Number);
  // Find the UTC offset Miami has on that date (EST -5 / EDT -4).
  const guess = Date.UTC(Y, M - 1, D, h, m);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(guess));
  const g = (k: string) => Number(parts.find((p) => p.type === k)?.value);
  const asMiami = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour") % 24, g("minute"));
  const offset = asMiami - guess; // negative in Miami
  return Math.round((guess - offset - now.getTime()) / 60000);
}

/** Express deadline = the visit time, clamped to what Mangomint accepts. */
export function expressDeadlineMins(startLocal: string, now = new Date()): number {
  return Math.min(EXPRESS_MAX_MINS, Math.max(EXPRESS_MIN_MINS, minutesUntilLocal(startLocal, now)));
}

type Session = { tokenId: string; cookie?: string; appInstanceId?: string };

async function loadSession(): Promise<Session | null> {
  await sql`CREATE TABLE IF NOT EXISTS mangomint_staff_session (id int PRIMARY KEY, token_id text NOT NULL, cookie text, updated_at timestamptz NOT NULL DEFAULT now())`;
  const rows = (await sql`SELECT token_id, cookie FROM mangomint_staff_session WHERE id = 1`) as { token_id: string; cookie: string | null }[];
  if (!rows[0]) return null;
  const [tokenId, appInstanceId] = rows[0].token_id.split("|");
  return { tokenId, appInstanceId, cookie: rows[0].cookie ?? undefined };
}

async function saveSession(s: Session) {
  await sql`INSERT INTO mangomint_staff_session (id, token_id, cookie) VALUES (1, ${s.appInstanceId ? `${s.tokenId}|${s.appInstanceId}` : s.tokenId}, ${s.cookie ?? null})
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
async function loadChallengeCookies(): Promise<string> {
  await sql`CREATE TABLE IF NOT EXISTS mangomint_login_challenge (id int PRIMARY KEY, cookies text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`;
  const rows = (await sql`SELECT cookies FROM mangomint_login_challenge WHERE id = 1 AND updated_at > now() - interval '30 minutes'`) as { cookies: string }[];
  return rows[0]?.cookies ?? "";
}

async function saveChallengeCookies(cookies: string) {
  await sql`INSERT INTO mangomint_login_challenge (id, cookies) VALUES (1, ${cookies})
            ON CONFLICT (id) DO UPDATE SET cookies = EXCLUDED.cookies, updated_at = now()`;
}

function cookiePairs(res: Response): string[] {
  const all = typeof (res.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie === "function"
    ? (res.headers as unknown as { getSetCookie: () => string[] }).getSetCookie()
    : (res.headers.get("set-cookie") ?? "").split(/,(?=\s*[A-Za-z0-9_\-]+=)/);
  return all.map((c) => c.split(";")[0].trim()).filter(Boolean);
}

// Same request the Mangomint web app sends at sign-in. The session lives in the
// mtSession cookie (valid ~90 days). From a new device Mangomint first answers
// Login2FARequired and texts Yeva a code; we keep any cookies from that answer
// so the follow-up request with the code looks like the same login.
async function signIn(twoFactorCode: string | null = null): Promise<Session> {
  const email = process.env.MANGOMINT_BOT_EMAIL;
  const password = process.env.MANGOMINT_BOT_PASSWORD;
  if (!email || !password) throw new Error("Mangomint bot credentials are not set");
  const challenge = twoFactorCode ? await loadChallengeCookies() : "";
  const res = await fetch(`${BASE}/api/v2/auth/login`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Mt-Auth-Token-Id": "unknown",
      ...APP_HEADERS,
      ...(challenge ? { Cookie: challenge } : {}),
    },
    body: JSON.stringify({ email: email.trim(), password, twoFactorCode }),
    cache: "no-store",
  });
  const pairs = cookiePairs(res);
  if (!res.ok) {
    // Error body is Mangomint's message; it never contains the password.
    const msg = (await res.text()).slice(0, 300);
    if (!twoFactorCode && pairs.length) await saveChallengeCookies(pairs.join("; "));
    console.log("[mangomint-staff] sign-in rejected", JSON.stringify({ withCode: Boolean(twoFactorCode), hadChallenge: Boolean(challenge), cookieNames: pairs.map((p) => p.split("=")[0]) }));
    throw new Error(`Mangomint sign-in failed: ${res.status} ${msg}`);
  }
  const data = (await res.json()) as unknown;
  const session = pairs.find((p) => p.startsWith("mtSession="));
  if (!session) throw new Error("Mangomint sign-in returned no session cookie");
  const d = (data ?? {}) as Record<string, unknown>;
  const s: Session = {
    tokenId: typeof d.authTokenId === "string" ? d.authTokenId : findTokenId(data) ?? "unknown",
    appInstanceId: typeof d.appInstanceId === "string" ? d.appInstanceId : undefined,
    cookie: session,
  };
  console.log("[mangomint-staff] signed in", JSON.stringify({ hasTokenId: s.tokenId !== "unknown", topKeys: data && typeof data === "object" ? Object.keys(data as object).slice(0, 12) : [] }));
  await saveSession(s);
  return s;
}

/**
 * Read-only check. With a 2FA code (typed by Lev/Yeva into the URL), signs in
 * fresh and stores the ~90 day session; without one, reuses the stored session.
 */
/** Days since the stored Mangomint session was created (null if none yet). */
export async function sessionAgeDays(): Promise<number | null> {
  await loadSession();
  const rows = (await sql`SELECT EXTRACT(EPOCH FROM now() - updated_at) / 86400 AS days FROM mangomint_staff_session WHERE id = 1`) as { days: number | string }[];
  return rows.length ? Math.floor(Number(rows[0].days)) : null;
}

export async function checkConnection(phone: string, twoFactorCode?: string) {
  if (twoFactorCode) await signIn(twoFactorCode.replace(/\D/g, ""));
  const clientId = await findClientByPhone(phone);
  return { ok: true, foundClient: clientId !== null };
}

/** One signed-in request to Mangomint's staff API. */
export async function mm<T>(method: string, path: string, body?: unknown, retried = false): Promise<T> {
  const s = (await loadSession()) ?? (await signIn());
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Mt-Auth-Token-Id": s.tokenId,
      ...APP_HEADERS,
      ...(s.appInstanceId ? { "X-Mt-App-Instance-Id": s.appInstanceId } : {}),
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
  console.log("[mangomint-staff] client-search", JSON.stringify({ count: Array.isArray(list) ? list.length : -1, firstKeys: Array.isArray(list) && list[0] ? Object.keys(list[0]).slice(0, 25) : [] }));
  const hit = list.find((c) => digits(String(c.phone ?? c.mobilePhone ?? "")) === d) ?? null;
  return hit ? hit.id : null;
}

/** Read-only: does this client have an appointment (not cancelled) created in the last `days` days? */
export async function hasRecentAppointment(clientId: number, days = 4): Promise<boolean> {
  const tl = await mm<{ appointmentsById?: Record<string, { createdAt?: string; cancelledAt?: string | null }> }>("GET", `/api/v1/clients/${clientId}/timeline`);
  const since = Date.now() - days * 86400 * 1000;
  return Object.values(tl.appointmentsById ?? {}).some((a) => !a.cancelledAt && a.createdAt && Date.parse(a.createdAt) >= since);
}

export async function createClient(firstName: string, lastName: string, phone: string): Promise<number> {
  const data = await mm<Record<string, unknown>>("PUT", "/api/v1/clients", {
    firstName, lastName, email: null, phone: digits(phone), source: "Instagram DM (Mia)", sendReminderText: true, findClientMatch: false,
  });
  const pick = (v: unknown): number | undefined => {
    if (!v || typeof v !== "object") return undefined;
    const o = v as Record<string, unknown>;
    return typeof o.id === "number" ? o.id : typeof o.clientId === "number" ? o.clientId : undefined;
  };
  const id =
    pick(data) ??
    pick(data.client) ??
    pick(data.createdClient) ??
    pick(data.matchedClient) ??
    pick(data.clientMatch) ??
    pick((data.clientMatch as Record<string, unknown> | undefined)?.client);
  if (id) return id;
  // Shape not recognized: log only key names (no personal data), then look the client up by phone,
  // since the create may have succeeded or matched an existing client.
  console.log("[mangomint-staff] client create response keys", JSON.stringify({
    keys: Object.keys(data ?? {}),
    nested: Object.fromEntries(Object.entries(data ?? {}).filter(([, v]) => v && typeof v === "object").map(([k, v]) => [k, Object.keys(v as object).slice(0, 15)])),
  }));
  const found = await findClientForBooking(phone, firstName, lastName);
  if (found) return found;
  throw new Error("Mangomint client create returned no id");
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

type SavedCard = { expMonth?: number | string; expYear?: number | string };

/** Pure: true if any saved card is still valid at `now` (cards are valid through the end of their expiry month). */
export function hasValidSavedCard(cards: SavedCard[] | undefined, now = new Date()): boolean {
  return (cards ?? []).some((c) => {
    const m = Number(c.expMonth);
    let y = Number(c.expYear);
    if (!m || !y) return false;
    if (y < 100) y += 2000;
    return new Date(Date.UTC(y, m, 1)).getTime() > now.getTime(); // first day after the expiry month
  });
}

/** Read-only: does this existing client already have a valid card on file in Mangomint? */
export async function clientHasValidCard(clientId: number): Promise<boolean> {
  const c = await mm<{ savedCards?: SavedCard[] }>("GET", `/api/v1/clients/${clientId}`);
  return hasValidSavedCard(c.savedCards);
}

/**
 * Books for Mia. New clients (or no valid card): Express Booking, the client must add a card
 * through Mangomint's text. Existing clients with a valid card on file: a regular, confirmed
 * appointment, no link to complete (Mangomint sends its normal booking confirmation).
 */
const norm = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-zа-яё]/g, "");

/** Pure: among clients sharing a phone, the one whose first (or last) name matches the person booking. */
export function pickClientByName<T extends { firstName?: string; lastName?: string }>(list: T[], firstName: string, lastName: string): T | null {
  const f = norm(firstName), l = norm(lastName);
  return (
    list.find((c) => f && norm(c.firstName ?? "") === f) ??
    list.find((c) => l && norm(c.lastName ?? "") === l && (!f || norm(c.firstName ?? "").startsWith(f.slice(0, 3)))) ??
    null
  );
}

/**
 * The existing client for this booking: same phone AND matching name. A shared family phone
 * (mom's number, daughter booking) must not book on someone else's profile or card.
 */
export async function findClientForBooking(phone: string, firstName: string, lastName: string): Promise<number | null> {
  const d = digits(phone);
  const data = await mm<Record<string, unknown>>("POST", "/api/v1/appointments/client-search", {
    text: d, includePackages: false, includeMemberships: true, includeClientServiceSettings: true,
  });
  const list = ((data.clients ?? data.results ?? data.items ?? []) as { id: number; phone?: string; mobilePhone?: string; firstName?: string; lastName?: string }[])
    .filter((c) => digits(String(c.phone ?? c.mobilePhone ?? "")) === d);
  if (list.length > 1) console.log("[mangomint-staff] shared phone", JSON.stringify({ matches: list.length }));
  return pickClientByName(list, firstName, lastName)?.id ?? null;
}

export async function createExpressBooking(input: ExpressBookingInput) {
  const existingId = await findClientForBooking(input.phone, input.firstName, input.lastName);
  const clientId = existingId ?? (await createClient(input.firstName, input.lastName, input.phone));
  const confirmedNow = existingId !== null && (await clientHasValidCard(existingId).catch(() => false));
  const appt = await mm<Record<string, unknown>>("PUT", "/api/v1/appointments", {
    clientId,
    notes: input.notes ?? null,
    locationId: LOCATION_ID,
    parts: [{
      durationInMins: input.durationMins,
      serviceId: String(input.serviceId),
      ...(priceFromNotes(input.notes) ? { price: priceFromNotes(input.notes) } : {}),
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
    sendClientUpdateNotification: confirmedNow,
    ...(confirmedNow
      ? {}
      : {
          requireFinalizationSettings: {
            deadlineInMins: expressDeadlineMins(input.startLocal),
            requireCardOnFile: true,
            requirePrepay: false,
            prepayDepositFlat: null,
            prepayDepositPct: null,
          },
        }),
  });
  return { clientId, appointment: appt, confirmed: confirmedNow };
}

/** Re-sends Mangomint's "complete your booking" text; this also resets the Express Booking deadline (works on expired ones too). */
/** Current state of one appointment (deadline, cancelled, finalized), or null if it can't be read. */
export async function getAppointmentState(appointmentId: string | number): Promise<{ finalizeDeadlineAt: string | null; cancelledAt: string | null; finalizedAt: string | null } | null> {
  try {
    const d = await mm<Record<string, unknown>>("GET", `/api/v1/appointments/${appointmentId}`);
    const a = ((d.appointment ?? d) as Record<string, unknown>) || {};
    return {
      finalizeDeadlineAt: (a.finalizeDeadlineAt as string) ?? null,
      cancelledAt: (a.cancelledAt as string) ?? null,
      finalizedAt: (a.finalizedAt as string) ?? null,
    };
  } catch (err) {
    console.error("[mangomint-staff] appointment state failed", appointmentId, err);
    return null;
  }
}

/** The offer price written in Mia's notes ("Half syringe lip filler 0.5 mL $399" -> "399"). Null if none or ambiguous. */
export function priceFromNotes(notes?: string | null): string | null {
  // Per-unit / per-area / starting-at prices are not the appointment total (e.g. "Botox $11 per unit").
  if (/per\s*(unit|area|session|syringe|zone)|\/\s*unit|por\s*unidad|за\s*единиц|\bunits?\b|unidades|from\s*\$|starting|desde|от\s*\$/i.test(String(notes ?? ""))) return null;
  const all = [...String(notes ?? "").matchAll(/\$\s?(\d{1,4}(?:\.\d{2})?)(?!\d)/g)].map((m) => m[1]);
  const uniq = [...new Set(all)];
  return uniq.length === 1 ? uniq[0] : null;
}

export async function resendFinalizeText(appointmentId: string | number) {
  return mm<unknown>("POST", `/api/v1/appointments/${appointmentId}/resend-finalize-notifications`, {});
}
