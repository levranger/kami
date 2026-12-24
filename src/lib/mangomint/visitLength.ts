// Visit length per Mangomint service (minutes). Lev, Dec 24: Botox 45, Filler 60, Must Have 30,
// Laser hair removal 45, IPL at least 45. FIXED lengths override whatever Mia sends; MIN lengths
// only raise it. Keep Mangomint's own service durations in sync so availability matches.
const FIXED_DURATION: Record<number, number> = { 42: 45, 46: 60, 53: 45, 57: 30, 58: 30 };
const MIN_DURATION: Record<number, number> = { 47: 45, 48: 45, 49: 45, 50: 45, 51: 45 };
const DEFAULT_DURATION: Record<number, number> = { 43: 60, 82: 45 };
export function visitLength(serviceId: number, sent?: number | string): number {
  if (FIXED_DURATION[serviceId]) return FIXED_DURATION[serviceId];
  const n = Number(sent) || DEFAULT_DURATION[serviceId] || 30;
  return Math.max(n, MIN_DURATION[serviceId] ?? 0);
}
