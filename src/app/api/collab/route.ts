import { NextResponse } from "next/server";
import { MAX_SHOTS, MAX_SHOT_BYTES, recentFromIp, saveAndSend, type CollabApp } from "@/lib/collab";
import { alertLev } from "@/lib/alerts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max);
const int = (f: FormData, k: string) => {
  const v = str(f, k, 40).replace(/[,\s]/g, "").toLowerCase();
  if (!v) return null;
  const m = v.match(/^(\d+(?:\.\d+)?)(k|m)?$/);
  if (!m) return null;
  const n = parseFloat(m[1]) * (m[2] === "k" ? 1e3 : m[2] === "m" ? 1e6 : 1);
  return Number.isFinite(n) ? Math.round(n) : null;
};
const pct = (f: FormData, k: string) => {
  const v = parseFloat(str(f, k, 10).replace("%", ""));
  return Number.isFinite(v) && v >= 0 && v <= 100 ? Math.round(v * 10) / 10 : null;
};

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
    tiktok: str(form, "tiktok", 120),
    youtube: str(form, "youtube", 200),
    otherLink: str(form, "otherLink", 300),
    igFollowers: int(form, "igFollowers"),
    tiktokFollowers: int(form, "tiktokFollowers"),
    youtubeSubs: int(form, "youtubeSubs"),
    topCities: str(form, "topCities", 200),
    miamiPct: pct(form, "miamiPct"),
    womenPct: pct(form, "womenPct"),
    ages: form.getAll("ages").map(String).slice(0, 6),
    avgReelViews: int(form, "avgReelViews"),
    avgStoryViews: int(form, "avgStoryViews"),
    reach30d: int(form, "reach30d"),
    engagementRate: pct(form, "engagementRate"),
    treatment: str(form, "treatment", 120),
    content: form.getAll("content").map(String).slice(0, 8),
    pastCollabs: str(form, "pastCollabs", 500),
    notes: str(form, "notes", 1500),
  };

  const missing = [
    !app.name && "your name",
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(app.email) && "a valid email",
    app.phone.replace(/\D/g, "").length < 10 && "a phone number",
    !app.instagram && "your Instagram",
  ].filter(Boolean);

  const files = form.getAll("shots").filter((v): v is File => typeof v === "object" && v !== null && "arrayBuffer" in v);
  if (!files.length) missing.push("at least one screenshot");
  if (missing.length) return NextResponse.json({ ok: false, error: `Please add ${missing.join(", ")}.` }, { status: 400 });
  if (files.length > MAX_SHOTS) return NextResponse.json({ ok: false, error: `Up to ${MAX_SHOTS} screenshots, please.` }, { status: 400 });

  const shots: { filename: string; content: Buffer }[] = [];
  for (const [i, f] of files.entries()) {
    if (!/^image\//.test(f.type) || f.size > MAX_SHOT_BYTES) {
      return NextResponse.json({ ok: false, error: "One of the screenshots couldn't be read. Please try a different image." }, { status: 400 });
    }
    shots.push({ filename: `screenshot-${i + 1}.jpg`, content: Buffer.from(await f.arrayBuffer()) });
  }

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
