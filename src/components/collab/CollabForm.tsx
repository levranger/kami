"use client";

import { useRef, useState } from "react";
import { CheckCircle, ImagePlus, X, Loader2, Check } from "lucide-react";
import { ReachScreen, CitiesScreen, AgeScreen, GenderScreen } from "./ExampleScreens";

type SlotKey = "reach" | "cities" | "age" | "gender";
type Shot = { file: Blob; url: string };

const SLOTS: { key: SlotKey; title: string; where: string; Example: () => React.ReactElement }[] = [
  { key: "reach", title: "Reach", where: "Professional dashboard → Insights → Accounts reached (last 30 days)", Example: ReachScreen },
  { key: "cities", title: "Top cities", where: "Insights → Total followers → Top locations → Cities", Example: CitiesScreen },
  { key: "age", title: "Age range", where: "Insights → Total followers → Age range", Example: AgeScreen },
  { key: "gender", title: "Gender", where: "Insights → Total followers → Gender", Example: GenderScreen },
];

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

function Field({ name, title, placeholder, required, type = "text", inputMode }: {
  name: string; title: string; placeholder?: string; required?: boolean; type?: string; inputMode?: "tel" | "email" | "text";
}) {
  return (
    <div>
      <label htmlFor={name} className={label}>{title}{required && <span className="text-gold"> *</span>}</label>
      <input id={name} name={name} type={type} inputMode={inputMode} placeholder={placeholder} required={required} className={input} />
    </div>
  );
}

function SlotCard({ n, slot, shot, onPick, onClear, busy }: {
  n: number; slot: (typeof SLOTS)[number]; shot?: Shot; onPick: (f: File) => void; onClear: () => void; busy: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const { Example } = slot;
  return (
    <div className={`border ${shot ? "border-gold" : "border-warm-border"} bg-white p-4 flex flex-col`}>
      <div className="flex items-center justify-between mb-1">
        <h3 className="font-playfair text-lg text-[#1A1A1A]"><span className="text-gold mr-2">{n}</span>{slot.title}</h3>
        {shot && <Check className="h-5 w-5 text-gold" aria-label="Uploaded" />}
      </div>
      <p className="font-inter text-[11px] text-warm-gray leading-snug mb-4 min-h-[2.5em]">{slot.where}</p>
      <div className="relative flex-1">
        {shot ? (
          <div className="relative mx-auto w-full max-w-[170px] aspect-[9/16] border border-warm-border overflow-hidden bg-warm-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shot.url} alt={`Your ${slot.title.toLowerCase()} screenshot`} className="w-full h-full object-cover object-top" />
            <button type="button" onClick={onClear} className="absolute top-1 right-1 bg-white/90 p-1 text-[#1A1A1A] hover:text-gold" aria-label={`Remove ${slot.title} screenshot`}>
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <>
            <Example />
            <p className="text-center font-inter text-[10px] tracking-wider uppercase text-warm-gray mt-2">Example</p>
          </>
        )}
      </div>
      <button
        type="button" onClick={() => ref.current?.click()} disabled={busy}
        className={`mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-3 font-inter text-xs tracking-wider uppercase transition-colors ${
          shot ? "border border-warm-border text-warm-gray hover:border-gold hover:text-gold" : "bg-[#1A1A1A] text-white hover:bg-gold"
        }`}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
        {shot ? "Replace" : "Upload"}
      </button>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ""; }} />
    </div>
  );
}

export default function CollabForm() {
  const [shots, setShots] = useState<Partial<Record<SlotKey, Shot>>>({});
  const [busySlot, setBusySlot] = useState<SlotKey | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  async function pick(key: SlotKey, f: File) {
    setError("");
    setBusySlot(key);
    try {
      const b = await compress(f);
      setShots((s) => ({ ...s, [key]: { file: b, url: URL.createObjectURL(b) } }));
    } catch {
      setError("We couldn't read that image. Try a PNG or JPG screenshot.");
    }
    setBusySlot(null);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const missing = SLOTS.filter((s) => !shots[s.key]).map((s) => s.title.toLowerCase());
    if (missing.length) {
      setError(`Please upload your ${missing.join(", ")} screenshot${missing.length > 1 ? "s" : ""}. If age and gender are on one screen, upload it in both.`);
      return;
    }
    const fd = new FormData(e.currentTarget);
    for (const s of SLOTS) fd.append(`shot_${s.key}`, shots[s.key]!.file, `${s.key}.jpg`);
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
    <form onSubmit={submit} className="space-y-12">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      <fieldset>
        <legend className="flex items-baseline gap-3 mb-6">
          <span className="font-playfair text-gold text-lg">01</span>
          <span className="font-playfair text-2xl text-[#1A1A1A]">About you</span>
        </legend>
        <div className="space-y-5 max-w-2xl">
          <div className="grid sm:grid-cols-2 gap-5">
            <Field name="name" title="Full name" required />
            <Field name="instagram" title="Instagram" placeholder="@yourhandle" required />
          </div>
          <div className="grid sm:grid-cols-2 gap-5">
            <Field name="email" title="Email" type="email" inputMode="email" required />
            <Field name="phone" title="Phone" type="tel" inputMode="tel" required />
          </div>
        </div>
      </fieldset>

      <fieldset className="border-t border-warm-border pt-10">
        <legend className="sr-only">Insights screenshots</legend>
        <div className="flex items-baseline gap-3 mb-1">
          <span className="font-playfair text-gold text-lg">02</span>
          <h2 className="font-playfair text-2xl text-[#1A1A1A]">Your insights</h2>
        </div>
        <p className="font-inter text-sm text-warm-gray mb-8 max-w-2xl">
          4 screenshots from your Instagram insights, like the examples below. That&apos;s all we need, no typing.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SLOTS.map((s, i) => (
            <SlotCard
              key={s.key} n={i + 1} slot={s} shot={shots[s.key]} busy={busySlot === s.key}
              onPick={(f) => pick(s.key, f)}
              onClear={() => setShots((all) => { const c = { ...all }; delete c[s.key]; return c; })}
            />
          ))}
        </div>
      </fieldset>

      <fieldset className="border-t border-warm-border pt-10 max-w-2xl">
        <legend className="sr-only">Notes</legend>
        <label htmlFor="notes" className={label}>Anything else? <span className="normal-case tracking-normal text-warm-gray">(optional)</span></label>
        <textarea id="notes" name="notes" rows={3} className={input} placeholder="TikTok, treatment you'd love to try, content idea" />
      </fieldset>

      <div className="border-t border-warm-border pt-8">
        {error && <p className="font-inter text-sm text-red-700 mb-4" role="alert">{error}</p>}
        <button
          type="submit" disabled={state === "sending" || !!busySlot}
          className="w-full sm:w-auto bg-[#1A1A1A] hover:bg-gold disabled:opacity-60 text-white font-inter text-sm tracking-wider uppercase px-10 py-4 transition-colors duration-300 inline-flex items-center justify-center gap-2"
        >
          {state === "sending" && <Loader2 className="h-4 w-4 animate-spin" />}
          {state === "sending" ? "Sending" : "Submit application"}
        </button>
        <p className={hint + " mt-4"}>By applying you confirm the screenshots are from your own account and current.</p>
      </div>
    </form>
  );
}
