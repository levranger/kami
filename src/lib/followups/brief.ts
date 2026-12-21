import { sql } from "@/lib/db";
import { createTask, getContact, getMessages, listRecentConversations, type GhlConversation } from "@/lib/ghl/client";
import { digitsOnly } from "@/lib/mangomint/parse";
import { expressStats, upcomingUnconfirmed } from "@/lib/mangomint/expressPending";

// Morning follow-up brief for the Kami team.
// Reads recent Instagram/Facebook chats from GoHighLevel, asks the AI which ones
// need a human today (promised a date, ghosted after price/times, waiting on us),
// creates GHL tasks for Yeva and emails her one summary. Never messages clients.

const TZ = "America/New_York";
const YEVA_USER_ID = process.env.MORNING_BRIEF_ASSIGNEE ?? "NHvoFD7uCvjGoEiAUrQI";
const SKIP_TAGS = ["stop bot", "not-a-client", "not a client"];
const LOOKBACK_DAYS = 30;

export type Kind = "waiting_on_us" | "promised_date" | "ghosted";
export type BriefItem = {
  kind: Kind;
  contactId: string;
  conversationId: string;
  name: string;
  dueDate: string; // YYYY-MM-DD
  reason: string;
  lastClientMessage: string;
  suggestedReply: string;
  language: string;
  taskId?: string | null;
  skippedDuplicate?: boolean;
};

export const todayMiami = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());

let schemaReady: Promise<unknown> | null = null;
function ensureSchema() {
  if (!schemaReady) {
    schemaReady = sql`
      CREATE TABLE IF NOT EXISTS followup_tasks (
        id bigserial PRIMARY KEY,
        conversation_id text NOT NULL,
        contact_id text NOT NULL,
        kind text NOT NULL,
        due_date text NOT NULL,
        task_id text,
        created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (conversation_id, kind, due_date)
      )
    `.catch((e) => {
      schemaReady = null;
      throw e;
    });
  }
  return schemaReady;
}

// Returns true only for the first caller each Miami day.
export async function claimTodaysRun(): Promise<boolean> {
  await sql`CREATE TABLE IF NOT EXISTS morning_brief_runs (run_date text PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now())`;
  const rows = (await sql`
    INSERT INTO morning_brief_runs (run_date) VALUES (${todayMiami()})
    ON CONFLICT (run_date) DO NOTHING
    RETURNING run_date
  `) as unknown[];
  return rows.length > 0;
}

async function alreadyTasked(item: BriefItem): Promise<boolean> {
  await ensureSchema();
  // Same promised date already tasked, or a ghost/waiting task in the last few days.
  const days = item.kind === "promised_date" ? 365 : item.kind === "ghosted" ? 6 : 2;
  const rows = (await sql`
    SELECT 1 FROM followup_tasks
    WHERE conversation_id = ${item.conversationId}
      AND kind = ${item.kind}
      AND (${item.kind} <> 'promised_date' OR due_date = ${item.dueDate})
      AND created_at > now() - make_interval(days => ${days})
    LIMIT 1
  `) as unknown[];
  return rows.length > 0;
}

async function recordTask(item: BriefItem, taskId: string | null) {
  await ensureSchema();
  await sql`
    INSERT INTO followup_tasks (conversation_id, contact_id, kind, due_date, task_id)
    VALUES (${item.conversationId}, ${item.contactId}, ${item.kind}, ${item.dueDate}, ${taskId})
    ON CONFLICT (conversation_id, kind, due_date) DO NOTHING
  `;
}

async function upcomingAppointment(phone: string | undefined): Promise<string | null> {
  const digits = digitsOnly(phone);
  if (digits.length < 10) return null;
  try {
    const rows = (await sql`
      SELECT appt_date, appt_time, services FROM mangomint_appointments
      WHERE phone_digits = ${digits} AND status <> 'canceled' AND appt_date >= ${todayMiami()}
      ORDER BY appt_date LIMIT 1
    `) as { appt_date: string; appt_time: string | null; services: string[] }[];
    const r = rows[0];
    return r ? `${r.services.join(", ")} on ${r.appt_date} ${r.appt_time ?? ""}`.trim() : null;
  } catch {
    return null;
  }
}

const isSocial = (c: GhlConversation) =>
  /INSTAGRAM|FACEBOOK|FB|IG/i.test(`${c.type ?? ""} ${c.lastMessageType ?? ""}`);

function fmt(ts: string | undefined) {
  if (!ts) return "?";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  }).format(new Date(ts));
}

const SYSTEM = `You review Instagram/Facebook DM chats for Kami Aesthetics, a med spa in Aventura, FL (Botox, filler, laser hair removal, IPL, IV, skin). "Client" lines are the lead, "Kami" lines are our team or our AI assistant Mia. Decide if a human on our team should act on this chat TODAY and return JSON only.

Categories:
- "waiting_on_us": the client's last message asks something or expects an answer and nobody from Kami has answered it yet (ignore pure "thank you", "ok", emojis, or goodbyes). NOT for live arrival or logistics messages ("I'm here", "on my way", "coming up", "I'm on the 9th floor", "running late") that are more than a few hours old: those were handled in person.
- "promised_date": the client said they would get back, decide, confirm, book or come in by a specific time ("I'll let you know by Dec 10", "after the holidays", "next week", "when I'm back in Miami on the 15th", "after my paycheck Friday"). due_date = that date in YYYY-MM-DD (resolve relative dates from the chat dates; "after the holidays" = 2027-01-05; "next week" = Monday of next week). Only use this if no booking happened after the promise.
- "ghosted": Kami sent the last message (a price, times, or the name and phone ask), the client was clearly interested before, and has been silent for the number of days given (2 to 7 days). Not if they said no, booked, or asked us to stop.
- "none": anything else (booked, said no, not a client, vendor or spam, chat finished, silent less than 2 days after our message, already handled).

Return: {"kind": "...", "due_date": "YYYY-MM-DD or null", "reason": "one short English sentence for our admin", "last_client_message": "short quote", "language": "English|Russian|Spanish|...", "suggested_reply": "a short personal message our admin can send, in the client's language, using their first name if known, naming the exact service they asked about, 1 to 3 sentences, 1 or 2 emojis from 🤍 ✨ 💕 😊, NO dashes of any kind, never invent prices, discounts or times; for promised_date gently pick up on what they said; for ghosted bring something new (value, payment plans with Cherry, free consultation) and end with an easy question"}. For "none" leave the other fields empty.`;

async function classify(transcript: string, ctx: string): Promise<{
  kind: Kind | "none"; due_date: string | null; reason: string; last_client_message: string; language: string; suggested_reply: string;
}> {
  const key = process.env.MORNING_BRIEF_OPENAI_KEY ?? process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY is not set");
  const model = process.env.MORNING_BRIEF_MODEL ?? process.env.CRM_AI_MODEL ?? "gpt-4.1-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: `${ctx}\n\nChat (oldest first):\n${transcript}` },
      ],
    }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${text.slice(0, 300)}`);
  const json = JSON.parse(text);
  return JSON.parse(json.choices?.[0]?.message?.content ?? "{}");
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
      }
    }),
  );
  return out;
}

export async function buildBrief({ dryRun }: { dryRun: boolean }) {
  const today = todayMiami();
  const now = Date.now();
  const convs = (await listRecentConversations(now - LOOKBACK_DAYS * 86400_000)).filter(isSocial);
  const errors: string[] = [];
  let reviewed = 0;

  const results = await mapLimit(convs, 5, async (c): Promise<BriefItem | null> => {
    try {
      if ((c.tags ?? []).some((t) => SKIP_TAGS.includes(t.toLowerCase()))) return null;
      const msgs = (await getMessages(c.id, 40)).filter((m) => (m.body ?? "").trim() && (m.direction === "inbound" || m.direction === "outbound"));
      if (msgs.length === 0) return null;
      const last = msgs[msgs.length - 1];
      const hoursSinceLast = (now - new Date(last.dateAdded ?? 0).getTime()) / 3600_000;
      if (hoursSinceLast < 1) return null; // live conversation, Mia or the team is on it
      const daysSinceLast = Math.floor(hoursSinceLast / 24);
      const lastFromClient = last.direction === "inbound";
      // Quick filter: our last message is fresh (under 2 days) and the client never promised anything recently.
      const promiseHint = /(let you know|get back|confirm|next week|after|by the|on the \d|tomorrow|later|подумаю|напишу|сообщу|после|на следующей|позже|te aviso|te confirmo|después|la próxima)/i;
      const clientRecent = msgs.filter((m) => m.direction === "inbound").slice(-4).map((m) => m.body).join(" ");
      if (!lastFromClient && daysSinceLast < 2 && !promiseHint.test(clientRecent)) return null;
      if (!lastFromClient && daysSinceLast > 7 && !promiseHint.test(clientRecent)) return null;

      // Live arrival / logistics messages ("I'm on the 9th floor", "on my way") go stale fast.
      const arrival = /(i'?m here|on my way|omw|coming up|running late|can'?t find|floor|parking|я на|не могу (вас )?найти|поднимаюсь|подымаюсь|еду|опаздываю|буду через|estoy aquí|voy en camino|llegando)/i;
      if (lastFromClient && hoursSinceLast > 6 && arrival.test(last.body ?? "") && (last.body ?? "").length < 120) return null;

      reviewed++;
      const contact = await getContact(c.contactId).catch(() => null);
      const tags = contact?.tags ?? c.tags ?? [];
      if (tags.some((t) => SKIP_TAGS.includes(t.toLowerCase()))) return null;
      const appt = await upcomingAppointment(contact?.phone ?? c.phone);
      const name = [contact?.firstName, contact?.lastName].filter(Boolean).join(" ") || c.fullName || c.contactName || "Client";

      const transcript = msgs
        .slice(-25)
        .map((m) => `[${fmt(m.dateAdded)}] ${m.direction === "inbound" ? "Client" : "Kami"}: ${(m.body ?? "").replace(/\s+/g, " ").slice(0, 600)}`)
        .join("\n");
      const ctx = [
        `Today is ${today} (Miami).`,
        `Client name: ${name}.`,
        `Last message was from ${lastFromClient ? "the client" : "Kami"}, ${daysSinceLast} day(s) ago.`,
        appt ? `This client HAS an upcoming appointment: ${appt}.` : "No upcoming appointment found in Mangomint for this phone.",
        tags.includes("booked") ? "Contact is tagged booked." : "",
      ].filter(Boolean).join("\n");

      const r = await classify(transcript, ctx);
      if (!r || r.kind === "none" || !["waiting_on_us", "promised_date", "ghosted"].includes(r.kind)) return null;
      // Keep the AI honest about who spoke last.
      if (r.kind === "waiting_on_us" && !lastFromClient) return null;
      if (r.kind === "ghosted" && (lastFromClient || daysSinceLast < 2 || daysSinceLast > 7)) return null;
      let due = r.kind === "promised_date" && r.due_date && /^\d{4}-\d{2}-\d{2}$/.test(r.due_date) ? r.due_date : today;
      if (due < today) due = today;
      return {
        kind: r.kind as Kind,
        contactId: c.contactId,
        conversationId: c.id,
        name,
        dueDate: due,
        reason: r.reason ?? "",
        lastClientMessage: r.last_client_message ?? "",
        suggestedReply: r.suggested_reply ?? "",
        language: r.language ?? "",
      };
    } catch (e) {
      errors.push(`${c.fullName ?? c.id}: ${(e as Error).message}`);
      return null;
    }
  });

  const items = results.filter((x): x is BriefItem => !!x);
  const order: Record<Kind, number> = { waiting_on_us: 0, promised_date: 1, ghosted: 2 };
  items.sort((a, b) => order[a.kind] - order[b.kind] || a.dueDate.localeCompare(b.dueDate));

  if (!dryRun) {
    for (const it of items) {
      if (await alreadyTasked(it)) {
        it.skippedDuplicate = true;
        continue;
      }
      const label = it.kind === "waiting_on_us" ? "Waiting on us" : it.kind === "promised_date" ? "Promised to get back" : "Follow up (went quiet)";
      try {
        const res = await createTask(it.contactId, {
          title: `${label}: ${it.name}`,
          body: `${it.reason}\n\nTheir last message: "${it.lastClientMessage}"\n\nSuggested reply (${it.language}):\n${it.suggestedReply}\n\nCreated by the morning follow-up brief. Review before sending.`,
          dueDate: `${it.dueDate}T14:00:00.000Z`,
          assignedTo: YEVA_USER_ID,
        });
        it.taskId = res.task?.id ?? null;
        await recordTask(it, it.taskId);
      } catch (e) {
        errors.push(`task ${it.name}: ${(e as Error).message}`);
      }
    }
  }

  const express = await expressStats(1).catch((e) => { errors.push(`express stats: ${(e as Error).message}`); return null; });
  const atRisk = await upcomingUnconfirmed(48).catch((e) => { errors.push(`unconfirmed holds: ${(e as Error).message}`); return []; });
  return { today, conversations: convs.length, reviewed, items, errors, express, atRisk };
}

export function renderEmail(brief: Awaited<ReturnType<typeof buildBrief>>) {
  const today = brief.today;
  const dueToday = brief.items.filter((i) => i.dueDate <= today && !i.skippedDuplicate);
  const later = brief.items.filter((i) => i.dueDate > today && !i.skippedDuplicate);
  const section = (title: string, list: BriefItem[]) =>
    list.length === 0
      ? ""
      : `<h3 style="margin:24px 0 8px;font-family:Arial;color:#1a1a1a">${title} (${list.length})</h3>` +
        list
          .map(
            (i) => `<div style="border:1px solid #e8e0d8;border-radius:6px;padding:12px 14px;margin:8px 0;font-family:Arial;font-size:14px;color:#333">
  <b>${esc(i.name)}</b>${i.kind === "promised_date" ? ` &middot; due ${i.dueDate}` : ""}<br>
  <span style="color:#666">${esc(i.reason)}</span><br>
  <span style="color:#888">Last message: "${esc(i.lastClientMessage)}"</span><br>
  <div style="background:#f9f7f5;padding:8px 10px;margin-top:6px;border-radius:4px">Suggested reply: ${esc(i.suggestedReply)}</div>
</div>`,
          )
          .join("");
  const html = `<div style="max-width:640px">
<p style="font-family:Arial;font-size:15px">Good morning Yeva! Here is today's follow up list from Instagram and Facebook. Each one is also a task in GoHighLevel. Nothing has been sent to clients.</p>
${section("Waiting on us", dueToday.filter((i) => i.kind === "waiting_on_us"))}
${section("Promised to get back (due today)", dueToday.filter((i) => i.kind === "promised_date"))}
${section("Went quiet, worth a personal follow up", dueToday.filter((i) => i.kind === "ghosted"))}
${section("Scheduled for later (task created with the date they gave)", later)}
${dueToday.length + later.length === 0 ? '<p style="font-family:Arial">Nothing new today 🎉</p>' : ""}
${brief.atRisk?.length ? `<p style="font-family:Arial;font-size:13px;color:#666;margin-top:20px">Unconfirmed holds in the next 48h (${brief.atRisk.length}): ${brief.atRisk.map((r) => `${r.first_name}, ${r.service}, ${r.appt_local.replace("T", " ")}`).join("; ")}.</p>` : ""}
${brief.express ? `<p style="font-family:Arial;font-size:13px;color:#666;margin-top:20px">Mia holds in the last 24h: ${brief.express.total} created, ${brief.express.confirmed} confirmed, ${brief.express.pending} still waiting, ${brief.express.expired} expired (${brief.express.rebookDm} asked to rebook), ${brief.express.reheld} re-held.</p>` : ""}
</div>`;
  const subject = `Kami morning list: ${dueToday.filter((i) => i.kind === "waiting_on_us").length} waiting, ${dueToday.filter((i) => i.kind === "promised_date").length} promised, ${dueToday.filter((i) => i.kind === "ghosted").length} quiet`;
  return { subject, html, count: dueToday.length + later.length };
}

function esc(s: string) {
  return (s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
