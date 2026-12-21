// Original example "insights" screens drawn for the collab form, so creators know what to upload.
// Generic phone-style cards with sample numbers; not copies of any real screenshot.

function Phone({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[170px] aspect-[9/16] rounded-[22px] border-[5px] border-[#1A1A1A] bg-[#111] p-3 shadow-sm overflow-hidden" aria-hidden="true">
      <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
      <p className="font-inter text-[10px] font-semibold text-white mb-0.5">{title}</p>
      <p className="font-inter text-[8px] text-white/45 mb-3">Last 30 days</p>
      {children}
    </div>
  );
}

function Bar({ label, pct, hi }: { label: string; pct: number; hi?: boolean }) {
  return (
    <div className="mb-2">
      <div className="flex justify-between font-inter text-[8px] text-white/80 mb-0.5">
        <span>{label}</span>
        <span>{pct}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-white/10">
        <div className={`h-1.5 rounded-full ${hi ? "bg-[#C9A96E]" : "bg-white/55"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function ReachScreen() {
  return (
    <Phone title="Accounts reached">
      <p className="font-inter text-[22px] font-semibold text-white leading-none mb-1">48.2K</p>
      <p className="font-inter text-[8px] text-[#7FD18B] mb-4">+18% vs previous 30 days</p>
      <div className="flex h-1.5 rounded-full overflow-hidden mb-1">
        <div className="bg-[#C9A96E]" style={{ width: "38%" }} />
        <div className="bg-white/40" style={{ width: "62%" }} />
      </div>
      <div className="flex justify-between font-inter text-[7px] text-white/60 mb-4">
        <span>Followers 38%</span>
        <span>Non-followers 62%</span>
      </div>
      <p className="font-inter text-[8px] text-white/45 mb-1">Views</p>
      <p className="font-inter text-[13px] font-semibold text-white mb-3">212K</p>
      <div className="flex items-end gap-[3px] h-10">
        {[30, 45, 38, 60, 52, 80, 66, 90, 72, 58].map((h, i) => (
          <div key={i} className="flex-1 rounded-sm bg-white/30" style={{ height: `${h}%` }} />
        ))}
      </div>
    </Phone>
  );
}

export function CitiesScreen() {
  return (
    <Phone title="Top cities">
      <div className="flex gap-1 mb-3">
        <span className="rounded-full bg-white px-2 py-0.5 font-inter text-[7px] text-[#111]">Cities</span>
        <span className="rounded-full bg-white/10 px-2 py-0.5 font-inter text-[7px] text-white/60">Countries</span>
      </div>
      <Bar label="Miami, FL" pct={31} hi />
      <Bar label="Aventura, FL" pct={9} hi />
      <Bar label="Fort Lauderdale, FL" pct={8} hi />
      <Bar label="Hollywood, FL" pct={5} />
      <Bar label="New York, NY" pct={4} />
    </Phone>
  );
}

export function AgeScreen() {
  return (
    <Phone title="Age range">
      <Bar label="18-24" pct={21} />
      <Bar label="25-34" pct={44} hi />
      <Bar label="35-44" pct={22} />
      <Bar label="45-54" pct={8} />
      <Bar label="55-64" pct={4} />
      <Bar label="65+" pct={1} />
    </Phone>
  );
}

export function GenderScreen() {
  return (
    <Phone title="Gender">
      <div className="relative mx-auto my-3 h-20 w-20">
        <svg viewBox="0 0 36 36" className="h-20 w-20 -rotate-90">
          <circle cx="18" cy="18" r="14" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="5" />
          <circle cx="18" cy="18" r="14" fill="none" stroke="#C9A96E" strokeWidth="5" strokeDasharray="68.5 88" />
        </svg>
      </div>
      <div className="space-y-1.5 mt-4">
        <div className="flex items-center justify-between font-inter text-[8px] text-white/85">
          <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#C9A96E]" />Women</span>
          <span>78%</span>
        </div>
        <div className="flex items-center justify-between font-inter text-[8px] text-white/85">
          <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-white/50" />Men</span>
          <span>22%</span>
        </div>
      </div>
    </Phone>
  );
}
