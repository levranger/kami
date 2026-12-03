import Link from "next/link";
import { LASER_PRICES, formatPrice } from "@/data/laserPricing";
export default function LaserPricingTable({ facialOnly = false, costArticle = false }: { facialOnly?: boolean; costArticle?: boolean }) {
  const prices = costArticle
    ? LASER_PRICES.filter(row => ["upper-lip", "underarms", "bikini", "brazilian", "half-legs", "back", "full-body"].includes(row.id))
    : facialOnly ? LASER_PRICES.slice(0, 6) : LASER_PRICES;
  const fullLegs = LASER_PRICES.find(row => row.id === "full-legs")!;
  return <div className="overflow-x-auto my-6"><table className="w-full text-left font-inter text-sm border-collapse">
    <caption className="text-left text-warm-gray mb-3">Kami Aesthetics prices in USD. Six-session packages save 20% against six individual sessions. Additional or maintenance sessions are separate.</caption>
    <thead><tr className="bg-warm-white"><th scope="col" className="p-3">Area</th><th scope="col" className="p-3">Single session</th><th scope="col" className="p-3">Package of 6 sessions</th></tr></thead>
    <tbody>{prices.map(row => <tr key={row.id} className="border-b border-warm-border"><th scope="row" className="p-3 font-medium"><Link className="text-gold underline underline-offset-2" href={`/services/lasers/${row.slug}`}>{costArticle && row.id === "half-legs" ? "Half legs / full legs" : row.label}</Link></th><td className="p-3">{formatPrice(row.single)}{costArticle && row.id === "half-legs" && ` / ${formatPrice(fullLegs.single)}`}</td><td className="p-3">{formatPrice(row.package)}{costArticle && row.id === "half-legs" && ` / ${formatPrice(fullLegs.package)}`}</td></tr>)}</tbody>
  </table></div>;
}
