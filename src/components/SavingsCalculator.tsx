"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { BOOKING_URL } from "@/data/constants";

import { LASER_PRICES, formatPrice } from "@/data/laserPricing";

function Stepper({
  label, value, onDecrement, onIncrement, display,
}: {
  label: string; value: number; onDecrement: () => void; onIncrement: () => void; display: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="font-inter text-sm text-[#1A1A1A]">{label}</span>
      <div className="flex items-center gap-3">
        <button
          onClick={onDecrement}
          className="w-8 h-8 flex items-center justify-center border border-warm-border hover:border-[#1A1A1A] transition-colors duration-200"
          aria-label={`Decrease ${label}`}
        >
          <Minus className="h-3 w-3" />
        </button>
        <span className="font-inter text-sm font-semibold text-gold w-14 text-center">{display}</span>
        <button
          onClick={onIncrement}
          className="w-8 h-8 flex items-center justify-center border border-warm-border hover:border-[#1A1A1A] transition-colors duration-200"
          aria-label={`Increase ${label}`}
        >
          <Plus className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}

export default function SavingsCalculator({ defaultArea = "underarms" }: { defaultArea?: string }) {
  const [areaId, setAreaId] = useState(defaultArea);
  const area = LASER_PRICES.find(row => row.id === areaId) ?? LASER_PRICES[6];
  const laserCost = area.package;
  const [method, setMethod] = useState<"waxing" | "shaving" | "both">("waxing");
  const [waxSessions, setWaxSessions] = useState(1);
  const [waxCost, setWaxCost] = useState(60);
  const [shavingCost, setShavingCost] = useState(20);
  const [years, setYears] = useState(3);

  const waxingTotal = ["waxing", "both"].includes(method) ? waxSessions * waxCost * 12 * years : 0;
  const shavingTotal = ["shaving", "both"].includes(method) ? shavingCost * 12 * years : 0;
  const currentTotal = waxingTotal + shavingTotal;
  const savings = currentTotal - laserCost;

  return (
    <div className="border-2 border-gold rounded-sm p-6 md:p-8 bg-white">
      <div className="flex items-center gap-3 mb-2">
        <div className="h-px w-8 bg-gold" />
        <span className="font-inter text-xs tracking-[0.3em] uppercase text-gold font-medium">Free Calculator</span>
      </div>
      <h2 className="font-playfair text-2xl md:text-3xl font-bold text-[#1A1A1A] mb-2">
        How Much Will You Save With Laser?
      </h2>
      <p className="font-inter text-sm text-warm-gray mb-8">
        Enter what you currently spend on waxing or shaving — see how fast laser pays for itself.
      </p>

      <div className="space-y-6">
        {/* Method */}
        <div>
          <label className="font-inter text-sm font-semibold text-[#1A1A1A] block mb-2">
            Current hair removal method
          </label>
          <div className="flex gap-2 flex-wrap">
            {(["waxing", "shaving", "both"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMethod(m)}
                className={`font-inter text-sm px-4 py-2 rounded-none border transition-colors duration-200 capitalize ${
                  method === m
                    ? "bg-[#1A1A1A] text-white border-[#1A1A1A]"
                    : "bg-white text-[#1A1A1A] border-warm-border hover:border-[#1A1A1A]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* Waxing inputs */}
        {["waxing", "both"].includes(method) && (
          <div className="space-y-4 border border-warm-border p-4">
            <Stepper
              label="Waxing sessions per month"
              value={waxSessions}
              display={`${waxSessions}x`}
              onDecrement={() => setWaxSessions((v) => Math.max(1, v - 1))}
              onIncrement={() => setWaxSessions((v) => Math.min(4, v + 1))}
            />
            <Stepper
              label="Cost per session"
              value={waxCost}
              display={`$${waxCost}`}
              onDecrement={() => setWaxCost((v) => Math.max(30, v - 5))}
              onIncrement={() => setWaxCost((v) => Math.min(150, v + 5))}
            />
          </div>
        )}

        {/* Shaving inputs */}
        {["shaving", "both"].includes(method) && (
          <div className="border border-warm-border p-4">
            <Stepper
              label="Razors & products per month"
              value={shavingCost}
              display={`$${shavingCost}`}
              onDecrement={() => setShavingCost((v) => Math.max(5, v - 5))}
              onIncrement={() => setShavingCost((v) => Math.min(50, v + 5))}
            />
          </div>
        )}

        {/* Years */}
        <div>
          <label className="font-inter text-sm font-semibold text-[#1A1A1A] block mb-2">
            Calculate over
          </label>
          <div className="flex gap-2">
            {[1, 3, 5, 10].map((y) => (
              <button
                key={y}
                onClick={() => setYears(y)}
                className={`font-inter text-sm px-4 py-2 rounded-none border transition-colors duration-200 ${
                  years === y
                    ? "bg-[#1A1A1A] text-white border-[#1A1A1A]"
                    : "bg-white text-[#1A1A1A] border-warm-border hover:border-[#1A1A1A]"
                }`}
              >
                {y}yr
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6"><label htmlFor="laser-price-area" className="block font-inter text-sm font-semibold mb-2">Compare a six-session package</label><select id="laser-price-area" value={areaId} onChange={event => setAreaId(event.target.value)} className="w-full border border-warm-border p-3 bg-white text-sm">{LASER_PRICES.map(row => <option key={row.id} value={row.id}>{row.label} — {formatPrice(row.package)}</option>)}</select><p className="font-inter text-xs text-warm-gray mt-2">Compare your shaving or waxing costs for the same area. This estimate covers six laser sessions; extra sessions and maintenance are not included. Results and total treatment needs vary.</p></div>

      {/* Results */}
      <div className="mt-8 bg-[#1A1A1A] rounded-sm p-6 space-y-3">
        <div className="flex justify-between font-inter text-sm text-white/70">
          <span>Current method ({years} yr{years > 1 ? "s" : ""})</span>
          <span>${currentTotal.toLocaleString()}</span>
        </div>
        <div className="flex justify-between font-inter text-sm text-white/70">
          <span>{area.label}: 6 sessions</span>
          <span>${laserCost.toLocaleString()}</span>
        </div>
        <div className="border-t border-white/10 pt-3">
          {savings > 0 ? (
            <>
              <p className="font-inter text-xs text-white/50 uppercase tracking-widest mb-1">Estimated difference</p>
              <p className="font-playfair text-4xl font-bold text-gold">
                ${savings.toLocaleString()}
              </p>
              <p className="font-inter text-sm text-white/50 mt-1">over {years} year{years > 1 ? "s" : ""}</p>
            </>
          ) : (
            <p className="font-inter text-sm text-white/60">
              For these inputs, the six-session laser package costs {formatPrice(Math.abs(savings))} more than your current method over this period.
            </p>
          )}
        </div>
      </div>

      <a
        href={BOOKING_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-6 inline-block w-full text-center bg-[#1A1A1A] hover:bg-gold text-white font-inter text-sm tracking-wider px-6 py-3 transition-colors duration-300"
      >
        Book Your Free Consultation
      </a>
    </div>
  );
}
