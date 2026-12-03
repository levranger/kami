// Prices and offer terms confirmed by Lev in his November 19, 2026 email to Igor.
export const LASER_PRICES = [
  { id: "upper-lip", label: "Upper lip", single: 25, package: 120, slug: "upper-lip-hair-removal" },
  { id: "chin", label: "Chin", single: 25, package: 120, slug: "facial-hair-removal" },
  { id: "lip-chin", label: "Upper lip + chin", single: 35, package: 168, slug: "facial-hair-removal" },
  { id: "full-face", label: "Full face", single: 80, package: 384, slug: "facial-hair-removal" },
  { id: "neck", label: "Neck", single: 55, package: 264, slug: "neck-hair-removal" },
  { id: "beard-line", label: "Beard line", single: 50, package: 240, slug: "neck-hair-removal" },
  { id: "underarms", label: "Underarms", single: 60, package: 288, slug: "underarm-hair-removal" },
  { id: "bikini", label: "Bikini line", single: 69, package: 331.20, slug: "bikini-hair-removal" },
  { id: "brazilian", label: "Full Brazilian", single: 109, package: 523.20, slug: "bikini-hair-removal" },
  { id: "half-legs", label: "Half legs", single: 120, package: 576, slug: "leg-hair-removal" },
  { id: "full-legs", label: "Full legs", single: 210, package: 1008, slug: "leg-hair-removal" },
  { id: "back", label: "Full back", single: 178, package: 854.40, slug: "back-hair-removal" },
  { id: "chest", label: "Chest", single: 97, package: 465.60, slug: "chest-hair-removal" },
  { id: "full-body", label: "Full body", single: 600, package: 2880, slug: "laser-hair-removal" },
];
export const LASER_AREA_LINKS = [
  ["Facial laser hair removal", "facial"], ["Upper lip", "upper-lip"], ["Eyebrows and unibrow", "eyebrow"], ["Ears", "ear"], ["Neck and beard line", "neck"], ["Underarms", "underarm"], ["Bikini and Brazilian", "bikini"], ["Arms", "arm"], ["Legs", "leg"], ["Stomach", "stomach"], ["Chest", "chest"], ["Back", "back"],
].map(([label, area]) => ({ label, href: `/services/lasers/${area}-hair-removal` }));
export const LASER_OFFER_TERMS = "One session of Full Brazilian + underarms + half legs for $149. First-time clients only. No substitutions. Shave beforehand; do not wax or sugar.";
export const PAYMENT_OPTIONS = "We accept major credit and debit cards and offer Cherry and CareCredit financing, subject to approval. Memberships are available; ask our team for current terms and what is included.";
export function formatPrice(price: number) { return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: price % 1 ? 2 : 0 }).format(price); }
