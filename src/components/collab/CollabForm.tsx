"use client";

import { useRef, useState } from "react";
import { CheckCircle, ImagePlus, X, Loader2 } from "lucide-react";
import { navServices } from "@/data/nav-services";

const MAX_SHOTS = 8;
const AGES = ["18–24", "25–34", "35–44", "45–54", "55+"];
const CONTENT = ["Reel", "Stories", "TikTok", "YouTube", "Feed post"];

type Shot = { file: Blob; url: string };

/** Shrinks a screenshot in the browser so uploads stay small and fast. */
async function compress(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw new Error("unreadable");
  const scale = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  for (const q of [0.82, 0.7, 0.55]) {
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
    if (b && b.size < 850_000) return b;
  }
  throw new Error("too big");
}

const label = "block font-inter text-xs tracking-wider uppercase text-[#1A1A1A] mb-2";
const input =
  "w-full border border-warm-border bg-white px-4 py-3 font-inter text-sm text-[#1A1A1A] placeholder:text-[#A8A39B] focus:outline-none focus:border-gold transition-colors rounded-none";
const hint = "font-inter text-xs text-warm-gray mt-1.5";

function Field({ name, title, placeholder, required, type = "text", inputMode, help }: {
  name: string; title: string; placeholder?: string; required?: boolean; type?: string; inputMode?: "numeric" | "decimal" | "tel" | "email" | "text"; help?: string;
}) {
  return (
    <div>
      <label htmlFor={name} className={label}>{title}{required && <span className="text-gold"> *</span>}</label>
      <input id={name} name={name} type={type} inputMode={inputMode} placeholder={placeholder} required={required} className={input} />
      {help && <p className={hint}>{help}</p>}
    </div>
  );
}

function Section({ n, title, sub, children }: { n: number; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <fieldset className={n === 1 ? "" : "border-t border-warm-border pt-8"}>
      <legend className="sr-only">{title}</legend>
      <div className="flex items-baseline gap-3 mb-1">
        <span className="font-playfair text-gold text-lg">0{n}</span>
        <h2 className="font-playfair text-2xl text-[#1A1A1A]">{title}</h2>
      </div>
      {sub && <p className="font-inter text-sm text-warm-gray mb-6">{sub}</p>}
      <div className="space-y-5 mt-5">{children}</div>
    </fieldset>
  );
}

function Chips({ name, options }: { name: string; options: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <label key={o} className="cursor-pointer">
          <input type="checkbox" name={name} value={o} className="peer sr-only" />
          <span className="inline-block border border-warm-border px-4 py-2 font-inter text-sm text-warm-gray peer-checked:border-gold peer-checked:bg-gold peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-gold/40 transition-colors">
            {o}
          </span>
        </label>
      ))}
    </div>
  );
}

export default function CollabForm() {
  const [shots, setShots] = useState<Shot[]>([]);
  const [women, setWomen] = useState(70);
  const [womenSet, setWomenSet] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function addFiles(list: FileList | null) {
    if (!list) return;
    setError("");
    setBusy(true);
    const room = MAX_SHOTS - shots.length;
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/")).slice(0, room);
    const out: Shot[] = [];
    for (const f of picked) {
      try {
        const b = await compress(f);
        out.push({ file: b, url: URL.createObjectURL(b) });
      } catch {
        setError(`We couldn't read ${f.name}. Try a PNG or JPG screenshot.`);
      }
    }
    setShots((s) => [...s, ...out]);
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (!shots.length) {
      setError("Please add at least one screenshot from your insights.");
      return;
    }
    const fd = new FormData(e.currentTarget);
    fd.delete("shotsPicker");
    if (womenSet) fd.set("womenPct", String(women));
    shots.forEach((s, i) => fd.append("shots", s.file, `screenshot-${i + 1}.jpg`));
    setState("sending");
    try {
      const r = await fetch("/api/collab", { method: "POST", body: fd });
      const j = await r.json().catch(() => ({ ok: false }));
      if (!r.ok || !j.ok) throw new Error(j.error || "Something went wrong. Please try again.");
      setState("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError((err as Error).message);
      setState("idle");
    }
  }

  if (state === "done") {
    return (
      <div className="text-center py-12">
        <CheckCircle className="h-14 w-14 text-gold mx-auto mb-5" aria-hidden="true" />
        <h2 className="font-playfair text-3xl text-[#1A1A1A] mb-3">Application received</h2>
        <p className="font-inter text-warm-gray leading-relaxed max-w-md mx-auto">
          Thank you! We review every application and will reach out within a few days if it&apos;s a fit.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-10" noValidate={false}>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      <Section n={1} title="About you">
        <Field name="name" title="Full name" required />
        <div className="grid sm:grid-cols-2 gap-5">
          <Field name="email" title="Email" type="email" inputMode="email" required />
          <Field name="phone" title="Phone" type="tel" inputMode="tel" required />
        </div>
      </Section>

      <Section n={2} title="Your platforms" sub="Follower counts like 12.5k are fine.">
        <div className="grid sm:grid-cols-[1fr_160px] gap-5">
          <Field name="instagram" title="Instagram" placeholder="@yourhandle" required />
          <Field name="igFollowers" title="Followers" inputMode="decimal" placeholder="12.5k" />
        </div>
        <div className="grid sm:grid-cols-[1fr_160px] gap-5">
          <Field name="tiktok" title="TikTok" placeholder="@yourhandle" />
          <Field name="tiktokFollowers" title="Followers" inputMode="decimal" />
        </div>
        <div className="grid sm:grid-cols-[1fr_160px] gap-5">
          <Field name="youtube" title="YouTube" placeholder="Channel link" />
          <Field name="youtubeSubs" title="Subscribers" inputMode="decimal" />
        </div>
        <Field name="otherLink" title="Other link" placeholder="Website, media kit, Linktree" />
      </Section>

      <Section n={3} title="Your audience" sub="From your Instagram insights. Skip anything that's already in your screenshots.">
        <div className="grid sm:grid-cols-[1fr_160px] gap-5">
          <Field name="topCities" title="Top cities" placeholder="Miami, Aventura, Fort Lauderdale" />
          <Field name="miamiPct" title="% Miami area" inputMode="decimal" placeholder="35" />
        </div>
        <div>
          <span className={label}>Gender split</span>
          <div className="flex items-center gap-4">
            <span className="font-inter text-sm text-[#1A1A1A] w-24">{womenSet ? `${women}% women` : "Women"}</span>
            <input
              type="range" min={0} max={100} step={5} value={women}
              onChange={(e) => { setWomen(+e.target.value); setWomenSet(true); }}
              className="flex-1 accent-[#C9A96E]" aria-label="Percent women in your audience"
            />
            <span className="font-inter text-sm text-[#1A1A1A] w-20 text-right">{womenSet ? `${100 - women}% men` : "Men"}</span>
          </div>
        </div>
        <div>
          <span className={label}>Main age groups</span>
          <Chips name="ages" options={AGES} />
        </div>
      </Section>

      <Section n={4} title="Engagement" sub="Last 30 days. Skip anything that's in your screenshots.">
        <div className="grid sm:grid-cols-2 gap-5">
          <Field name="avgReelViews" title="Avg reel views" inputMode="decimal" />
          <Field name="avgStoryViews" title="Avg story views" inputMode="decimal" />
          <Field name="reach30d" title="Accounts reached" inputMode="decimal" />
          <Field name="engagementRate" title="Engagement rate %" inputMode="decimal" />
        </div>
      </Section>

      <Section n={5} title="Screenshots" sub="Required. From Instagram insights: audience (top cities, age, gender), accounts reached, and a recent reel's views.">
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
          {shots.map((s, i) => (
            <div key={s.url} className="relative aspect-[9/16] border border-warm-border bg-warm-white overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.url} alt={`Screenshot ${i + 1}`} className="w-full h-full object-cover" />
              <button
                type="button" onClick={() => setShots((all) => all.filter((x) => x !== s))}
                className="absolute top-1 right-1 bg-white/90 p-1 text-[#1A1A1A] hover:text-gold" aria-label={`Remove screenshot ${i + 1}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
          {shots.length < MAX_SHOTS && (
            <button
              type="button" onClick={() => fileRef.current?.click()} disabled={busy}
              className="aspect-[9/16] border border-dashed border-gold/60 bg-warm-white flex flex-col items-center justify-center gap-2 text-gold hover:bg-gold/5 transition-colors"
            >
              {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <ImagePlus className="h-6 w-6" />}
              <span className="font-inter text-xs tracking-wider uppercase">{shots.length ? "Add more" : "Upload"}</span>
            </button>
          )}
        </div>
        <input ref={fileRef} name="shotsPicker" type="file" accept="image/*" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
        <p className={hint}>Up to {MAX_SHOTS} images.</p>
      </Section>

      <Section n={6} title="The collab">
        <div>
          <label htmlFor="treatment" className={label}>Treatment you&apos;re interested in</label>
          <select id="treatment" name="treatment" className={input} defaultValue="">
            <option value="">Not sure yet</option>
            {navServices.map((s) => <option key={s.slug} value={s.title}>{s.title}</option>)}
          </select>
        </div>
        <div>
          <span className={label}>What you&apos;d create</span>
          <Chips name="content" options={CONTENT} />
        </div>
        <Field name="pastCollabs" title="Past brand collabs" placeholder="Links or brand names" />
        <div>
          <label htmlFor="notes" className={label}>Anything else</label>
          <textarea id="notes" name="notes" rows={4} className={input} placeholder="Your idea for the content, your rates, availability" />
        </div>
      </Section>

      <div className="border-t border-warm-border pt-8">
        {error && <p className="font-inter text-sm text-red-700 mb-4" role="alert">{error}</p>}
        <button
          type="submit" disabled={state === "sending" || busy}
          className="w-full sm:w-auto bg-[#1A1A1A] hover:bg-gold disabled:opacity-60 text-white font-inter text-sm tracking-wider uppercase px-10 py-4 transition-colors duration-300 inline-flex items-center justify-center gap-2"
        >
          {state === "sending" && <Loader2 className="h-4 w-4 animate-spin" />}
          {state === "sending" ? "Sending" : "Submit application"}
        </button>
        <p className={hint + " mt-4"}>By applying you confirm the numbers and screenshots are your own and current.</p>
      </div>
    </form>
  );
}
