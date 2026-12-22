// Small helpers to put work in front of Yeva: a GHL task on the client's contact when we can
// find one by phone, otherwise an email (tasks need a contact).

import { Resend } from "resend";
import { createTask, findContactByPhone } from "@/lib/ghl/client";

export const YEVA_USER_ID = process.env.MORNING_BRIEF_ASSIGNEE ?? "NHvoFD7uCvjGoEiAUrQI";
const YEVA_EMAIL = (process.env.MORNING_BRIEF_TO ?? "Yevapolshkova@gmail.com").split(",").map((s) => s.trim());

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function emailYeva(subject: string, body: string): Promise<boolean> {
  try {
    const r = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: `Kami Front Desk <${process.env.BOOKING_FROM_EMAIL ?? "bookings@kamiaesthetics.com"}>`,
      to: YEVA_EMAIL,
      subject,
      html: `<div style="font-family:Arial,sans-serif;font-size:14px;white-space:pre-wrap">${esc(body)}</div>`,
    });
    if (r.error) console.error("[yeva] email failed", JSON.stringify(r.error));
    return !r.error;
  } catch (err) {
    console.error("[yeva] email failed", err);
    return false;
  }
}

/** A task for Yeva on the client's GHL contact (found by phone); falls back to an email. Returns how it went out. */
export async function taskForYeva(opts: { phone: string | null; contactId?: string | null; title: string; body: string; dueInMins?: number }): Promise<"task" | "email" | "failed"> {
  try {
    const contactId = opts.contactId ?? (opts.phone ? await findContactByPhone(opts.phone) : null);
    if (contactId) {
      await createTask(contactId, {
        title: opts.title,
        body: opts.body,
        dueDate: new Date(Date.now() + (opts.dueInMins ?? 30) * 60000).toISOString(),
        assignedTo: YEVA_USER_ID,
      });
      return "task";
    }
  } catch (err) {
    console.error("[yeva] task failed, emailing instead", opts.title, err);
  }
  return (await emailYeva(opts.title, opts.body)) ? "email" : "failed";
}
