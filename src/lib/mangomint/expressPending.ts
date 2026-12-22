import { sql } from "@/lib/db";
import { createTask, findContactConversation, getMessages, sendDirectMessage, sendInstagramViaWorkflow } from "@/lib/ghl/client";
import { getAppointmentState, resendFinalizeText } from "@/lib/mangomint/staffApi";

// Tracks appointments Mia created with Express Booking until the client completes
// them (adds a card in Mangomint's link).
//
// What Mangomint tells us (learned Dec 13, 2026):
// - Creating a staff Express Booking sends NO webhook (it is still "pending").
// - "Appointment created" arrives only once the client completes it  -> confirmed.
// - Expiry after 24h sends NO webhook either, so we detect it from the deadline.
//
// Flow for an unconfirmed booking (Lev, Dec 20: no urgency, holds never expire before the visit):
// - New holds are created with the deadline = the visit itself, so Mangomint never auto-cancels early.
// - Older 24h holds are renewed quietly in the daytime before their deadline (Kami's text goes out again).
// - Day after booking: one gentle DM to fill in Kami's short form (no deadline, no "expires").
// - ~2 days before: a DM asking them to reply YES to confirm, with our address.
// - Morning of the day before: if still unconfirmed, a call task for Yeva (she decides to keep or release).
// No DMs or texts between 9 PM and 9 AM Miami time; they wait for the next run.
const NUDGE_AFTER_HOURS = 20;
const DEADLINE_HOURS = 24;
const YEVA_USER_ID = process.env.MORNING_BRIEF_ASSIGNEE ?? "NHvoFD7uCvjGoEiAUrQI";
const FINAL_KEY = /final|pending|complet|confirm|cardonfile|deadline/i;

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);

type Row = {
  appointment_id: string;
  contact_id: string | null;
  first_name: string;
  service: string;
  appt_local: string;
  service_id: number | null;
  staff_id: number | null;
  rehold_count: number;
};

let ready: Promise<unknown> | null = null;
function ensureSchema() {
  if (!ready) {
    ready = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS express_pending (
          appointment_id text PRIMARY KEY,
          contact_id text,
          first_name text,
          service text,
          appt_local text,
          created_at timestamptz NOT NULL DEFAULT now(),
          status text NOT NULL DEFAULT 'pending',
          status_at timestamptz,
          reminded_at timestamptz,
          signals jsonb
        )
      `;
      await sql`ALTER TABLE express_pending ADD COLUMN IF NOT EXISTS service_id int`;
      await sql`ALTER TABLE express_pending ADD COLUMN IF NOT EXISTS staff_id int`;
      await sql`ALTER TABLE express_pending ADD COLUMN IF NOT EXISTS deadline_at timestamptz`;
      await sql`ALTER TABLE express_pending ADD COLUMN IF NOT EXISTS rehold_count int NOT NULL DEFAULT 0`;
      await sql`ALTER TABLE express_pending ADD COLUMN IF NOT EXISTS lastcall_at timestamptz`;
      await sql`ALTER TABLE express_pending ADD COLUMN IF NOT EXISTS rebook_dm_at timestamptz`;
      await sql`ALTER TABLE express_pending ADD COLUMN IF NOT EXISTS nudged_at timestamptz`;
      await sql`ALTER TABLE express_pending ADD COLUMN IF NOT EXISTS sms_resends int NOT NULL DEFAULT 0`;
      await sql`ALTER TABLE express_pending ADD COLUMN IF NOT EXISTS last_sms_at timestamptz`;
      await sql`ALTER TABLE express_pending ADD COLUMN IF NOT EXISTS confirm_dm_at timestamptz`;
      await sql`ALTER TABLE express_pending ADD COLUMN IF NOT EXISTS call_task_at timestamptz`;
      await sql`ALTER TABLE express_pending ADD COLUMN IF NOT EXISTS renewed_at timestamptz`;
      await sql`ALTER TABLE express_pending ADD COLUMN IF NOT EXISTS call_kind text`;
      // Jenny Mendieta (appt 2972) was re-held by hand on Dec 13 at 10:00 AM ET and DMed; record that once.
      const fixed = await sql`
        UPDATE express_pending SET created_at = '2026-12-13T15:00:00Z', deadline_at = '2026-12-14T15:00:00Z',
          reminded_at = '2026-12-13T15:01:00Z', rehold_count = 1, service_id = 44, staff_id = 7,
          service = 'New Patient Consultation'
        WHERE contact_id = 'a1zDIuAib8yZt4xHVUzR' AND rehold_count = 0
        RETURNING appointment_id
      `;
      console.log("[express-pending] schema ready", JSON.stringify({ jennyFixed: fixed }));
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

/** Collects finalization-related fields (name -> value) up to 2 levels deep. Values are flags, dates or statuses, never personal data. */
export function finalizationSignals(appt: unknown, depth = 0, prefix = ""): Record<string, unknown> {
  const o = obj(appt);
  const out: Record<string, unknown> = {};
  if (!o || depth > 2) return out;
  for (const [k, v] of Object.entries(o)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (FINAL_KEY.test(k) && (v === null || ["boolean", "number", "string"].includes(typeof v))) out[path] = v;
    else if (obj(v)) Object.assign(out, finalizationSignals(v, depth + 1, path));
  }
  return out;
}

export async function trackExpressBooking(input: {
  appointmentId: string;
  contactId: string | null;
  firstName: string;
  service: string;
  serviceId: number;
  staffId: number;
  apptLocal: string;
  appointment: unknown;
}) {
  await ensureSchema();
  const signals = finalizationSignals(input.appointment);
  const deadline = typeof signals.finalizeDeadlineAt === "string" ? signals.finalizeDeadlineAt : null;
  console.log("[express-pending] tracking", JSON.stringify({ appointmentId: input.appointmentId, signals }));
  await sql`
    INSERT INTO express_pending (appointment_id, contact_id, first_name, service, appt_local, signals, service_id, staff_id, deadline_at)
    VALUES (${input.appointmentId}, ${input.contactId}, ${input.firstName}, ${input.service}, ${input.apptLocal},
            ${JSON.stringify({ created: signals })}, ${input.serviceId}, ${input.staffId}, ${deadline})
    ON CONFLICT (appointment_id) DO NOTHING
  `;
}

/**
 * An existing client with a card on file was booked directly (no Express link). Record it as
 * confirmed right away and send the "all set + address" DM a little after Mia's own reply.
 */
export async function trackConfirmedBooking(input: {
  appointmentId: string;
  contactId: string | null;
  firstName: string;
  service: string;
  apptLocal: string;
  serviceId: number;
  staffId: number;
}, delayMs = 20_000) {
  await ensureSchema();
  const r = (await sql`
    INSERT INTO express_pending (appointment_id, contact_id, first_name, service, appt_local, signals, service_id, staff_id, status, status_at)
    VALUES (${input.appointmentId}, ${input.contactId}, ${input.firstName}, ${input.service}, ${input.apptLocal},
            ${JSON.stringify({ created: "direct-confirmed (card on file)" })}, ${input.serviceId}, ${input.staffId}, 'confirmed', now())
    ON CONFLICT (appointment_id) DO NOTHING
    RETURNING appointment_id, contact_id, first_name, service, appt_local, service_id, staff_id, rehold_count
  `) as Row[];
  if (!r.length) return;
  if (delayMs) await new Promise((res) => setTimeout(res, delayMs));
  await dmClient(r[0], "confirmed");
}

/** Called for every Mangomint webhook. Updates tracked Express Bookings. */
export async function onMangomintWebhook(payload: unknown) {
  const root = obj(payload) ?? {};
  const cur = obj(root.appointment);
  const prev = obj(root.prevAppointment);
  const id = cur?.id ?? prev?.id;
  if (id === undefined || id === null) return;
  await ensureSchema();
  const type = String(root.webhookType ?? root.eventType ?? "").toLowerCase();
  if (type.includes("create")) {
    const r = (await sql`UPDATE express_pending SET status = 'confirmed', status_at = now() WHERE appointment_id = ${String(id)} AND status <> 'confirmed'
      RETURNING appointment_id, contact_id, first_name, service, appt_local, service_id, staff_id, rehold_count`) as Row[];
    if (r.length) {
      console.log("[express-pending] confirmed", id);
      // The client just added their card: tell them they're all set (once), so nobody keeps asking.
      await dmClient(r[0], "confirmed");
    }
    return;
  }
  if (type.includes("delete")) {
    await sql`UPDATE express_pending SET status = 'canceled', status_at = now() WHERE appointment_id = ${String(id)} AND status = 'pending'`;
  }
}

// ---------- messages ----------

type Lang = "en" | "es" | "ru";

/** Language of the chat: the client's own words first, then the language Mia has been writing in. */
export function detectLanguage(inbound: string[], outbound: string[] = []): Lang {
  const es = /[ñ¿¡]|\b(hola|gracias|quiero|cita|precio|cuánto|cuanto|por favor|buenos|buenas|estaría|sí|recibido|perfecto|claro|listo|vale|dale|mañana|horario|tu cita|para tu|estoy|confirmo)\b/i;
  const ru = /[А-Яа-яЁё]/;
  const client = inbound.join(" ");
  if (ru.test(client)) return "ru";
  if (es.test(client)) return "es";
  // Short client replies ("ok", "Recibido", emojis) say little; Mia answers in the client's language, so follow her.
  const mia = outbound.slice(-6).join(" ");
  if (ru.test(mia)) return "ru";
  if (es.test(mia)) return "es";
  return "en";
}

function whenText(apptLocal: string, lang: Lang): string {
  const [d, t] = apptLocal.split("T");
  const [y, m, day] = d.split("-").map(Number);
  const [hh, mm] = (t ?? "00:00").split(":").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, day, hh, mm));
  const time12 = dt.toLocaleTimeString("en-US", { timeZone: "UTC", hour: "numeric", minute: "2-digit" });
  if (lang === "es") {
    const wd = dt.toLocaleDateString("es-US", { timeZone: "UTC", weekday: "long" });
    const mon = dt.toLocaleDateString("es-US", { timeZone: "UTC", month: "long" });
    return `${wd} ${day} de ${mon} a las ${time12}`;
  }
  if (lang === "ru") {
    const s = dt.toLocaleDateString("ru-RU", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
    return `${s}, в ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  }
  const s = dt.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "short", day: "numeric" });
  return `${s} at ${time12}`;
}

function reminderText(lang: Lang, name: string, when: string) {
  if (lang === "es") return `¡Hola ${name}! 🤍 Te recuerdo abrir el mensaje de Kami y confirmar tu cita del ${when}. Solo toma un minuto y asegura tu horario, sin ningún cargo a menos que faltes sin avisar ✨`;
  if (lang === "ru") return `Здравствуйте${name ? `, ${name}` : ""}! 🤍 Напоминаю: откройте сообщение от Kami и подтвердите запись на ${when}. Это займёт минуту и закрепит за вами время, оплата не списывается, если вы не пропустите визит без предупреждения ✨`;
  return `Hi ${name}! 🤍 Just a friendly reminder to open the text from Kami and confirm your appointment on ${when}. It only takes a minute and holds your spot, no charge unless you miss it without notice ✨`;
}

function reholdText(lang: Lang, name: string, when: string) {
  if (lang === "es") return `¡Hola ${name}! 🤍 Vimos que el enlace para confirmar tu cita del ${when} venció, así que te volví a apartar el mismo horario. Te llegará un mensaje nuevo de Kami: ábrelo y confirma para asegurar tu cita, sin ningún cargo ✨`;
  if (lang === "ru") return `Здравствуйте${name ? `, ${name}` : ""}! 🤍 Ссылка для подтверждения записи на ${when} истекла, поэтому я снова забронировала для вас это же время. Вам придёт новое сообщение от Kami, откройте его и подтвердите запись ✨`;
  return `Hi ${name}! 🤍 The link to confirm your appointment on ${when} expired, so I held the same time for you again. You'll get a new text from Kami, just open it and confirm to lock in your spot ✨`;
}

// A few hours before the hold expires (still inside Meta's 24h reply window).
function lastCallText(lang: Lang, name: string, when: string) {
  if (lang === "es") return `¡Hola ${name}! 🤍 Tu horario del ${when} sigue apartado, pero el enlace de Kami vence en unas horas. Ábrelo y confírmalo para no perder tu cita ✨`;
  if (lang === "ru") return `Здравствуйте${name ? `, ${name}` : ""}! 🤍 Ваше время на ${when} пока за вами, но ссылка от Kami скоро истечёт. Откройте её и подтвердите, чтобы не потерять запись ✨`;
  return `Hi ${name}! 🤍 Your time on ${when} is still held, but the link from Kami expires in a few hours. Just open it and confirm so you don't lose your spot ✨`;
}

// The hold expired and couldn't be re-held: ask to rebook. Mia picks it up when they reply.
function rebookText(lang: Lang, name: string, when: string, service?: string | null) {
  const svc = (service ?? "").trim();
  if (lang === "es") return `¡Hola ${name}! 🤍 Tu reserva del ${when} venció antes de confirmarse. ¿Quieres que te busque un nuevo horario${svc ? ` para tu ${svc}` : ""}? Respóndeme y te paso las opciones ✨`;
  if (lang === "ru") return `Здравствуйте${name ? `, ${name}` : ""}! 🤍 Бронь на ${when} истекла до подтверждения. Подобрать вам новое время${svc ? ` (${svc})` : ""}? Напишите, и я пришлю свободные варианты ✨`;
  return `Hi ${name}! 🤍 Your hold for ${when} expired before it was confirmed. Want me to find you a new time${svc ? ` for your ${svc}` : ""}? Just reply and I'll send you the openings ✨`;
}

// Day after booking: the link is the client's health form + consent (and saves their details),
// so the provider can review it before the visit. Clear ask, no deadline (holds don't expire).
function nudgeText(lang: Lang, name: string, when: string) {
  if (lang === "es") return `¡Hola ${name}! 🤍 Sigo guardando tu cita del ${when}. Solo falta confirmarla con el enlace del mensaje de texto de Kami. También incluye un formulario corto de salud y consentimiento, para que tu especialista lo revise antes y tenga todo listo para ti ✨ Si no lo encuentras, escríbeme por aquí.`;
  if (lang === "ru") return `Здравствуйте${name ? `, ${name}` : ""}! 🤍 Я держу за вами запись на ${when}. Осталось только подтвердить её по ссылке из SMS от Kami. Там же короткая анкета о здоровье и согласие, чтобы специалист заранее всё посмотрел и подготовился к вашему визиту ✨ Если не нашли сообщение, напишите мне здесь.`;
  return `Hi ${name}! 🤍 I'm still holding ${when} for you. The last step is confirming it through the link in Kami's text. It also has a short health form and consent, so your specialist can review it ahead of time and have everything ready for you ✨ If you can't find it, just message me here.`;
}

// About 2 days before, still unconfirmed: same ask, framed as preparing for the visit. No deadline, no threat.
function confirmAskText(lang: Lang, name: string, when: string) {
  if (lang === "es") return `${name ? `${name}, t` : "T"}u cita del ${when} sigue esperando tu confirmación 🤍 Confírmala con el enlace del mensaje de Kami, que también incluye un formulario corto de salud y consentimiento para prepararnos para tu visita. Si tienes algún problema con el enlace, dime y te ayudo ✨`;
  if (lang === "ru") return `${name ? `${name}, в` : "В"}аша запись на ${when} всё ещё ждёт подтверждения 🤍 Подтвердите её, пожалуйста, по ссылке из SMS от Kami, там же короткая анкета о здоровье и согласие, чтобы мы подготовились к визиту. Если со ссылкой что-то не так, напишите мне, я помогу ✨`;
  return `${name ? `${name}, y` : "Y"}our spot on ${when} is still waiting for your confirmation 🤍 Please confirm it through the link in Kami's text, which also has a short health form and consent so we can get everything ready for your visit. Any trouble with the link, just tell me and I'll help ✨`;
}

/** Did the client answer yes after our confirm request? */
export function saidYes(msgs: { direction?: string; body?: string; dateAdded?: string }[], sinceIso: string | null): boolean {
  const since = sinceIso ? Date.parse(sinceIso) : 0;
  return msgs.some((m) => m.direction === "inbound" && (!m.dateAdded || Date.parse(m.dateAdded) >= since) &&
    /^\s*(yes+|yep|yeah|confirm(ed)?|s[ií]|claro|confirmo|да|подтверждаю|👍|✅)(?=$|[\s,.!?¡)])|(i'?ll be there|see you|ahí estaré|буду)/i.test(m.body ?? ""));
}

// Full Google Maps link (never a shortened link; Meta treats those as a scam signal).
const MAPS_LINK = "https://www.google.com/maps/search/?api=1&query=Kami+Aesthetics+2999+NE+191st+St+Suite+906+Aventura+FL+33180";

function confirmedText(lang: Lang, name: string, when: string) {
  if (lang === "es") return `¡Listo${name ? `, ${name}` : ""}! 🤍 Tu cita del ${when} está confirmada. Te esperamos en Kami Aesthetics: 2999 NE 191st St, Suite 906 (piso 9), Aventura, frente a Aventura Mall. Estacionamiento gratis abajo. Mapa: ${MAPS_LINK} ✨ Si algo cambia, escríbenos por aquí con 24 horas de anticipación.`;
  if (lang === "ru") return `Готово${name ? `, ${name}` : ""}! 🤍 Ваша запись на ${when} подтверждена. Ждём вас в Kami Aesthetics: 2999 NE 191st St, Suite 906 (9 этаж), Aventura, напротив Aventura Mall. Бесплатная парковка внизу. Карта: ${MAPS_LINK} ✨ Если планы изменятся, напишите нам здесь за 24 часа.`;
  return `You're all set${name ? `, ${name}` : ""}! 🤍 Your appointment on ${when} is confirmed. We'll be waiting for you at Kami Aesthetics: 2999 NE 191st St, Suite 906 (9th floor), Aventura, across from Aventura Mall. Free parking downstairs. Map: ${MAPS_LINK} ✨ If anything changes, just message us here at least 24 hours ahead.`;
}

/** True if we already sent the client our address/map in the last 2 days (only done once they're confirmed).
 *  Deliberately not "all set": Mia sometimes says that while the time is only held. */
export function alreadyToldAllSet(msgs: { direction?: string; body?: string; dateAdded?: string }[]): boolean {
  const since = Date.now() - 48 * 3600 * 1000;
  return msgs.some((m) => {
    if (m.direction !== "outbound") return false;
    if (m.dateAdded && Date.parse(m.dateAdded) < since) return false;
    return /Suite 906|2999 NE 191|google\.com\/maps|maps\.app\.goo|goo\.gl\/maps/i.test(m.body ?? "");
  });
}

function channelFor(lastMessageType?: string): "IG" | "FB" | "SMS" | null {
  const t = (lastMessageType ?? "").toUpperCase();
  if (t.includes("INSTAGRAM")) return "IG";
  if (t.includes("FACEBOOK") || t.includes("MESSENGER")) return "FB";
  if (t.includes("SMS")) return "SMS";
  return null;
}

/** DMs a contact in their language on the channel they last used. Returns false if it couldn't. */
async function dmClient(r: Row, kind: "reminder" | "rehold" | "confirmed" | "lastcall" | "rebook" | "nudge" | "confirmAsk"): Promise<boolean> {
  if (!r.contact_id) return false;
  try {
    const conv = await findContactConversation(r.contact_id);
    const type = channelFor(conv?.lastMessageType);
    if (!conv || !type) {
      console.error("[express-pending] no DM channel", r.appointment_id, conv?.lastMessageType);
      return false;
    }
    const msgs = await getMessages(conv.id, 30);
    if (kind === "confirmed" && alreadyToldAllSet(msgs)) {
      console.log("[express-pending] confirmation already in thread, not repeating", r.appointment_id);
      return true;
    }
    const lang = detectLanguage(
      msgs.filter((m) => m.direction === "inbound").map((m) => m.body ?? ""),
      msgs.filter((m) => m.direction === "outbound").map((m) => m.body ?? ""),
    );
    const name = (r.first_name || "").trim() || (lang === "es" ? "linda" : lang === "ru" ? "" : "Love");
    const when = whenText(r.appt_local, lang);
    const text =
      kind === "reminder" ? reminderText(lang, name, when)
      : kind === "confirmed" ? confirmedText(lang, (r.first_name || "").trim(), when)
      : kind === "lastcall" ? lastCallText(lang, name, when)
      : kind === "rebook" ? rebookText(lang, name, when, r.service)
      : kind === "nudge" ? nudgeText(lang, name, when)
      : kind === "confirmAsk" ? confirmAskText(lang, name, when)
      : reholdText(lang, name, when);
    // Instagram goes through the GHL workflow so it counts as a workflow message and Mia keeps
    // replying in this thread. Other channels still use the direct API.
    if (type === "IG") await sendInstagramViaWorkflow(r.contact_id, text);
    else await sendDirectMessage(r.contact_id, type, text);
    console.log("[express-pending] DM sent", JSON.stringify({ appointmentId: r.appointment_id, kind, lang, type }));
    return true;
  } catch (err) {
    console.error("[express-pending] DM failed", r.appointment_id, err);
    return false;
  }
}

async function yevaTask(r: Row, title: string, body: string) {
  if (!r.contact_id) return;
  try {
    await createTask(r.contact_id, { title, body, dueDate: new Date(Date.now() + 30 * 60 * 1000).toISOString(), assignedTo: YEVA_USER_ID });
  } catch (err) {
    console.error("[express-pending] task failed", r.appointment_id, err);
  }
}

// ---------- availability ----------

function toHHMM(v: unknown): string | null {
  if (typeof v === "string") {
    const m = v.match(/(\d{1,2}):(\d{2})/);
    return m ? `${m[1].padStart(2, "0")}:${m[2]}` : null;
  }
  if (typeof v === "number" && v >= 0 && v < 1440) return `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`;
  const o = obj(v);
  if (o) for (const k of ["time", "startTime", "start", "localTime", "startAtLocal", "value"]) { const r = toHHMM(o[k]); if (r) return r; }
  return null;
}

/** true = slot is free, false = taken, null = couldn't tell (then we don't auto re-hold). */
export async function slotIsFree(serviceId: number, staffId: number, apptLocal: string): Promise<boolean | null> {
  const [date, time] = apptLocal.split("T");
  try {
    const res = await fetch("https://booking.mangomint.com/api/v1/booking/service-providers/availability", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Mt-Booking-CompanyId": "757197",
        "X-Mt-Booking-LocationId": "1",
        "X-Mt-Api-Version-Flags": "GroupServicesAware",
      },
      body: JSON.stringify({ numDays: 1, startDate: date, services: [{ serviceId, staffId }] }),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Obj;
    return slotInDay(data, date, time);
  } catch (err) {
    console.error("[express-pending] availability failed", err);
    return null;
  }
}

/** Pure: reads one day of Mangomint's availability answer (the days sit at the top level; older answers had a "result" wrapper). */
export function slotInDay(data: Obj, date: string, time: string): boolean | null {
  const day = obj(obj(data.availabilityByDays ?? obj(data.result)?.availabilityByDays)?.[date]);
  if (!day) {
    console.error("[express-pending] availability answer has no such day", JSON.stringify({ date, keys: Object.keys(data) }));
    return null;
  }
  const slots = new Set<string>();
  for (const v of Object.values(day)) if (Array.isArray(v)) for (const s of v) { const t = toHHMM(s); if (t) slots.add(t); }
  if (slots.size === 0) {
    console.log("[express-pending] no parsable slots", JSON.stringify({ date, keys: Object.keys(day), sample: JSON.stringify(day).slice(0, 300) }));
    return Number(day.slotsAvailable ?? -1) === 0 ? false : null;
  }
  return slots.has(time.slice(0, 5));
}

function miamiHour() {
  return Number(new Date().toLocaleString("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false }));
}

// ---------- sweep ----------

/** Reminds, re-holds or hands off unconfirmed Express Bookings. Safe to call often (rows are claimed atomically). */
/**
 * Second channel: ask Mangomint to re-send its own "complete your booking" text
 * (same business number, same link). Also re-checks the hold first, so a client who
 * already confirmed gets neither the text nor the DM. Returns false if no reminder should go out.
 */
async function stillPendingAndResendSms(r: Row): Promise<boolean> {
  const st = await getAppointmentState(r.appointment_id).catch(() => null);
  if (st?.finalizedAt) {
    await sql`UPDATE express_pending SET status = 'confirmed', status_at = now() WHERE appointment_id = ${r.appointment_id}`;
    return false;
  }
  if (st?.cancelledAt) return false;
  if (!st) return true; // can't read Mangomint right now: still send the DM, skip the text
  try {
    await resendFinalizeText(r.appointment_id);
    const st2 = await getAppointmentState(r.appointment_id).catch(() => null);
    await sql`UPDATE express_pending SET sms_resends = sms_resends + 1, last_sms_at = now(),
      deadline_at = coalesce(${st2?.finalizeDeadlineAt ?? null}, deadline_at) WHERE appointment_id = ${r.appointment_id}`;
    console.log("[express-pending] link text re-sent", r.appointment_id);
  } catch (err) {
    console.error("[express-pending] link text resend failed", r.appointment_id, err);
  }
  return true;
}

export async function sweepUnconfirmed(): Promise<number> {
  await ensureSchema();
  // Catch confirmations whose webhook arrived before this logic existed (or raced the insert).
  await sql`
    UPDATE express_pending ep SET status = 'confirmed', status_at = now()
    WHERE ep.status IN ('pending', 'expiring', 'expired') AND EXISTS (
      SELECT 1 FROM mangomint_events e
      WHERE e.event_type ILIKE '%creat%'
        AND e.payload->'appointment'->>'id' = ep.appointment_id
    )
  `.catch((err) => console.error("[express-pending] backfill failed", err));

  const h = miamiHour();
  if (!(h >= 8 && h < 21)) return 0;
  let acted = 0;

  const day = h >= 9 && h < 21;

  // 0. Old 24h holds: renew quietly (daytime) before the deadline so they never expire before the visit.
  if (day) {
    const renew = (await sql`
      SELECT appointment_id, contact_id, first_name, service, appt_local, service_id, staff_id, rehold_count FROM express_pending
      WHERE status = 'pending'
        AND coalesce(deadline_at, created_at + interval '24 hours') < now() + interval '12 hours'
        AND (renewed_at IS NULL OR renewed_at < now() - interval '20 hours')
        AND appt_local > to_char((now() + interval '14 hours') AT TIME ZONE 'America/New_York', 'YYYY-MM-DD"T"HH24:MI')
    `) as Row[];
    for (const r of renew) {
      const st = await getAppointmentState(r.appointment_id);
      if (st?.finalizedAt) { await sql`UPDATE express_pending SET status = 'confirmed', status_at = now() WHERE appointment_id = ${r.appointment_id}`; continue; }
      if (!st) continue;
      const dl = st.finalizeDeadlineAt ? Date.parse(st.finalizeDeadlineAt) : 0;
      if (!st.cancelledAt && dl > Date.now() + 12 * 3600e3) {
        await sql`UPDATE express_pending SET deadline_at = ${st.finalizeDeadlineAt} WHERE appointment_id = ${r.appointment_id}`;
        continue;
      }
      if (st.cancelledAt) continue; // handled by the expired step below
      try {
        await resendFinalizeText(r.appointment_id);
        const st2 = await getAppointmentState(r.appointment_id);
        await sql`UPDATE express_pending SET renewed_at = now(), rehold_count = rehold_count + 1,
          deadline_at = ${st2?.finalizeDeadlineAt ?? null} WHERE appointment_id = ${r.appointment_id}`;
        acted++;
        console.log("[express-pending] renewed before deadline", r.appointment_id, st2?.finalizeDeadlineAt);
      } catch (err) {
        console.error("[express-pending] renew failed", r.appointment_id, err);
      }
    }
  }

  // 1. Day after booking: one gentle DM to fill in Kami's form (only if the visit is 1.5+ days away).
  if (day) {
    const nudge = (await sql`
      UPDATE express_pending SET nudged_at = now(), reminded_at = coalesce(reminded_at, now())
      WHERE status = 'pending' AND nudged_at IS NULL AND reminded_at IS NULL
        AND created_at < now() - make_interval(hours => ${NUDGE_AFTER_HOURS})
        AND appt_local > to_char((now() + interval '36 hours') AT TIME ZONE 'America/New_York', 'YYYY-MM-DD"T"HH24:MI')
      RETURNING appointment_id, contact_id, first_name, service, appt_local, service_id, staff_id, rehold_count
    `) as Row[];
    for (const r of nudge) {
      if (!(await stillPendingAndResendSms(r))) continue;
      acted++;
      await dmClient(r, "nudge");
    }
  }

  // 2. About 3 days before, still unconfirmed: ask again to confirm through Kami's link.
  // (Was 18 to 54 hours before. Moved Dec 22 2026 because Mangomint now sends its own
  // reminder text and confirmation email 2 days before, so the two don't land the same day.)
  if (day) {
    const ask = (await sql`
      UPDATE express_pending SET confirm_dm_at = now()
      WHERE status = 'pending' AND confirm_dm_at IS NULL
        AND appt_local > to_char((now() + interval '54 hours') AT TIME ZONE 'America/New_York', 'YYYY-MM-DD"T"HH24:MI')
        AND appt_local < to_char((now() + interval '78 hours') AT TIME ZONE 'America/New_York', 'YYYY-MM-DD"T"HH24:MI')
        AND created_at < now() - interval '6 hours'
      RETURNING appointment_id, contact_id, first_name, service, appt_local, service_id, staff_id, rehold_count
    `) as Row[];
    for (const r of ask) {
      if (!(await stillPendingAndResendSms(r))) continue;
      acted++;
      await dmClient(r, "confirmAsk");
    }
  }

  // 3. Morning of the day before: still unconfirmed -> call task for Yeva (she decides to keep or release).
  if (h >= 8 && h < 13) {
    const tomorrow = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(Date.now() + 24 * 3600e3));
    const call = (await sql`
      UPDATE express_pending SET call_task_at = now()
      WHERE status = 'pending' AND call_task_at IS NULL AND left(appt_local, 10) = ${tomorrow}
        AND created_at < now() - interval '12 hours'
      RETURNING appointment_id, contact_id, first_name, service, appt_local, service_id, staff_id, rehold_count, confirm_dm_at
    `) as (Row & { confirm_dm_at: string | null })[];
    for (const r of call) {
      acted++;
      const st = await getAppointmentState(r.appointment_id).catch(() => null);
      if (st?.finalizedAt) { await sql`UPDATE express_pending SET status = 'confirmed', status_at = now() WHERE appointment_id = ${r.appointment_id}`; continue; }
      let yes = false;
      try {
        const conv = r.contact_id ? await findContactConversation(r.contact_id) : null;
        if (conv) yes = saidYes(await getMessages(conv.id, 30), r.confirm_dm_at);
      } catch { /* treat as no answer */ }
      await sql`UPDATE express_pending SET call_kind = ${yes ? "dm_yes" : "call"} WHERE appointment_id = ${r.appointment_id}`;
      const when = r.appt_local.replace("T", " at ");
      await yevaTask(
        r,
        yes ? `Confirmed by DM, no card yet: ${r.first_name} tomorrow` : `Call to confirm: ${r.first_name}, tomorrow ${r.appt_local.slice(11)}`,
        yes
          ? `${r.first_name} replied YES to come ${when} for ${r.service}, but hasn't filled in Kami's form (no card on file). No call needed unless you want the card; keep the appointment.`
          : `${r.first_name} has ${r.service} ${when} and hasn't filled in Kami's form or replied to our confirm message. Please call or text to confirm. If you can't reach them by early afternoon, you decide whether to keep the slot or cancel it in Mangomint (cancel as Normal, no fee).`,
      );
    }
  }

  // 2. Expired: claim rows past their deadline whose appointment is still in the future.
  const expired = (await sql`
    UPDATE express_pending SET status = 'expiring', status_at = now()
    WHERE status = 'pending'
      AND coalesce(deadline_at, created_at + interval '24 hours') < now()
      AND appt_local > to_char(now() AT TIME ZONE 'America/New_York', 'YYYY-MM-DD"T"HH24:MI')
    RETURNING appointment_id, contact_id, first_name, service, appt_local, service_id, staff_id, rehold_count
  `) as Row[];
  for (const r of expired) {
    acted++;
    // Check Mangomint first: someone may have confirmed it or re-held it by hand.
    const st = await getAppointmentState(r.appointment_id);
    if (st?.finalizedAt) {
      await sql`UPDATE express_pending SET status = 'confirmed', status_at = now() WHERE appointment_id = ${r.appointment_id}`;
      continue;
    }
    if (st && !st.cancelledAt && st.finalizeDeadlineAt && new Date(st.finalizeDeadlineAt).getTime() > Date.now()) {
      await sql`UPDATE express_pending SET status = 'pending', status_at = now(), deadline_at = ${st.finalizeDeadlineAt},
        lastcall_at = NULL, rehold_count = GREATEST(rehold_count, 1) WHERE appointment_id = ${r.appointment_id}`;
      console.log("[express-pending] re-held outside the server, deadline updated", r.appointment_id);
      continue;
    }
    let reheld = false;
    if (r.rehold_count < 1 && r.service_id && r.staff_id) {
      const free = await slotIsFree(r.service_id, r.staff_id, r.appt_local);
      if (free === true) {
        try {
          await resendFinalizeText(r.appointment_id);
          await sql`
            UPDATE express_pending SET status = 'pending', status_at = now(), created_at = now(),
              deadline_at = now() + make_interval(hours => ${DEADLINE_HOURS}), reminded_at = now(), rehold_count = rehold_count + 1
            WHERE appointment_id = ${r.appointment_id}
          `;
          reheld = true;
          console.log("[express-pending] re-held", r.appointment_id);
          await dmClient(r, "rehold");
        } catch (err) {
          console.error("[express-pending] re-hold failed", r.appointment_id, err);
        }
      } else {
        console.log("[express-pending] not re-holding", JSON.stringify({ appointmentId: r.appointment_id, free }));
      }
    }
    if (!reheld) {
      await sql`UPDATE express_pending SET status = 'expired', status_at = now() WHERE appointment_id = ${r.appointment_id}`;
      // Ask the client to rebook (Mia takes it from their reply). Night hours wait for the morning task instead.
      const dmOk = miamiHour() >= 8 && miamiHour() < 21 ? await dmClient(r, "rebook") : false;
      if (dmOk) await sql`UPDATE express_pending SET rebook_dm_at = now() WHERE appointment_id = ${r.appointment_id}`;
      await yevaTask(
        r,
        `Express Booking expired: ${r.first_name}`,
        `${r.first_name}'s ${r.service} on ${r.appt_local.replace("T", " at ")} expired without confirmation` +
          (r.rehold_count ? " (already re-held once)" : "") +
          (dmOk
            ? `. I DMed them asking to pick a new time, Mia will rebook them if they reply. Only step in if they don't answer by tomorrow.`
            : `. I could not DM them. If the time is still open use Resend Text To Complete on the canceled appointment in Mangomint (it resets the deadline), or offer a new time in the DM.`),
      );
    }
  }
  return acted;
}

/** A visit Mia booked was moved or canceled on request: keep tracking in step so no reminder or "hold expired" DM goes out. */
export async function syncTracked(appointmentId: string, change: { movedTo?: string; canceled?: boolean }) {
  await ensureSchema();
  if (change.canceled) await sql`UPDATE express_pending SET status = 'canceled', status_at = now() WHERE appointment_id = ${appointmentId}`;
  else if (change.movedTo) await sql`UPDATE express_pending SET appt_local = ${change.movedTo} WHERE appointment_id = ${appointmentId}`;
}

export async function listTracked(limit = 10) {
  await ensureSchema();
  return (await sql`
    SELECT appointment_id, status, created_at, deadline_at, reminded_at, rehold_count
    FROM express_pending ORDER BY created_at DESC LIMIT ${limit}
  `) as unknown[];
}

/** Latest Express Booking for a GHL contact: used by Mia to answer "did my booking go through?". */
export async function latestForContact(contactId: string) {
  await ensureSchema();
  await sweepUnconfirmed().catch(() => 0);
  const rows = (await sql`
    SELECT status, service, appt_local FROM express_pending
    WHERE contact_id = ${contactId} ORDER BY created_at DESC LIMIT 1
  `) as { status: string; service: string; appt_local: string }[];
  return rows[0] ?? null;
}
export const _test = { whenText, detectLanguage, reminderText, reholdText, confirmedText, channelFor, toHHMM, alreadyToldAllSet };



/** Express Booking counts for the morning brief (holds created in the last `days` days). */
export async function expressStats(days = 1) {
  await ensureSchema();
  const rows = (await sql`
    SELECT status, count(*)::int AS n, count(*) FILTER (WHERE rehold_count > 0)::int AS reheld,
      count(*) FILTER (WHERE rebook_dm_at IS NOT NULL)::int AS rebook_dm
    FROM express_pending WHERE created_at > now() - make_interval(days => ${days})
    GROUP BY status
  `) as { status: string; n: number; reheld: number; rebook_dm: number }[];
  const by = (k: string) => rows.find((r) => r.status === k)?.n ?? 0;
  return {
    total: rows.reduce((a, r) => a + r.n, 0),
    confirmed: by("confirmed"),
    pending: by("pending") + by("expiring"),
    expired: by("expired"),
    canceled: by("canceled"),
    reheld: rows.reduce((a, r) => a + r.reheld, 0),
    rebookDm: rows.reduce((a, r) => a + r.rebook_dm, 0),
  };
}

const nyNowLocal = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()).replace(" ", "T");

/** Holds whose visit is within the next `hours` and that are still not confirmed (capacity risk). */
export async function upcomingUnconfirmed(hours = 48) {
  await ensureSchema();
  const now = nyNowLocal();
  const until = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(Date.now() + hours * 3600e3)).replace(" ", "T");
  return (await sql`
    SELECT appointment_id, first_name, service, appt_local, staff_id, confirm_dm_at, call_kind
    FROM express_pending WHERE status = 'pending' AND appt_local > ${now} AND appt_local <= ${until}
    ORDER BY appt_local
  `) as { appointment_id: string; first_name: string; service: string; appt_local: string; staff_id: number | null; confirm_dm_at: string | null; call_kind: string | null }[];
}

/** Per-hold rows and totals for the no-expiry experiment audit (holds created on or after `since`, YYYY-MM-DD). */
export async function expressAudit(since: string) {
  await ensureSchema();
  const rows = (await sql`
    SELECT appointment_id, first_name, service, staff_id, appt_local, created_at, status, status_at, rehold_count,
      nudged_at, confirm_dm_at, sms_resends, call_task_at, call_kind, renewed_at, signals->>'created' AS created_kind
    FROM express_pending WHERE created_at >= ${since}::date ORDER BY created_at
  `) as Record<string, unknown>[];
  const toMs = (local: string) => new Date(local + ":00-05:00").getTime();
  const out = rows
    .filter((r) => r.created_kind !== "direct-confirmed (card on file)")
    .map((r) => {
      const created = new Date(String(r.created_at)).getTime();
      const visit = toMs(String(r.appt_local));
      const confirmedAt = r.status === "confirmed" && r.status_at ? new Date(String(r.status_at)).getTime() : null;
      return {
        id: r.appointment_id, name: r.first_name, service: r.service, staffId: r.staff_id, visit: r.appt_local, status: r.status,
        leadDays: +((visit - created) / 864e5).toFixed(1),
        hoursToConfirm: confirmedAt ? +((confirmedAt - created) / 36e5).toFixed(1) : null,
        unconfirmedAt48h: visit - created > 48 * 3600e3 && (!confirmedAt || confirmedAt > visit - 48 * 3600e3),
        nudged: !!r.nudged_at, smsResends: r.sms_resends ?? 0, askedYes: !!r.confirm_dm_at, callTask: r.call_kind ?? (r.call_task_at ? "yes" : null), renewed: !!r.renewed_at,
      };
    });
  const n = out.length, conf = out.filter((r) => r.status === "confirmed");
  const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : null);
  const near = out.filter((r) => r.leadDays < 3), far = out.filter((r) => r.leadDays >= 3);
  return {
    since, holds: n,
    confirmed: conf.length, confirmedPct: pct(conf.length, n),
    within1hPct: pct(conf.filter((r) => (r.hoursToConfirm ?? 99) <= 1).length, n),
    nearConfirmedPct: pct(near.filter((r) => r.status === "confirmed").length, near.length), nearN: near.length,
    farConfirmedPct: pct(far.filter((r) => r.status === "confirmed").length, far.length), farN: far.length,
    canceled: out.filter((r) => r.status === "canceled").length,
    unconfirmedAt48h: out.filter((r) => r.unconfirmedAt48h).length,
    callTasks: out.filter((r) => r.callTask === "call").length, dmYes: out.filter((r) => r.callTask === "dm_yes").length,
    rows: out,
  };
}
