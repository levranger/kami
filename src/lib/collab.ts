import { Resend } from "resend";
import { sql } from "@/lib/db";

// Influencer collab applications from kamiaesthetics.com/collab.
// Each one is saved (without images) and emailed with the screenshots attached.

const COLLAB_TO = (process.env.COLLAB_EMAIL_TO ?? "levranger@gmail.com,yevapolshkova@gmail.com").split(",").map((s) => s.trim());

export const MAX_SHOT_BYTES = 900_000; // after in-browser compression; keeps the request under Vercel's 4.5 MB limit

export type CollabApp = {
  name: string;
  email: string;
  phone: string;
  instagram: string;
  notes?: string;
};

export const SHOT_LABELS = { reach: "Reach", cities: "Top cities", age: "Age range", gender: "Gender" } as const;
export type ShotKey = keyof typeof SHOT_LABELS;

let ready: Promise<unknown> | null = null;
function ensureSchema() {
  if (!ready) {
    ready = sql`
      CREATE TABLE IF NOT EXISTS collab_applications (
        id serial PRIMARY KEY,
        created_at timestamptz NOT NULL DEFAULT now(),
        ip text,
        name text, email text, phone text, instagram text,
        data jsonb NOT NULL,
        shots int NOT NULL DEFAULT 0,
        emailed boolean NOT NULL DEFAULT false
      )`.catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

/** Applications from this IP in the last hour (spam guard). */
export async function recentFromIp(ip: string) {
  await ensureSchema();
  const r = (await sql`SELECT count(*)::int AS n FROM collab_applications WHERE ip = ${ip} AND created_at > now() - interval '1 hour'`) as { n: number }[];
  return r[0]?.n ?? 0;
}

const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const handle = (h: string) => h.replace(/^@+/, "").replace(/^https?:\/\/(www\.)?[^/]+\//, "").replace(/\/.*$/, "");

function row(label: string, value: string) {
  if (!value) return "";
  return `<tr><td width="150" style="width:150px;padding:6px 12px 6px 0;color:#6B6B6B;font-size:13px;vertical-align:top;white-space:nowrap">${label}</td><td style="padding:6px 0;font-size:14px;color:#1A1A1A">${value}</td></tr>`;
}
function section(title: string, rows: string) {
  if (!rows.trim()) return "";
  return `<h3 style="font-family:Georgia,serif;font-size:16px;color:#1A1A1A;margin:24px 0 6px;border-bottom:1px solid #E8E5E0;padding-bottom:6px">${title}</h3><table style="border-collapse:collapse;width:100%">${rows}</table>`;
}

export function renderCollabEmail(a: CollabApp, shots: ShotKey[]) {
  const ig = handle(a.instagram);
  const link = (href: string, text: string) => `<a href="${esc(href)}" style="color:#B8944F">${esc(text)}</a>`;
  return `<div style="background:#FAFAF8;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:620px;margin:0 auto;background:#fff;border:1px solid #E8E5E0;padding:28px">
<div style="font-size:11px;letter-spacing:2px;color:#C9A96E;text-transform:uppercase">Kami Aesthetics · Collab application</div>
<h2 style="font-family:Georgia,serif;font-size:24px;color:#1A1A1A;margin:8px 0 4px">${esc(a.name)}</h2>
<div style="font-size:15px">${link(`https://www.instagram.com/${ig}/`, `@${ig}`)}</div>
${section("Contact", row("Email", link(`mailto:${a.email}`, a.email)) + row("Phone", link(`tel:${a.phone.replace(/[^\d+]/g, "")}`, a.phone)))}
${section("Screenshots attached", shots.map((k) => row(SHOT_LABELS[k], `${k}.jpg`)).join(""))}
${a.notes ? section("Notes", row("", esc(a.notes).replace(/\n/g, "<br>"))) : ""}
<div style="background:#FAFAF8;border-left:3px solid #C9A96E;padding:12px 14px;margin:22px 0 0;font-size:13px;color:#1A1A1A;line-height:1.6">
<b>What to check</b><br>Reach vs followers on their profile (very low reach can mean bought followers) · Miami, Aventura, Fort Lauderdale in top cities · mostly women · ages 25 to 44</div>
<p style="font-size:13px;color:#6B6B6B;margin-top:20px">Reply to this email to answer ${esc(a.name.split(" ")[0])} directly.</p>
</div></div>`;
}

export async function saveAndSend(a: CollabApp, ip: string, shots: { key: ShotKey; content: Buffer }[]) {
  await ensureSchema();
  const ins = (await sql`
    INSERT INTO collab_applications (ip, name, email, phone, instagram, data, shots)
    VALUES (${ip}, ${a.name}, ${a.email}, ${a.phone}, ${a.instagram}, ${JSON.stringify(a)}, ${shots.length})
    RETURNING id`) as { id: number }[];
  const id = ins[0]?.id;
  const r = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: `Kami Collabs <${process.env.BOOKING_FROM_EMAIL ?? "bookings@kamiaesthetics.com"}>`,
    to: COLLAB_TO,
    replyTo: a.email,
    subject: `Collab application: @${handle(a.instagram)} (${a.name})`,
    html: renderCollabEmail(a, shots.map((s) => s.key)),
    attachments: shots.map((s) => ({ filename: `${s.key}.jpg`, content: s.content })),
  });
  if (r.error) {
    console.error("[collab] email failed", id, JSON.stringify(r.error));
    return { id, emailed: false };
  }
  await sql`UPDATE collab_applications SET emailed = true WHERE id = ${id}`;
  return { id, emailed: true };
}
