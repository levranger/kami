import { Resend } from "resend";
import { sql } from "@/lib/db";

// Influencer collab applications from kamiaesthetics.com/collab.
// Each one is saved (without images) and emailed with the screenshots attached.

const COLLAB_TO = (process.env.COLLAB_EMAIL_TO ?? "levranger@gmail.com,yevapolshkova@gmail.com").split(",").map((s) => s.trim());

export const MAX_SHOTS = 8;
export const MAX_SHOT_BYTES = 900_000; // after in-browser compression; keeps the request under Vercel's 4.5 MB limit

export type CollabApp = {
  name: string;
  email: string;
  phone: string;
  instagram: string;
  tiktok?: string;
  youtube?: string;
  otherLink?: string;
  igFollowers?: number | null;
  tiktokFollowers?: number | null;
  youtubeSubs?: number | null;
  topCities?: string;
  miamiPct?: number | null;
  womenPct?: number | null;
  ages?: string[];
  avgReelViews?: number | null;
  avgStoryViews?: number | null;
  reach30d?: number | null;
  engagementRate?: number | null;
  treatment?: string;
  content?: string[];
  pastCollabs?: string;
  notes?: string;
};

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
const num = (n: number | null | undefined) => (n == null ? "" : n.toLocaleString("en-US"));
const handle = (h: string) => h.replace(/^@+/, "").replace(/^https?:\/\/(www\.)?[^/]+\//, "").replace(/\/.*$/, "");

const LOCAL = /miami|aventura|hallandale|sunny isles|hollywood|fort lauderdale|ft\.? lauderdale|north miami|bal harbour|surfside|doral|coral gables|hialeah|boca|pembroke|miramar|davie|broward|dade|kendall|homestead|brickell/i;

/** Quick read on the numbers for the email header. Self-reported, so the screenshots are the real check. */
export function quickRead(a: CollabApp) {
  const notes: string[] = [];
  const followers = a.igFollowers ?? null;
  if (followers && a.avgReelViews) {
    const r = a.avgReelViews / followers;
    notes.push(`Reel views are ${Math.round(r * 100)}% of followers${r < 0.05 ? " (low, check for bought followers)" : r > 0.3 ? " (strong)" : ""}`);
  }
  if (followers && a.avgStoryViews) {
    const r = a.avgStoryViews / followers;
    notes.push(`Story views are ${Math.round(r * 100)}% of followers${r < 0.02 ? " (low)" : r > 0.08 ? " (strong)" : ""}`);
  }
  if (a.engagementRate != null) notes.push(`Engagement rate ${a.engagementRate}%${a.engagementRate < 1 ? " (low)" : a.engagementRate >= 3 ? " (strong)" : ""}`);
  const local = (a.miamiPct ?? 0) >= 20 || LOCAL.test(a.topCities ?? "");
  notes.push(local ? `Local audience: ${a.miamiPct != null ? `${a.miamiPct}% Miami area` : "South Florida city in top cities"}` : "No South Florida audience stated, check the screenshots");
  if (a.womenPct != null) notes.push(`${a.womenPct}% women${a.womenPct >= 60 ? " (fits)" : ""}`);
  return { notes, local };
}

function row(label: string, value: string) {
  if (!value) return "";
  return `<tr><td width="150" style="width:150px;padding:6px 12px 6px 0;color:#6B6B6B;font-size:13px;vertical-align:top;white-space:nowrap">${label}</td><td style="padding:6px 0;font-size:14px;color:#1A1A1A">${value}</td></tr>`;
}
function section(title: string, rows: string) {
  if (!rows.trim()) return "";
  return `<h3 style="font-family:Georgia,serif;font-size:16px;color:#1A1A1A;margin:24px 0 6px;border-bottom:1px solid #E8E5E0;padding-bottom:6px">${title}</h3><table style="border-collapse:collapse;width:100%">${rows}</table>`;
}

export function renderCollabEmail(a: CollabApp, shotNames: string[]) {
  const ig = handle(a.instagram);
  const tt = a.tiktok ? handle(a.tiktok) : "";
  const yt = a.youtube ? a.youtube.trim() : "";
  const q = quickRead(a);
  const link = (href: string, text: string) => `<a href="${esc(href)}" style="color:#B8944F">${esc(text)}</a>`;
  return `<div style="background:#FAFAF8;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:620px;margin:0 auto;background:#fff;border:1px solid #E8E5E0;padding:28px">
<div style="font-size:11px;letter-spacing:2px;color:#C9A96E;text-transform:uppercase">Kami Aesthetics · Collab application</div>
<h2 style="font-family:Georgia,serif;font-size:24px;color:#1A1A1A;margin:8px 0 4px">${esc(a.name)}</h2>
<div style="font-size:14px">${link(`https://www.instagram.com/${ig}/`, `@${ig}`)}${a.igFollowers ? ` · ${num(a.igFollowers)} followers` : ""}</div>
<div style="background:#FAFAF8;border-left:3px solid #C9A96E;padding:12px 14px;margin:18px 0 4px;font-size:13px;color:#1A1A1A;line-height:1.6">
<b>Quick read</b> (their own numbers, verify in the screenshots)<br>${q.notes.map(esc).join("<br>")}</div>
${section("Contact", row("Email", link(`mailto:${a.email}`, a.email)) + row("Phone", link(`tel:${a.phone.replace(/[^\d+]/g, "")}`, a.phone)))}
${section("Platforms",
  row("Instagram", `${link(`https://www.instagram.com/${ig}/`, `@${ig}`)}${a.igFollowers ? ` · ${num(a.igFollowers)}` : ""}`) +
  row("TikTok", tt ? `${link(`https://www.tiktok.com/@${tt}`, `@${tt}`)}${a.tiktokFollowers ? ` · ${num(a.tiktokFollowers)}` : ""}` : "") +
  row("YouTube", yt ? `${esc(yt)}${a.youtubeSubs ? ` · ${num(a.youtubeSubs)} subscribers` : ""}` : "") +
  row("Other", a.otherLink ? link(a.otherLink.startsWith("http") ? a.otherLink : `https://${a.otherLink}`, a.otherLink) : ""))}
${section("Audience",
  row("Top cities", esc(a.topCities)) +
  row("Miami area", a.miamiPct != null ? `${a.miamiPct}%` : "") +
  row("Gender", a.womenPct != null ? `${a.womenPct}% women · ${100 - a.womenPct}% men` : "") +
  row("Main ages", esc((a.ages ?? []).join(", "))))}
${section("Engagement, last 30 days",
  row("Avg reel views", num(a.avgReelViews)) +
  row("Avg story views", num(a.avgStoryViews)) +
  row("Accounts reached", num(a.reach30d)) +
  row("Engagement rate", a.engagementRate != null ? `${a.engagementRate}%` : ""))}
${section("Collab",
  row("Interested in", esc(a.treatment)) +
  row("Would create", esc((a.content ?? []).join(", "))) +
  row("Past collabs", esc(a.pastCollabs)) +
  row("Notes", esc(a.notes).replace(/\n/g, "<br>")))}
<p style="font-size:13px;color:#6B6B6B;margin-top:24px">${shotNames.length ? `${shotNames.length} screenshot${shotNames.length > 1 ? "s" : ""} attached.` : "No screenshots."} Reply to this email to answer ${esc(a.name.split(" ")[0])} directly.</p>
</div></div>`;
}

export async function saveAndSend(a: CollabApp, ip: string, shots: { filename: string; content: Buffer }[]) {
  await ensureSchema();
  const ins = (await sql`
    INSERT INTO collab_applications (ip, name, email, phone, instagram, data, shots)
    VALUES (${ip}, ${a.name}, ${a.email}, ${a.phone}, ${a.instagram}, ${JSON.stringify(a)}, ${shots.length})
    RETURNING id`) as { id: number }[];
  const id = ins[0]?.id;
  const q = quickRead(a);
  const r = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: `Kami Collabs <${process.env.BOOKING_FROM_EMAIL ?? "bookings@kamiaesthetics.com"}>`,
    to: COLLAB_TO,
    replyTo: a.email,
    subject: `Collab application: @${handle(a.instagram)}${a.igFollowers ? ` (${num(a.igFollowers)})` : ""}${q.local ? " · local" : ""}`,
    html: renderCollabEmail(a, shots.map((s) => s.filename)),
    attachments: shots.map((s) => ({ filename: s.filename, content: s.content })),
  });
  if (r.error) {
    console.error("[collab] email failed", id, JSON.stringify(r.error));
    return { id, emailed: false };
  }
  await sql`UPDATE collab_applications SET emailed = true WHERE id = ${id}`;
  return { id, emailed: true };
}
