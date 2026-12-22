import { Resend } from "resend";
import { sql } from "@/lib/db";
import { getMessages, listRecentConversations, type GhlConversation, type GhlMessage } from "@/lib/ghl/client";

// Every time Mia hands a chat to the team, we keep the conversation up to that point, so a
// daily audit can see why it happened and what to change in her prompt or knowledge.
// GHL's Human Handover only assigns the chat (no webhook), so capture scans recent chats for
// Mia's handoff line (fixed wording in her prompt, in English, Russian or Spanish).

const GHL_LOCATION_ID = "5GASVGwahS7rm3H7SZuC";
const LEV_EMAIL = process.env.HANDOFF_AUDIT_TO ?? "levranger@gmail.com";

/** Mia's handoff and "team will finish it" lines. Kept broad on purpose; the audit drops false matches. */
export const HANDOFF_RE = new RegExp(
  [
    "team will (message|text|call|contact|reach|confirm|get back|help)",
    "team member will",
    "someone from our team",
    "(наша )?команда (вам )?(напишет|свяжется|подтвердит|ответит|позвонит|поможет)",
    "(администратор|менеджер|специалист) (вам )?(напишет|свяжется|ответит|позвонит)",
    "(nuestro equipo|alguien del equipo|un miembro del equipo) (te |le )?(escribir[aá]|contactar[aá]|confirmar[aá]|llamar[aá]|ayudar[aá])",
  ].join("|"),
  "i",
);

export const isHandoff = (m: Pick<GhlMessage, "direction" | "body">) => m.direction === "outbound" && HANDOFF_RE.test(m.body ?? "");

type Line = { at: string; from: "client" | "kami"; text: string };

let ready: Promise<unknown> | null = null;
function ensureSchema() {
  if (!ready) {
    ready = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS mia_handoffs (
          id serial PRIMARY KEY,
          message_id text UNIQUE NOT NULL,
          conversation_id text NOT NULL,
          contact_id text,
          name text,
          channel text,
          handoff_at timestamptz NOT NULL,
          handoff_text text,
          transcript jsonb NOT NULL,
          first_reply_at timestamptz,
          category text,
          reason text,
          avoidable boolean,
          fix text,
          is_handoff boolean,
          audited_at timestamptz,
          created_at timestamptz NOT NULL DEFAULT now()
        )`;
      await sql`
        CREATE TABLE IF NOT EXISTS mia_handoff_audits (
          day date PRIMARY KEY,
          created_at timestamptz NOT NULL DEFAULT now(),
          handoffs int NOT NULL,
          report jsonb NOT NULL
        )`;
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

const isSocial = (c: GhlConversation) => /INSTAGRAM|FACEBOOK|FB|IG/i.test(`${c.type ?? ""} ${c.lastMessageType ?? ""}`);
const clean = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, 700);

/** Saves new handoffs from chats active since `sinceMs` and fills in when the team first replied. */
export async function captureHandoffs(since?: number) {
  await ensureSchema();
  // First run ever: look back a week so the first audit has data.
  const empty = ((await sql`SELECT 1 FROM mia_handoffs LIMIT 1`) as unknown[]).length === 0;
  const sinceMs = since ?? Date.now() - (empty ? 7 : 2) * 86400_000;
  const convs = (await listRecentConversations(sinceMs, 300)).filter(isSocial);
  let found = 0, saved = 0, replies = 0;
  for (const c of convs) {
    let msgs: GhlMessage[];
    try {
      msgs = (await getMessages(c.id, 60)).filter((m) => (m.body ?? "").trim() && (m.direction === "inbound" || m.direction === "outbound"));
    } catch (err) {
      console.error("[handoffs] messages failed", c.id, err);
      continue;
    }
    for (const [i, m] of msgs.entries()) {
      if (!isHandoff(m) || new Date(m.dateAdded ?? 0).getTime() < sinceMs) continue;
      found++;
      const transcript: Line[] = msgs.slice(Math.max(0, i - 19), i + 1).map((x) => ({
        at: x.dateAdded ?? "", from: x.direction === "inbound" ? "client" : "kami", text: clean(x.body),
      }));
      const reply = msgs.slice(i + 1).find((x) => x.direction === "outbound");
      const r = (await sql`
        INSERT INTO mia_handoffs (message_id, conversation_id, contact_id, name, channel, handoff_at, handoff_text, transcript, first_reply_at)
        VALUES (${m.id}, ${c.id}, ${c.contactId ?? null}, ${c.fullName ?? c.contactName ?? null}, ${c.lastMessageType ?? c.type ?? null},
          ${m.dateAdded}, ${clean(m.body)}, ${JSON.stringify(transcript)}, ${reply?.dateAdded ?? null})
        ON CONFLICT (message_id) DO UPDATE SET first_reply_at = COALESCE(mia_handoffs.first_reply_at, EXCLUDED.first_reply_at)
        RETURNING (xmax = 0) AS inserted`) as { inserted: boolean }[];
      if (r[0]?.inserted) saved++;
      else if (reply) replies++;
    }
  }
  return { conversations: convs.length, found, saved, replies };
}

// ---------- daily audit ----------

const CATEGORIES = [
  "asked_for_human", "complaint", "symptom", "booking_details_missing", "card_or_payment", "cherry_or_billing",
  "existing_visit", "question_not_in_prompt", "availability_problem", "tool_failed", "price_or_package", "other", "not_a_handoff",
] as const;

/** Fixes already shipped, so the audit doesn't re-propose them. Add a line whenever Mia gains a capability. */
const ALREADY_LIVE = [
  "2026-12-20: Mia moves and cancels existing visits herself (lookup, move, cancel actions); late arrivals get a warm reply, no handoff.",
  "2026-12-20: Express Booking holds never expire before the visit; reminders by DM; Yeva calls the day before if unconfirmed.",
  "2026-12-20 night: lookup matches phone + last name (typos ok), else phone + first name, else asks for the visit date.",
  "2026-12-20 night: collaboration requests get the link kamiaesthetics.com/collab, no handoff.",
  "2026-12-21 evening: 'am I confirmed?' -> Mia runs Check booking confirmation and, if not confirmed, says the link in Kami's text is the last step.",
].map((l) => `- ${l}`).join("\n");

const SYSTEM = `You audit handoffs by "Mia", the AI DM assistant of Kami Aesthetics (med spa in Aventura, FL: Botox, filler, laser hair removal, IPL, IV, skin). Each item is a chat up to the moment Mia told the client "our team will message you" (a handoff to a human). Find WHY she handed off and whether a better prompt, knowledge or tool would have let her finish on her own. Rules she follows: hand off only for a human request, complaint, symptom now, refusing to share name/phone or add a card, billing/Cherry/refunds, booking not found twice, or something only staff can do. Moving/cancelling visits and health questions she should handle herself.
Return JSON only:
{"items":[{"id":number,"is_handoff":boolean,"category":one of ${JSON.stringify(CATEGORIES)},"reason":"one short sentence, what the client needed","avoidable":boolean,"fix":"if avoidable: the concrete change (prompt rule, knowledge fact, or tool) in one sentence, else empty"}],
"summary":"3 to 5 sentences: patterns today, what's working, what isn't",
"proposals":[{"type":"prompt"|"knowledge"|"tool"|"process","change":"exact change to make","why":"evidence from today's chats, with counts","impact":"high"|"medium"|"low"}],
"knowledge_gaps":["facts clients asked that Mia didn't know"]}
Be concrete and short. Only propose changes backed by these chats. Never include phone numbers.
ALREADY LIVE (never propose these again; if a handoff happened BEFORE the date shown, set avoidable false and fix "fixed since <date>"):
${ALREADY_LIVE}`;

async function ai(user: string) {
  const key = process.env.MORNING_BRIEF_OPENAI_KEY ?? process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY is not set");
  const model = process.env.HANDOFF_AUDIT_MODEL ?? process.env.MORNING_BRIEF_MODEL ?? process.env.CRM_AI_MODEL ?? "gpt-4.1-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, response_format: { type: "json_object" }, messages: [{ role: "system", content: SYSTEM }, { role: "user", content: user }] }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${text.slice(0, 300)}`);
  return JSON.parse(JSON.parse(text).choices?.[0]?.message?.content ?? "{}");
}

type Row = { id: number; conversation_id: string; name: string | null; handoff_at: string; transcript: Line[]; first_reply_at: string | null };
type Report = {
  summary?: string;
  proposals?: { type: string; change: string; why: string; impact: string }[];
  knowledge_gaps?: string[];
  items?: { id: number; is_handoff: boolean; category: string; reason: string; avoidable: boolean; fix: string }[];
};

const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const nyDay = (d = new Date()) => d.toLocaleDateString("sv-SE", { timeZone: "America/New_York" });

/** Audits handoffs not yet audited (last 7 days), stores the verdicts and emails Lev. */
export async function auditHandoffs({ send = true } = {}) {
  await ensureSchema();
  const capture = await captureHandoffs().catch((e) => ({ error: String(e) }));
  const rows = (await sql`
    SELECT id, conversation_id, name, handoff_at, transcript, first_reply_at FROM mia_handoffs
    WHERE audited_at IS NULL AND handoff_at > now() - interval '7 days' ORDER BY handoff_at LIMIT 40`) as Row[];
  const day = nyDay();

  let report: Report = {};
  if (rows.length) {
    const user = rows.map((r) =>
      `### id ${r.id}${r.name ? ` (${r.name.split(" ")[0]})` : ""}, handed off ${nyDay(new Date(r.handoff_at))}\n` +
      r.transcript.map((l) => `${l.from === "client" ? "Client" : "Kami"}: ${l.text.replace(/\+?\d[\d\s().-]{8,}\d/g, "[phone]")}`).join("\n"),
    ).join("\n\n");
    report = await ai(`Handoffs to audit: ${rows.length}\n\n${user}`);
    for (const it of report.items ?? []) {
      if (!rows.some((r) => r.id === it.id)) continue;
      await sql`UPDATE mia_handoffs SET is_handoff = ${!!it.is_handoff}, category = ${it.category ?? null}, reason = ${it.reason ?? null},
        avoidable = ${!!it.avoidable}, fix = ${it.fix || null}, audited_at = now() WHERE id = ${it.id}`;
    }
    await sql`UPDATE mia_handoffs SET audited_at = now() WHERE audited_at IS NULL AND id = ANY(${rows.map((r) => r.id)})`;
  }

  const week = (await sql`
    SELECT category, count(*)::int AS n, count(*) FILTER (WHERE avoidable)::int AS avoidable
    FROM mia_handoffs WHERE is_handoff AND handoff_at > now() - interval '7 days' GROUP BY category ORDER BY n DESC`) as { category: string; n: number; avoidable: number }[];
  const real = rows.filter((r) => report.items?.find((i) => i.id === r.id)?.is_handoff !== false);
  const waits = real.filter((r) => r.first_reply_at).map((r) => (new Date(r.first_reply_at!).getTime() - new Date(r.handoff_at).getTime()) / 60000);
  const unanswered = real.filter((r) => !r.first_reply_at).length;

  await sql`INSERT INTO mia_handoff_audits (day, handoffs, report) VALUES (${day}, ${real.length}, ${JSON.stringify({ ...report, capture, waits, unanswered })})
    ON CONFLICT (day) DO UPDATE SET handoffs = EXCLUDED.handoffs, report = EXCLUDED.report, created_at = now()`;

  if (send) {
    const html = renderAudit(day, rows, report, week, waits, unanswered);
    const avoid = (report.items ?? []).filter((i) => i.is_handoff && i.avoidable).length;
    const todayN = real.filter((r) => nyDay(new Date(r.handoff_at)) === day).length;
    const r = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: `Mia Audit <${process.env.BOOKING_FROM_EMAIL ?? "bookings@kamiaesthetics.com"}>`,
      to: [LEV_EMAIL],
      subject: `Mia handoffs ${day}: ${todayN} today${real.length > todayN ? ` (+${real.length - todayN} earlier)` : ""}${real.length ? `, ${avoid} avoidable` : ""}${unanswered ? `, ${unanswered} unanswered` : ""}`,
      html,
    });
    if (r.error) throw new Error(`email failed: ${JSON.stringify(r.error)}`);
  }
  return { day, audited: rows.length, handoffs: real.length, capture, report };
}

function renderAudit(day: string, rows: Row[], rep: Report, week: { category: string; n: number; avoidable: number }[], waits: number[], unanswered: number) {
  const items = (rep.items ?? []).filter((i) => i.is_handoff);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const median = waits.length ? Math.round([...waits].sort((a, b) => a - b)[Math.floor(waits.length / 2)]) : null;
  const fmtWait = (m: number | null) => (m == null ? "no reply yet" : m < 60 ? `${Math.round(m)} min` : `${(m / 60).toFixed(1)} h`);
  const link = (convId: string) => `https://app.gohighlevel.com/v2/location/${GHL_LOCATION_ID}/conversations/conversations/${convId}`;
  const h = (t: string) => `<h3 style="font-family:Georgia,serif;font-size:16px;margin:22px 0 8px;color:#1A1A1A">${t}</h3>`;
  const p = (t: string) => `<p style="font-size:14px;line-height:1.55;color:#1A1A1A;margin:6px 0">${t}</p>`;
  return `<div style="font-family:Arial,Helvetica,sans-serif;max-width:680px;margin:0 auto;padding:16px">
<div style="font-size:11px;letter-spacing:2px;color:#C9A96E;text-transform:uppercase">Mia handoff audit · ${esc(day)}</div>
${p(`<b>${items.filter((i) => byId.get(i.id) && nyDay(new Date(byId.get(i.id)!.handoff_at)) === day).length}</b> handoff(s) today${items.some((i) => byId.get(i.id) && nyDay(new Date(byId.get(i.id)!.handoff_at)) !== day) ? ` (+${items.filter((i) => byId.get(i.id) && nyDay(new Date(byId.get(i.id)!.handoff_at)) !== day).length} from earlier days, reviewed for the first time)` : ""} · <b>${items.filter((i) => i.avoidable).length}</b> avoidable · team first reply median <b>${fmtWait(median)}</b>${unanswered ? ` · <b style="color:#B42318">${unanswered} still unanswered</b>` : ""}`)}
${rep.summary ? p(esc(rep.summary)) : rows.length ? "" : p("No handoffs today. Mia handled every chat herself.")}
${rep.proposals?.length ? h("Proposed changes (nothing changed yet)") + rep.proposals.map((x, i) => p(`<b>${i + 1}. [${esc(x.type)}, ${esc(x.impact)}]</b> ${esc(x.change)}<br><span style="color:#6B6B6B">${esc(x.why)}</span>`)).join("") : ""}
${rep.knowledge_gaps?.length ? h("Knowledge gaps") + p(rep.knowledge_gaps.map((g) => `• ${esc(g)}`).join("<br>")) : ""}
${items.length ? h("Each handoff") + items.map((i) => {
  const r = byId.get(i.id);
  const waited = r?.first_reply_at ? (new Date(r.first_reply_at).getTime() - new Date(r.handoff_at).getTime()) / 60000 : null;
  return p(`<b>${esc(r?.name?.split(" ")[0] ?? "Client")}</b> · ${r ? esc(nyDay(new Date(r.handoff_at)).slice(5)) + " · " : ""}${esc(i.category.replace(/_/g, " "))}${i.avoidable ? ` · <span style="color:#B8944F">avoidable</span>` : ""} · reply ${fmtWait(waited)}<br>${esc(i.reason)}${i.fix ? `<br><span style="color:#6B6B6B">Fix: ${esc(i.fix)}</span>` : ""}${r ? `<br><a href="${link(r.conversation_id)}" style="color:#B8944F;font-size:12px">Open chat</a>` : ""}`);
}).join("") : ""}
${week.length ? h("Last 7 days by reason") + `<table style="font-size:13px;border-collapse:collapse">${week.map((w) => `<tr><td style="padding:3px 14px 3px 0">${esc((w.category ?? "unlabeled").replace(/_/g, " "))}</td><td style="padding:3px 14px 3px 0"><b>${w.n}</b></td><td style="color:#6B6B6B">${w.avoidable} avoidable</td></tr>`).join("")}</table>` : ""}
<p style="font-size:12px;color:#6B6B6B;margin-top:24px">Nothing is changed automatically. Reply in our chat with which proposals to apply.</p>
</div>`;
}
