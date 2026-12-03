import Link from "next/link";
import type { ReactNode } from "react";
import { treatments } from "@/data/treatments";
import briefContent from "@/data/seoBriefContent.json";
import { LASER_AREA_LINKS, LASER_OFFER_TERMS, PAYMENT_OPTIONS } from "@/data/laserPricing";
import { BOOKING_URL, MAPS_URL, PHONE_HREF, PHONE_NUMBER } from "@/data/constants";
import LaserPricingTable from "./LaserPricingTable";
import SavingsCalculator from "@/components/SavingsCalculator";
import TechnologySection from "./TechnologySection";
import BeforeAfterSection from "./BeforeAfterSection";
import { iplResults } from "@/data/iplResults";
import ServiceFAQ from "./ServiceFAQ";

export type SeoServiceSlug = "laser-hair-removal" | "ipl-treatments" | "facial-hair-removal";
export function isSeoService(slug: string): slug is SeoServiceSlug { return ["laser-hair-removal", "ipl-treatments", "facial-hair-removal"].includes(slug); }
const linkMap: Record<string, string> = {
  "full body laser hair removal guide": "/blog/full-body-laser-hair-removal",
  "Brazilian laser hair removal guide": "/blog/brazilian-laser-hair-removal",
  "neck and beard line laser hair removal": "/services/lasers/neck-hair-removal",
  "is laser hair removal permanent?": "/blog/is-laser-hair-removal-permanent",
  "ResurFX laser resurfacing": "/services/lasers/resurfx", "(954) 469-7153": "tel:+19544697153",
  "Valeriia Polshkova": "/team/valeriia-polshkova", "Dr. Paul M. Goldberg, MD": "/team/paul-goldberg", "Valeriia Tiertyshnikova, APRN": "/team/valeriia-tiertyshnikova",
  "laser hair removal for PCOS": "/blog/laser-hair-removal-pcos", "laser hair removal for darker skin": "/services/lasers/laser-hair-removal-dark-skin",
  "does laser hair removal hurt?": "/blog/does-laser-hair-removal-hurt", "laser hair removal cost": "/blog/laser-hair-removal-cost",
};
export function SeoText({ text }: { text: string }) {
  const matches = Object.keys(linkMap).sort((a,b) => b.length-a.length);
  const nodes: ReactNode[] = []; let rest = text;
  while (rest) {
    const found = matches.map(label => ({ label, index: rest.indexOf(label) })).filter(x => x.index >= 0).sort((a,b)=>a.index-b.index)[0];
    if (!found) { nodes.push(rest); break; }
    nodes.push(rest.slice(0,found.index)); nodes.push(<Link key={nodes.length} href={linkMap[found.label]} className="text-gold underline underline-offset-2">{found.label}</Link>); rest=rest.slice(found.index+found.label.length);
  }
  return <>{nodes}</>;
}
function Copy({ lines }: { lines: string[] }) {
  return <>{lines.map((line,index) => /^H2\s/.test(line) ? <h2 key={index} className="font-playfair text-2xl font-bold mt-10 mb-5">{line.replace(/^H2\s+/,"")}</h2> : /^H3\s/.test(line) ? <h3 key={index} className="font-playfair text-lg font-semibold mt-6 mb-3">{line.replace(/^H3\s+/,"")}</h3> : <p key={index} className="font-inter text-sm md:text-base text-warm-gray leading-relaxed mb-4"><SeoText text={line} /></p>)}</>;
}
export function SeoBookingCta({ offer = true, costArticle = false, painArticle = false }: { offer?: boolean; costArticle?: boolean; painArticle?: boolean }) {
  return <aside className="my-8 border border-gold/40 bg-warm-white p-6 rounded-sm"><p className="font-inter text-sm mb-4">{offer ? (costArticle ? "New to Kami Aesthetics? Start with $149 for Full Brazilian, underarms and half legs." : LASER_OFFER_TERMS) : (painArticle ? "Nervous about your first session? Book a consultation and we will test the settings on a small area first." : "Nervous about your first session? Book a consultation to discuss your skin, hair and comfort with our treatment team.")}</p><a href={BOOKING_URL} target="_blank" rel="noopener noreferrer" data-track="booking_click" data-track-location="seo_content" className="inline-block bg-gold text-white px-5 py-3 font-inter text-sm">{offer ? "Claim the $149 Offer" : "Book a Consultation"}</a></aside>;
}
export default function SeoServiceContent({ slug }: { slug: SeoServiceSlug }) {
  const brief = briefContent[slug];
  const section = (n: string) => <Copy lines={(brief.sections as Record<string,string[]>)[n] ?? []} />;
  const facial = slug === "facial-hair-removal"; const ipl = slug === "ipl-treatments";
  return <>
    {!ipl ? <>
      <Copy lines={brief.sections["2"].slice(0,4)} />
      <ul className="list-disc pl-6 space-y-3 font-inter text-sm md:text-base text-warm-gray mb-6">{brief.sections["2"].slice(4).map(line => <li key={line}><SeoText text={line} /></li>)}</ul>
    </> : section("2")}
    {ipl ? <>
      <Copy lines={briefContent["ipl-treatments"].sections["3"].slice(0,1)} />
      <ul className="list-disc pl-6 space-y-3 font-inter text-sm md:text-base text-warm-gray mb-6">{briefContent["ipl-treatments"].sections["3"].slice(1,6).map(line => <li key={line}><SeoText text={line} /></li>)}</ul>
      <Copy lines={briefContent["ipl-treatments"].sections["3"].slice(6)} />
      <p className="font-inter text-sm mb-6">Read our guide to the <Link className="text-gold underline" href="/blog/ipl-photofacial-sun-damage">IPL photofacial for sun damage</Link>.</p>
      {section("4")}
      <Copy lines={briefContent["ipl-treatments"].sections["5"].slice(0,1)} />
      <ol className="list-decimal pl-6 space-y-4 font-inter text-sm md:text-base text-warm-gray mb-6">{briefContent["ipl-treatments"].sections["5"].slice(1).map(line => <li key={line}><SeoText text={line} /></li>)}</ol>
      {iplResults.consentVerified && <BeforeAfterSection title={iplResults.title} subtitle={iplResults.subtitle} pairs={iplResults.pairs} />}
      <Copy lines={briefContent["ipl-treatments"].sections["7"].slice(0,1)} />
      <ul className="list-disc pl-6 space-y-3 font-inter text-sm md:text-base text-warm-gray mb-6">{briefContent["ipl-treatments"].sections["7"].slice(1).map(line => <li key={line}><SeoText text={line} /></li>)}</ul>
      <h2 className="font-playfair text-2xl font-bold mt-10 mb-5">IPL Photofacial Pricing</h2>
      <div className="overflow-x-auto"><table className="w-full text-left font-inter text-sm"><caption className="text-left mb-3">Price depends on the area and how many sessions you need. We confirm your plan and price at the consultation. Prices in USD.</caption><thead><tr><th scope="col" className="p-3">Area</th><th scope="col" className="p-3">Single session</th><th scope="col" className="p-3">3 sessions</th></tr></thead><tbody><tr className="border-y border-warm-border"><th scope="row" className="p-3">Half face</th><td className="p-3">$180</td><td className="p-3">$459</td></tr><tr className="border-b border-warm-border"><th scope="row" className="p-3">Full face</th><td className="p-3">$360</td><td className="p-3">$918</td></tr></tbody></table></div>
      <p className="font-inter text-sm text-warm-gray my-4">For face and neck, chest, hands or other areas, request a quote at your consultation.</p>
      <TechnologySection title="Why We Use the Lumenis Stellar M22" content={briefContent["ipl-treatments"].sections["9"][1]} items={[2,4,6].map(index => ({ label: briefContent["ipl-treatments"].sections["9"][index].replace(/^H3\s+/, ""), description: briefContent["ipl-treatments"].sections["9"][index+1] }))} />
    </> : <>
      <h2 className="font-playfair text-2xl font-bold mt-10 mb-5">{facial ? "Areas We Treat on the Face and Neck" : "Areas We Treat"}</h2>
      {!facial && <p className="font-inter text-sm md:text-base text-warm-gray mb-6">We treat almost every area of the face and body. Choose an area to see session times, how many sessions are usually needed and what to expect.</p>}
      {facial ? <ul className="list-disc pl-6 space-y-3 font-inter text-sm text-warm-gray mb-6">
        <li><Link href="/services/lasers/upper-lip-hair-removal" className="text-gold underline">Upper lip</Link>: the most requested facial area, about 5 minutes</li>
        <li>Chin and jawline: common with hormonal hair growth and PCOS</li>
        <li>Cheeks and sideburns: for soft or dark hair that shows under makeup</li>
        <li><Link href="/services/lasers/eyebrow-hair-removal" className="text-gold underline">Eyebrows and unibrow</Link>: assessed individually; we do not treat inside the eyebrow line or close to the eyes</li>
        <li><Link href="/services/lasers/neck-hair-removal" className="text-gold underline">Neck and beard line</Link>: a defined beard edge and fewer razor bumps for men</li>
        <li><Link href="/services/lasers/ear-hair-removal" className="text-gold underline">Ears</Link>: outer ear hair for men</li>
      </ul> : <div className="grid sm:grid-cols-2 gap-8 mb-6">{[{title:"Face and neck",areas:LASER_AREA_LINKS.slice(0,5)},{title:"Body",areas:LASER_AREA_LINKS.slice(5)}].map(group => <div key={group.title}><h3 className="font-playfair text-lg font-semibold mb-3">{group.title}</h3><ul className="space-y-3">{group.areas.map(area => <li key={area.href}><Link className="text-gold underline underline-offset-2 font-inter text-sm" href={area.href}>{area.label}</Link></li>)}</ul></div>)}</div>}
      {facial ? <p className="font-inter text-sm text-warm-gray mb-4">Treating more than the face? See all areas on our <Link href="/services/lasers/laser-hair-removal" className="text-gold underline">laser hair removal in Aventura</Link> page.</p> : <p className="font-inter text-sm text-warm-gray mb-4">Planning more than one area? Read our guides to <Link className="text-gold underline" href="/blog/full-body-laser-hair-removal">full body laser hair removal</Link>, <Link className="text-gold underline" href="/blog/laser-hair-removal-for-men">laser hair removal for men</Link> and <Link className="text-gold underline" href="/blog/brazilian-laser-hair-removal">Brazilian laser hair removal</Link>. For deeper skin tones, see <Link className="text-gold underline" href="/services/lasers/laser-hair-removal-dark-skin">laser hair removal for darker skin</Link>.</p>}
      {facial ? <TechnologySection title="How the Splendor X Works on Facial Hair" content={briefContent["facial-hair-removal"].sections["4"][1]} items={treatments.find(treatment => treatment.slug === "facial-hair-removal")?.uniqueSections?.find(section => section.type === "technology")?.items ?? []} /> : <TechnologySection title="How the Splendor X Works" content={briefContent["laser-hair-removal"].sections["4"].slice(1,3).join("\n\n")} items={[3,5,7,9].map(index => ({label:briefContent["laser-hair-removal"].sections["4"][index].replace(/^H3\s+/,""),description:briefContent["laser-hair-removal"].sections["4"][index+1]}))} />}
      {section("5")}
      {facial ? section("6") : <><Copy lines={briefContent["laser-hair-removal"].sections["6"].slice(0,1)} /><ol className="list-decimal pl-6 space-y-4 font-inter text-sm md:text-base text-warm-gray mb-6">{briefContent["laser-hair-removal"].sections["6"].slice(1).map(line => <li key={line}><SeoText text={line} /></li>)}</ol></>}
      {facial && section("7")}
      <h2 className="font-playfair text-2xl font-bold mt-10 mb-5">{facial ? "Facial Laser Hair Removal Pricing" : "Laser Hair Removal Pricing and the $149 New-Client Package"}</h2>
      {!facial && <><p className="font-inter text-sm md:text-base text-warm-gray mb-4">Your price depends on the areas you treat and the number of sessions. We confirm a quote at your consultation, with no obligation to book. See the full price list below, or read our breakdown of <Link className="text-gold underline" href="/blog/laser-hair-removal-cost">what laser hair removal costs</Link>.</p><p className="font-inter text-sm md:text-base text-warm-gray mb-4">New clients: $149 for one session of Full Brazilian, underarms and half legs (individual sessions total $289). First-time clients only; no substitutions.</p></>}
      <LaserPricingTable facialOnly={facial} />
      {!facial && <p className="font-inter text-sm text-warm-gray mb-4">{PAYMENT_OPTIONS}</p>}
      <p className="font-inter text-sm mb-4">We confirm your price at the consultation. For a full breakdown, see <Link href="/blog/laser-hair-removal-cost" className="text-gold underline">how much laser hair removal costs</Link>.</p>
      {!facial && <SeoBookingCta />}
      <div id="savings-calculator" className="mt-10"><SavingsCalculator defaultArea={facial ? "full-face" : "underarms"} /></div>
      {!facial && <><h2 className="font-playfair text-2xl font-bold mt-10 mb-5">Visiting Us From Aventura, Sunny Isles and Hallandale</h2><p className="font-inter text-sm text-warm-gray mb-4">Kami Aesthetics is at 2999 NE 191st St, Suite 906, 9th Floor, Aventura, FL 33180, across from Aventura Mall. Free parking is available downstairs, then take the elevator to the 9th floor.</p><ul className="list-disc pl-6 space-y-2 font-inter text-sm text-warm-gray mb-4">{["Sunny Isles Beach: about 10 minutes", "Golden Beach: about 10 minutes", "Hallandale Beach: about 10 minutes", "North Miami Beach: about 15 minutes", "Bal Harbour: about 20 minutes"].map(line => <li key={line}>{line}</li>)}</ul><p className="font-inter text-sm text-warm-gray mb-4">Drive times are approximate and depend on traffic. We are open Monday to Saturday, 10 AM to 6 PM; other hours by appointment. We speak English, Russian and Ukrainian. Call <a className="text-gold underline" href={PHONE_HREF}>(954) 469-7153</a> or <a className="text-gold underline" href={BOOKING_URL} target="_blank" rel="noopener noreferrer">book online</a>.</p><a href={MAPS_URL} target="_blank" rel="noopener noreferrer" className="inline-block bg-gold text-white px-5 py-3 font-inter text-sm">Get Directions</a></>}
    </>}
    <h2 className="font-playfair text-2xl font-bold mt-10 mb-5">{ipl ? "IPL Photofacial" : facial ? "Facial Laser Hair Removal" : "Laser Hair Removal"} FAQs</h2>
    <ServiceFAQ items={brief.faq} renderAnswer={!ipl ? answer => <SeoText text={answer} /> : undefined} />
    {!ipl && <p className="font-inter text-sm mt-6">More answers: <Link href="/blog/does-laser-hair-removal-hurt" className="text-gold underline">does laser hair removal hurt?</Link> and <Link href="/blog/is-laser-hair-removal-permanent" className="text-gold underline">is laser hair removal permanent?</Link></p>}
    <p className="font-inter text-sm mt-6">Questions? <a className="text-gold underline" href={PHONE_HREF}>Call {PHONE_NUMBER}</a>.</p>
  </>;
}
