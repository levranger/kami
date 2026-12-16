import { Resend } from "resend";
import { sql } from "@/lib/db";

// Emails Lev when an automation breaks (Mangomint booking, GHL token, webhooks).
// Each kind of alert goes out at most once every few hours so a broken
// integration doesn't flood the inbox; the rest are only logged.

const ALERT_TO = (process.env.ALERT_EMAIL_TO ?? "levranger@gmail.com").split(",").map((s) => s.trim());
const THROTTLE_HOURS = 3;

let ready: Promise<unknown> | null = null;
function ensureSchema() {
  if (!ready) {
    ready = sql`CREATE TABLE IF NOT EXISTS automation_alerts (kind text PRIMARY KEY, last_sent timestamptz NOT NULL, count int NOT NULL DEFAULT 1)`.catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Sends the alert unless one of the same kind went out in the last few hours. Never throws. */
export async function alertLev(kind: string, subject: string, body: string, opts: { force?: boolean } = {}): Promise<boolean> {
  console.error(`[alert] ${kind}: ${subject}`);
  try {
    await ensureSchema();
    if (!opts.force) {
      const claimed = (await sql`
        INSERT INTO automation_alerts (kind, last_sent) VALUES (${kind}, now())
        ON CONFLICT (kind) DO UPDATE SET last_sent = now(), count = automation_alerts.count + 1
        WHERE automation_alerts.last_sent < now() - make_interval(hours => ${THROTTLE_HOURS})
        RETURNING kind
      `) as unknown[];
      if (!claimed.length) {
        await sql`UPDATE automation_alerts SET count = count + 1 WHERE kind = ${kind}`;
        return false;
      }
    }
    const r = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: `Kami Alerts <${process.env.BOOKING_FROM_EMAIL ?? "bookings@kamiaesthetics.com"}>`,
      to: ALERT_TO,
      subject: `⚠️ Kami automation: ${subject}`,
      html: `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5">${esc(body).replace(/\n/g, "<br>")}<br><br><span style="color:#888;font-size:12px">Alert type: ${esc(kind)}. Repeats of this alert are held for ${THROTTLE_HOURS} hours.</span></div>`,
    });
    if (r.error) console.error("[alert] email failed", JSON.stringify(r.error));
    return !r.error;
  } catch (err) {
    console.error("[alert] failed", err);
    return false;
  }
}
