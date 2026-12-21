import { NextResponse } from "next/server";
import { MAX_SHOT_BYTES, SHOT_LABELS, recentFromIp, saveAndSend, type CollabApp, type ShotKey } from "@/lib/collab";
import { alertLev } from "@/lib/alerts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max);
export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "Could not read the form. Please try again." }, { status: 400 });
  }
  // Honeypot: real people never see this field.
  if (str(form, "website")) return NextResponse.json({ ok: true });

  const app: CollabApp = {
    name: str(form, "name", 120),
    email: str(form, "email", 200),
    phone: str(form, "phone", 40),
    instagram: str(form, "instagram", 120),
    notes: str(form, "notes", 1500),
  };

  const missing: string[] = [
    !app.name && "your name",
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(app.email) && "a valid email",
    app.phone.replace(/\D/g, "").length < 10 && "a phone number",
    !app.instagram && "your Instagram",
  ].filter((x): x is string => !!x);

  const shots: { key: ShotKey; content: Buffer }[] = [];
  for (const key of Object.keys(SHOT_LABELS) as ShotKey[]) {
    const f = form.get(`shot_${key}`);
    if (!f || typeof f === "string") {
      missing.push(`your ${SHOT_LABELS[key].toLowerCase()} screenshot`);
      continue;
    }
    if (!/^image\//.test(f.type) || f.size > MAX_SHOT_BYTES) {
      return NextResponse.json({ ok: false, error: `Your ${SHOT_LABELS[key].toLowerCase()} screenshot couldn't be read. Please try a different image.` }, { status: 400 });
    }
    shots.push({ key, content: Buffer.from(await f.arrayBuffer()) });
  }
  if (missing.length) return NextResponse.json({ ok: false, error: `Please add ${missing.join(", ")}.` }, { status: 400 });

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  try {
    if ((await recentFromIp(ip)) >= 5) {
      return NextResponse.json({ ok: false, error: "We got several applications from you already. We'll be in touch!" }, { status: 429 });
    }
    const r = await saveAndSend(app, ip, shots);
    if (!r.emailed) await alertLev("collab-email", "Collab application saved but not emailed", `Application #${r.id} from ${app.name} (@${app.instagram}) is in the collab_applications table, but the email failed.`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[collab] failed", err);
    await alertLev("collab-fail", "Collab form failed", `A collab application from ${app.name} (${app.email}, @${app.instagram}) could not be saved: ${(err as Error).message}`);
    return NextResponse.json({ ok: false, error: "Something went wrong on our side. Please try again in a minute." }, { status: 500 });
  }
}
