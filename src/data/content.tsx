import type {
  ServicePageContent,
  Promotion,
  BlogPost,
  FAQEntry,
} from "@/types";
import Link from "next/link";
import { applySeoBlogUpdates } from "./seoBlogUpdates";
import { applySeoServiceUpdates } from "./seoServiceOverrides";
import { treatments } from "./treatments";
import { BOOKING_URL, SPLENDOR_X_IMAGE, DEFAULT_OG_IMAGE, INSTAGRAM_URL, FACEBOOK_URL, TIKTOK_URL } from "./constants";
import { laserVsWaxingBody } from "./blog/laser-vs-waxing";
import { splendorXAllSkinTypesBody } from "./blog/splendor-x-skin-types";
import { iplSunDamageBody } from "./blog/ipl-sun-damage";
import { peptideTherapyBody } from "./blog/peptide-therapy-fda-2026";
import { laserHairRemovalCostBody } from "./blog/laser-hair-removal-cost";
import { botoxCostBody } from "./blog/botox-cost";
import { botoxHowLongBody } from "./blog/botox-how-long-does-it-last";
import { doesLaserHurtBody } from "./blog/does-laser-hair-removal-hurt";
import { isLaserPermanentBody } from "./blog/is-laser-hair-removal-permanent";
import { lipFillerCostBody } from "./blog/lip-filler-cost";
import { whatIsBotoxBody } from "./blog/what-is-botox";
import { brazilianLaserGuideBody } from "./blog/brazilian-laser-hair-removal";
import { botoxHowLongToWorkBody } from "./blog/botox-how-long-to-work";
import { bikiniLaserBody } from "./blog/bikini-laser-hair-removal";
import { isBotoxSafeBody } from "./blog/is-botox-safe";
import { underarmLaserBody } from "./blog/underarm-laser-hair-removal";
import { botoxLipFlipBody } from "./blog/botox-lip-flip";
import { laserHairRemovalPCOSBody } from "./blog/laser-hair-removal-pcos";
import { botoxForeheadLinesBody } from "./blog/botox-forehead-lines";
import { whatNotToDoAfterBotoxBody } from "./blog/what-not-to-do-after-botox";
import { laserVsWaxing2Body } from "./blog/laser-hair-removal-vs-waxing-2";
import { lipFillerSwellingBody } from "./blog/lip-filler-swelling";
import { botoxForeheadBeforeAfterBody } from "./blog/botox-forehead-before-and-after";
import { facialLaserHairRemovalWomenBody } from "./blog/facial-laser-hair-removal-women";
import { fullBodyLaserHairRemovalBody } from "./blog/full-body-laser-hair-removal";
import { laserHairRemovalForMenBody } from "./blog/laser-hair-removal-for-men";
import { preventativeBotoxBody } from "./blog/preventative-botox";
import { botoxVsFillerBody } from "./blog/botox-vs-filler";
import { underEyeFillerBody } from "./blog/under-eye-filler";
import { jawlineFillerBody } from "./blog/jawline-filler";
import { howLongLipFillerBody } from "./blog/how-long-does-lip-filler-last";
import { cheekFillerBody } from "./blog/cheek-filler-before-and-after";
import { earHairRemovalBody } from "./blog/ear-hair-removal";
import { laserVsWaxingEarHairBody } from "./blog/laser-vs-waxing-ear-hair";
import { eyebrowLaserHairRemovalBody } from "./blog/eyebrow-laser-hair-removal";
import { laserUnibrowBody } from "./blog/laser-unibrow";
import { biorevitalizationBody } from "./blog/biorevitalization";
import { radiesseVsHaFillersBody } from "./blog/radiesse-vs-hyaluronic-acid-fillers";
import { prpTherapyGuideBody } from "./blog/prp-therapy-guide";
import { resurfxLaserTreatmentBody } from "./blog/resurfx-laser-treatment";
import { ivTherapyGuideBody } from "./blog/iv-therapy-guide";
import { medicalWeightLossGuideBody } from "./blog/medical-weight-loss-guide";
import { getServiceUrl } from "./categories";


export * from "./constants";
export { treatments };
export type { ServicePageContent, Promotion, BlogPost, FAQEntry };

const BASE_URL = "https://kamiaesthetics.com";

// ─── Service Pages with SEO ───
const seoMap: Record<string, { title: string; description: string; keywords: string[] }> = {
  "laser-hair-removal": {
    title: "Laser Hair Removal in Aventura, FL | Kami Aesthetics",
    description:
      "Permanent laser hair removal in Aventura, FL with the Lumenis Splendor X. Safe for all skin types. Bikini, legs, underarms & more. Book your $149 new-client session.",
    keywords: ["laser hair removal aventura", "laser hair removal aventura fl", "splendor x laser", "permanent hair removal miami", "laser hair removal all skin types"],
  },
  "arm-hair-removal": {
    title: "Arm Laser Hair Removal in Aventura, FL",
    description:
      "Get smooth, hair-free arms with arm laser hair removal at Kami Aesthetics in Aventura, FL. Book your consult today.",
    keywords: ["arm laser hair removal aventura", "arm hair removal aventura fl", "laser hair removal arms miami", "smooth arms laser"],
  },
  "back-hair-removal": {
    title: "Back Laser Hair Removal in Aventura, FL",
    description:
      "Smooth, hair-free back with laser hair removal at Kami Aesthetics in Aventura, FL. Confidence, shirt off or on. Book today.",
    keywords: ["back laser hair removal aventura", "back hair removal aventura fl", "laser hair removal back miami", "back hair removal men aventura"],
  },
  "bikini-hair-removal": {
    title: "Bikini Laser Hair Removal in Aventura, FL",
    description:
      "Swimsuit-ready, year-round. Bikini laser hair removal at Kami Aesthetics in Aventura, FL. Comfortable, discreet, effective. Book now.",
    keywords: ["bikini laser hair removal aventura", "brazilian laser hair removal aventura fl", "bikini hair removal miami", "laser bikini aventura"],
  },
  "chest-hair-removal": {
    title: "Chest Laser Hair Removal in Aventura, FL",
    description:
      "Smooth, low-maintenance results with chest laser hair removal at Kami Aesthetics in Aventura, FL. Book your consult today.",
    keywords: ["chest laser hair removal aventura", "chest hair removal aventura fl", "laser hair removal chest miami", "men chest hair removal"],
  },
  "ear-hair-removal": {
    title: "Laser Ear Hair Removal in Aventura, FL",
    description:
      "Skip the trimmer. Laser ear hair removal at Kami Aesthetics in Aventura, FL offers lasting results. Book your consult today.",
    keywords: ["laser ear hair removal aventura", "ear hair removal aventura fl", "ear hair laser miami", "permanent ear hair removal"],
  },
  "eyebrow-hair-removal": {
    title: "Eyebrow Laser Hair Removal in Aventura, FL",
    description:
      "Precise, lasting results with eyebrow laser hair removal at Kami Aesthetics in Aventura, FL. Book your consult today.",
    keywords: ["eyebrow laser hair removal aventura", "unibrow laser removal aventura fl", "brow shaping laser miami", "eyebrow hair removal aventura"],
  },
  "facial-hair-removal": {
    title: "Facial Laser Hair Removal in Aventura, FL",
    description:
      "Smoother, hair-free skin with facial laser hair removal at Kami Aesthetics in Aventura, FL. Book your consult today.",
    keywords: ["facial laser hair removal aventura", "upper lip laser hair removal aventura fl", "chin hair removal laser miami", "face laser hair removal aventura"],
  },
  "leg-hair-removal": {
    title: "Leg Laser Hair Removal in Aventura, FL",
    description:
      "Smooth, hair-free legs year-round with laser hair removal at Kami Aesthetics in Aventura, FL. Book your consult today.",
    keywords: ["leg laser hair removal aventura", "leg hair removal aventura fl", "laser hair removal legs miami", "strawberry legs laser treatment aventura"],
  },
  "upper-lip-hair-removal": {
    title: "Upper Lip Laser Hair Removal in Aventura, FL",
    description:
      "Smooth, hair-free results with upper lip laser hair removal at Kami Aesthetics in Aventura, FL. Book your consult today.",
    keywords: ["upper lip laser hair removal aventura", "lip hair removal aventura fl", "laser upper lip miami", "upper lip hair removal aventura"],
  },
  "neck-hair-removal": {
    title: "Neck Laser Hair Removal in Aventura, FL",
    description:
      "Cleaner lines and smoother skin with neck laser hair removal at Kami Aesthetics in Aventura, FL. Book your consult today.",
    keywords: ["neck laser hair removal aventura", "neck hair removal aventura fl", "beard line laser miami", "neck hair removal aventura"],
  },
  "stomach-hair-removal": {
    title: "Stomach Laser Hair Removal in Aventura, FL",
    description:
      "Smooth, confident skin with stomach laser hair removal at Kami Aesthetics in Aventura, FL. Book your consult today.",
    keywords: ["stomach laser hair removal aventura", "abdomen hair removal aventura fl", "happy trail laser removal miami", "stomach hair removal aventura"],
  },
  "underarm-hair-removal": {
    title: "Underarm Laser Hair Removal in Aventura, FL",
    description:
      "Smooth, brighter underarms with underarm laser hair removal at Kami Aesthetics in Aventura, FL. Book your consult today.",
    keywords: ["underarm laser hair removal aventura", "underarm hair removal aventura fl", "armpit laser hair removal miami", "underarm hair removal aventura"],
  },
  "laser-hair-removal-dark-skin": {
    title: "Laser Hair Removal for Dark Skin in Aventura, FL",
    description:
      "Safe, effective laser hair removal for dark and brown skin at Kami Aesthetics in Aventura, FL. Book your consult today.",
    keywords: ["laser hair removal dark skin aventura", "laser hair removal brown skin aventura fl", "laser hair removal fitzpatrick iv v vi miami", "dark skin laser hair removal aventura"],
  },
  "ipl-treatments": {
    title: "IPL Treatments in Aventura FL | Kami Aesthetics",
    description:
      "IPL photofacial treatments in Aventura FL for sun damage, rosacea, and uneven skin tone. Book at Kami Aesthetics today.",
    keywords: ["ipl photofacial aventura", "stellar m22", "sun damage treatment miami", "rosacea treatment aventura"],
  },
  resurfx: {
    title: "ResurFX Laser Aventura | Skin Resurfacing",
    description:
      "Non-ablative fractional laser resurfacing in Aventura, FL. ResurFX treats acne scars, stretch marks, and fine lines with minimal downtime.",
    keywords: ["resurfx aventura", "fractional laser miami", "acne scar treatment aventura", "skin resurfacing miami"],
  },
  botox: {
    title: "Botox Aventura | Natural-Looking Results",
    description:
      "Expert Botox injections in Aventura, FL. Natural-looking results that smooth wrinkles while preserving your expressions. No downtime, 15-minute treatment.",
    keywords: ["botox aventura", "botox near me", "natural botox miami", "wrinkle treatment aventura"],
  },
  "dermal-fillers": {
    title: "Dermal Fillers Aventura | Lip & Cheek Filler",
    description:
      "Premium dermal fillers in Aventura, FL. Restore volume, enhance contours, and rejuvenate your look with hyaluronic acid fillers. Immediate results.",
    keywords: ["dermal fillers aventura", "lip filler miami", "cheek filler aventura", "juvederm aventura"],
  },
  biorevitalization: {
    title: "Biorevitalization Aventura, FL | Skin Hydration Treatment",
    description:
      "Refresh dull, dehydrated-looking skin with personalized biorevitalization treatments at Kami Aesthetics in Aventura. Book your consultation today.",
    keywords: [
      "biorevitalization aventura",
      "biorevitalization aventura fl",
      "biorevitalization treatment near me",
      "skin booster aventura",
      "injectable skin hydration aventura",
      "skin rejuvenation injections aventura",
      "facial hydration treatment aventura",
      "biorevitalization miami",
      "skin quality treatment aventura",
    ],
  },
  radiesse: {
    title: "Radiesse Aventura, FL | Collagen Biostimulator",
    description:
      "Discover Radiesse in Aventura for natural-looking volume, improved facial contours, and collagen stimulation. Book a consultation at Kami Aesthetics.",
    keywords: [
      "radiesse aventura",
      "radiesse injections aventura fl",
      "radiesse filler aventura",
      "collagen biostimulator aventura",
      "radiesse jawline",
      "calcium hydroxylapatite filler",
      "biostimulator treatment miami",
      "radiesse north miami",
    ],
  },
  "prp-therapy": {
    title: "PRP Therapy Aventura | Vampire Facial",
    description:
      "PRP therapy and Vampire Facial in Aventura, FL, using a concentrate prepared from your own blood. Book a consultation at Kami Aesthetics.",
    keywords: ["prp therapy aventura", "vampire facial miami", "prp hair restoration aventura", "platelet rich plasma miami"],
  },
  "iv-therapy": {
    title: "IV Therapy in Aventura FL | Kami Aesthetics",
    description:
      "Provider-guided IV therapy in Aventura FL, featuring individualized vitamin, mineral, and hydration formulations. Evaluation and provider authorization required. Request a consultation at Kami Aesthetics.",
    keywords: ["iv therapy aventura", "iv drip aventura fl", "vitamin infusion miami", "iv wellness aventura"],
  },
  "weight-loss": {
    title: "Medical Weight Loss in Aventura FL | Kami Aesthetics",
    description:
      "Medically supervised weight loss in Aventura FL. Personalized protocols, GLP-1 support, and ongoing guidance. Book your consultation at Kami Aesthetics.",
    keywords: ["medical weight loss aventura", "glp-1 aventura fl", "weight management miami", "medically supervised weight loss aventura"],
  },
};

export const relatedBlogMap: Record<string, string[]> = {
  "ear-hair-removal": ["ear-hair-removal", "laser-vs-waxing-ear-hair"],
  "eyebrow-hair-removal": ["eyebrow-laser-hair-removal-shaping-vs-full-removal", "laser-unibrow-stray-brow-hairs"],
};

const relatedMap: Record<string, string[]> = {
  "laser-hair-removal": ["arm-hair-removal", "leg-hair-removal", "bikini-hair-removal"],
  "arm-hair-removal": ["laser-hair-removal", "leg-hair-removal", "back-hair-removal"],
  "back-hair-removal": ["laser-hair-removal", "chest-hair-removal", "arm-hair-removal"],
  "bikini-hair-removal": ["laser-hair-removal", "leg-hair-removal", "underarm-hair-removal"],
  "chest-hair-removal": ["back-hair-removal", "stomach-hair-removal", "laser-hair-removal"],
  "ear-hair-removal": ["eyebrow-hair-removal", "facial-hair-removal", "neck-hair-removal"],
  "eyebrow-hair-removal": ["ear-hair-removal", "facial-hair-removal", "upper-lip-hair-removal"],
  "facial-hair-removal": ["upper-lip-hair-removal", "neck-hair-removal", "eyebrow-hair-removal"],
  "leg-hair-removal": ["laser-hair-removal", "bikini-hair-removal", "underarm-hair-removal"],
  "upper-lip-hair-removal": ["facial-hair-removal", "eyebrow-hair-removal", "neck-hair-removal"],
  "neck-hair-removal": ["facial-hair-removal", "upper-lip-hair-removal", "ear-hair-removal"],
  "stomach-hair-removal": ["chest-hair-removal", "back-hair-removal", "laser-hair-removal"],
  "underarm-hair-removal": ["laser-hair-removal", "bikini-hair-removal", "arm-hair-removal"],
  "laser-hair-removal-dark-skin": ["laser-hair-removal", "bikini-hair-removal", "leg-hair-removal"],
  "ipl-treatments": ["resurfx", "biorevitalization", "laser-hair-removal"],
  resurfx: ["ipl-treatments", "biorevitalization", "prp-therapy"],
  botox: ["dermal-fillers", "radiesse", "prp-therapy"],
  "dermal-fillers": ["botox", "radiesse", "biorevitalization", "prp-therapy"],
  radiesse: ["dermal-fillers", "botox", "prp-therapy"],
  biorevitalization: ["dermal-fillers", "radiesse", "botox", "prp-therapy", "ipl-treatments", "resurfx"],
  "prp-therapy": ["botox", "biorevitalization", "iv-therapy"],
  "iv-therapy": ["prp-therapy", "weight-loss"],
  "weight-loss": ["iv-therapy", "prp-therapy"],
};

const ctaMap: Record<string, { headline: string; subtext: string }> = {
  "laser-hair-removal": {
    headline: "Ready for Smooth, Hair-Free Skin?",
    subtext: "Join hundreds of Aventura clients who trust Kami Aesthetics for permanent laser hair removal with the Splendor X.",
  },
  "arm-hair-removal": {
    headline: "Ready for Smooth, Hair-Free Arms?",
    subtext: "Say goodbye to razors and hello to effortlessly smooth skin — made for South Florida living.",
  },
  "back-hair-removal": {
    headline: "Ready to Ditch the Razor for Good?",
    subtext: "Get a smoother back, made for boat days, beach days, and South Florida heat.",
  },
  "bikini-hair-removal": {
    headline: "Ready for Swimsuit-Ready Confidence?",
    subtext: "Smoother, low-maintenance skin — made for South Florida's year-round beach season.",
  },
  "chest-hair-removal": {
    headline: "Ready for Smoother, Lower-Maintenance Skin?",
    subtext: "Skip the razor and the redness, and let laser do the work instead.",
  },
  "ear-hair-removal": {
    headline: "Ready to Skip the Trimmer for Good?",
    subtext: "Get a cleaner, longer-lasting solution to unwanted ear hair.",
  },
  "eyebrow-hair-removal": {
    headline: "Ready for Cleaner, More Defined Brows?",
    subtext: "Spend less time tweezing and more time enjoying a brow shape that holds.",
  },
  "facial-hair-removal": {
    headline: "Ready for Smoother, More Confident Skin?",
    subtext: "Less upkeep, longer-lasting results, and a face that's ready for anything South Florida throws at it.",
  },
  "leg-hair-removal": {
    headline: "Ready for Smooth, Confident Legs?",
    subtext: "Skip the razor and step into swimsuit season with skin that's ready year-round.",
  },
  "upper-lip-hair-removal": {
    headline: "Ready for a Smoother Upper Lip?",
    subtext: "Skip the daily plucking and get results that actually last.",
  },
  "neck-hair-removal": {
    headline: "Ready for a Cleaner, More Defined Neckline?",
    subtext: "Less daily upkeep, sharper lines, and skin that feels smoother every day.",
  },
  "stomach-hair-removal": {
    headline: "Ready for Smoother, More Confident Skin?",
    subtext: "Less upkeep for the stomach and chest, with results that actually last.",
  },
  "underarm-hair-removal": {
    headline: "Ready for Smoother, Brighter Underarms?",
    subtext: "One of our quickest treatments, with results you'll notice fast.",
  },
  "laser-hair-removal-dark-skin": {
    headline: "Ready for Safe, Effective Results, Built for Your Skin?",
    subtext: "Experience laser hair removal designed with every skin tone in mind.",
  },
  "ipl-treatments": {
    headline: "Reveal Your Clearest, Most Radiant Skin",
    subtext: "Book your IPL Stellar M22 consultation and discover how we can transform sun-damaged, uneven skin.",
  },
  resurfx: {
    headline: "Transform Your Skin From Within",
    subtext: "Schedule your ResurFX consultation and start your journey to smoother, more youthful skin.",
  },
  botox: {
    headline: "Look Refreshed, Never Frozen",
    subtext: "Our expert injectors deliver natural Botox results that enhance your beauty without changing who you are.",
  },
  "dermal-fillers": {
    headline: "Restore Volume, Enhance Your Natural Beauty",
    subtext: "Discover how premium dermal fillers can rejuvenate your appearance with immediate, natural-looking results.",
  },
  radiesse: {
    headline: "Consider Radiesse for Facial Contour",
    subtext: "Discover whether Radiesse is the right treatment for your facial contours, skin quality, and long-term aesthetic goals.",
  },
  biorevitalization: {
    headline: "Refresh Your Skin From Within",
    subtext: "Discover whether biorevitalization is the right approach for your hydration, texture, and skin-quality goals.",
  },
  "prp-therapy": {
    headline: "PRP Therapy, Using Your Own Blood",
    subtext: "Book a consultation to discuss whether PRP therapy is a fit for your skin or hair goals.",
  },
  "iv-therapy": {
    headline: "Personalized IV Therapy, By Evaluation",
    subtext: "Request a consultation to discuss individualized IV formulations with a provider at Kami Aesthetics.",
  },
  "weight-loss": {
    headline: "Start Your Medical Weight Loss Journey",
    subtext: "Book a consultation and get a personalized protocol designed around your body and your goals.",
  },
};

// ─── About-section body overrides ───
// Rich-content replacements for the plain-string fullDescription, used only where
// we need real inline <Link> cross-links within the existing About paragraph copy.
const ABOUT_BODY_OVERRIDES: Record<string, React.ReactNode> = {
  "iv-therapy": (
    <p className="font-inter text-sm md:text-base text-warm-gray leading-relaxed mb-10">
      IV therapy is a medical service in which fluids and selected nutrients are administered intravenously after an individual evaluation. At Kami Aesthetics, your goals begin the conversation, while an authorized provider determines whether treatment is appropriate and selects the formulation and dosing for you. Many clients pair IV therapy with treatments like{" "}
      <Link href="/services/wellness/prp-therapy" className="text-gold hover:text-gold-dark transition-colors">PRP therapy</Link>,{" "}
      <Link href="/services/injectables/radiesse" className="text-gold hover:text-gold-dark transition-colors">Radiesse</Link>, or{" "}
      <Link href="/services/injectables/biorevitalization" className="text-gold hover:text-gold-dark transition-colors">Biorevitalization</Link> as part of a broader wellness plan — explore our full range of{" "}
      <Link href="/services/wellness" className="text-gold hover:text-gold-dark transition-colors">wellness treatments</Link> to see what fits your goals.
    </p>
  ),
  "prp-therapy": (
    <p className="font-inter text-sm md:text-base text-warm-gray leading-relaxed mb-10">
      Platelet-Rich Plasma (PRP) therapy is performed by a licensed provider using platelets concentrated from a small sample of your own blood. We draw a small amount of blood, process it to concentrate the platelets, and then apply the PRP to the treatment area — commonly the face or scalp — as part of an individualized treatment plan. PRP can also be used alongside other treatments, such as{" "}
      <Link href="/services/wellness/iv-therapy" className="text-gold hover:text-gold-dark transition-colors">IV therapy</Link>,{" "}
      <Link href="/services/injectables/radiesse" className="text-gold hover:text-gold-dark transition-colors">Radiesse</Link>, or{" "}
      <Link href="/services/injectables/biorevitalization" className="text-gold hover:text-gold-dark transition-colors">Biorevitalization</Link>, and is one of several options in our{" "}
      <Link href="/services/wellness" className="text-gold hover:text-gold-dark transition-colors">wellness treatments</Link> lineup.
    </p>
  ),
  radiesse: (
    <p className="font-inter text-sm md:text-base text-warm-gray leading-relaxed mb-10">
      Radiesse is an injectable biostimulator made of calcium hydroxylapatite (CaHA) microspheres suspended in a smooth gel carrier — a different category of treatment than hyaluronic-acid fillers. It is a treatment used to add structural support in areas that have lost volume, and is associated with collagen and elastin production in the treated tissue. Radiesse is FDA-approved for correcting moderate to severe facial folds and wrinkles such as nasolabial folds, restoring volume loss in the back of the hands, contouring the jawline as Radiesse (+), and smoothing décolleté wrinkles using a specific saline-dilution protocol. Because it works differently than HA-based fillers, Radiesse is not dissolved with hyaluronidase and is not used to treat the lips or the area around the eyes. Whether it's the right choice for your goals is something we determine together during an individual consultation. We welcome clients from Aventura and nearby communities, including Sunny Isles Beach, Hallandale Beach, Golden Beach, North Miami, and the greater Miami area. Radiesse is one of several options within our{" "}
      <Link href="/services/injectables" className="text-gold hover:text-gold-dark transition-colors">injectable treatments</Link> — some clients also explore{" "}
      <Link href="/services/wellness/prp-therapy" className="text-gold hover:text-gold-dark transition-colors">PRP therapy</Link>,{" "}
      <Link href="/services/wellness/iv-therapy" className="text-gold hover:text-gold-dark transition-colors">IV therapy</Link>, or{" "}
      <Link href="/services/injectables/biorevitalization" className="text-gold hover:text-gold-dark transition-colors">Biorevitalization</Link> as part of a broader wellness routine.
    </p>
  ),
  biorevitalization: (
    <p className="font-inter text-sm md:text-base text-warm-gray leading-relaxed mb-10">
      Biorevitalization — also known as a skin booster treatment — focuses on skin quality rather than facial reshaping. Small amounts of a selected hydrating formulation are placed strategically within the skin to support a fresher, smoother, and more luminous appearance. It is not primarily intended to create facial volume or dramatically reshape facial contours the way traditional dermal filler does. The exact formulation depends on the product selected for your treatment plan, and every plan is customized according to your skin, medical history, and goals during an individual consultation. We welcome clients from Aventura and nearby communities, including Sunny Isles Beach, Hallandale Beach, Golden Beach, North Miami, Hollywood, and the greater Miami area. Biorevitalization is one of several options within our{" "}
      <Link href="/services/injectables" className="text-gold hover:text-gold-dark transition-colors">injectable treatments</Link> — some clients also explore{" "}
      <Link href="/services/injectables/radiesse" className="text-gold hover:text-gold-dark transition-colors">Radiesse</Link> for structural support,{" "}
      <Link href="/services/wellness/prp-therapy" className="text-gold hover:text-gold-dark transition-colors">PRP therapy</Link>, or{" "}
      <Link href="/services/wellness/iv-therapy" className="text-gold hover:text-gold-dark transition-colors">IV therapy</Link> for broader wellness goals.
    </p>
  ),
};

export const servicePages: ServicePageContent[] = treatments.map((t) => {
  const seo = seoMap[t.slug];
  const canonicalPath = getServiceUrl(t.slug);
  return applySeoServiceUpdates({
    ...t,
    seo: {
      title: seo?.title ?? `${t.title} Aventura | Kami Aesthetics`,
      description: seo?.description ?? t.shortDescription,
      canonical: `${BASE_URL}${canonicalPath}`,
      keywords: seo?.keywords,
    },
    aboutBodyOverride: ABOUT_BODY_OVERRIDES[t.slug] ?? t.aboutBodyOverride,
    locationTag: "Aventura, FL",
    relatedSlugs: relatedMap[t.slug] ?? [],
    ctaHeadline: ctaMap[t.slug]?.headline ?? `Ready for ${t.title}?`,
    ctaSubtext: ctaMap[t.slug]?.subtext ?? `Book your ${t.title.toLowerCase()} consultation today.`,
  });
});

// ─── $149 New Client Offer ───
export const newClientOffer: Promotion = {
  id: "new-client-laser-149",
  tag: "New Client Exclusive",
  title: "$149 Must-Have Laser Package",
  headline: "Your First Laser Session — Just $149",
  description:
    "Experience the Lumenis Splendor X difference with our introductory laser hair removal package. One session of Full Brazilian, underarms and half legs for first-time clients only. No substitutions. Shave before your visit; do not wax or sugar.",
  price: "$149",
  priceNote: "Individual sessions total $289",
  areas: ["Full Brazilian", "Underarms", "Half Legs"],
  cta: "Claim Your $149 Package",
  ctaUrl: BOOKING_URL,
  highlight: true,
  badge: "Most Popular",
};

// ─── Homepage FAQs ───
export const homepageFAQs: FAQEntry[] = [
  { question: "What treatments does Kami Aesthetics offer?", answer: "Kami Aesthetics is a medical aesthetics studio in Aventura, FL offering laser and light treatments (laser hair removal, IPL photofacial, ResurFX skin resurfacing), injectables (Botox and dermal fillers), PRP therapy, IV therapy, and medical weight loss. Every treatment is performed with medical-grade technology in a boutique spa environment.", category: "General" },
  { question: "Where is Kami Aesthetics located?", answer: "We are located at 2999 NE 191st St, Suite 906, Aventura, FL 33180. We serve clients from Aventura, Hallandale Beach, Sunny Isles Beach, North Miami Beach, Bal Harbour, and the surrounding Miami-Dade and Broward County areas.", category: "General" },
  { question: "What is Botox and what does it treat?", answer: "Botox is a purified protein that temporarily relaxes targeted facial muscles to smooth dynamic wrinkles. It is most commonly used for forehead lines, frown lines (the 11s), and crow's feet. Treatments take about 15 minutes with no downtime, and results typically last 3–4 months.", category: "Injectables" },
  { question: "How do dermal fillers work?", answer: "Dermal fillers use hyaluronic acid to restore lost volume, enhance facial contours, and smooth deep folds. Common treatment areas include the lips, cheeks, jawline, and under-eyes. Results are visible immediately and last 6–18 months depending on the area and product used.", category: "Injectables" },
  { question: "What is IPL photofacial and what does it help with?", answer: "IPL (Intense Pulsed Light) photofacial uses broad-spectrum light to target pigmentation, sun damage, rosacea, and broken capillaries. We use the Lumenis Stellar M22, one of the most advanced IPL platforms available. A series of 3–5 treatments produces clear, more even-toned skin with minimal downtime.", category: "Skin" },
  { question: "Do you offer laser hair removal?", answer: "Yes. Laser hair removal is one of our signature services, performed with the Lumenis Splendor X — safe for all skin types including darker complexions. Visit our laser hair removal page for full details on areas treated, sessions needed, and pricing.", category: "Laser Hair Removal" },
];

// ─── Blog Posts ───
export const blogPosts: BlogPost[] = [
  {
    slug: "preventative-botox",
    title: "Preventative Botox in Your 20s and 30s: Smart Strategy or Marketing Hype?",
    excerpt: "Preventative Botox in your 20s and 30s is increasingly popular, but is it smart or oversold? Here's the honest case for and against starting early.",
    category: "Injectables",
    date: "2026-05-27",
    readTime: "7 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1780000913/botox-12_xacfux.jpg",
    body: preventativeBotoxBody,
    seo: {
      title: "Preventative Botox: Is It Worth It?",
      description: "Preventative Botox in your 20s and 30s is increasingly popular, but is it smart or oversold? Here's the honest case for and against starting early.",
      canonical: `${BASE_URL}/blog/preventative-botox`,
      keywords: ["preventative botox", "baby botox", "botox in your 20s", "when to start botox", "preventative botox aventura"],
    },
  },
  {
    slug: "botox-vs-filler",
    title: "Botox vs. Filler: Which One Do You Actually Need?",
    excerpt: "Botox vs. filler — confused about the difference? Learn how each works, what they treat, and how to know which one is right for your goals.",
    category: "Injectables",
    date: "2026-05-29",
    readTime: "7 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1781297632/julia-koblitz-6u8SbtZ0q1c-unsplash_fzzoba.jpg",
    body: botoxVsFillerBody,
    seo: {
      title: "Botox vs. Filler: Which One Do You Need?",
      description: "Botox vs. filler — confused about the difference? Learn how each works, what they treat, and how to know which one is right for your goals.",
      canonical: `${BASE_URL}/blog/botox-vs-filler`,
      keywords: ["botox vs filler", "botox or filler", "difference between botox and filler", "filler vs botox aventura", "which injectable is right for me"],
    },
  },
  {
    slug: "under-eye-filler",
    title: "Under Eye Filler: Is It Right for You?",
    excerpt: "Under eye filler can reduce hollows and dark shadows, but it's one of the most technique-sensitive treatments. Here's what you need to know first.",
    category: "Injectables",
    date: "2026-05-31",
    readTime: "7 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1781297408/amanda-dalbjorn-fvInY-Gh7sc-unsplash_ocjopc.jpg",
    body: underEyeFillerBody,
    seo: {
      title: "Under Eye Filler: Is It Right for You?",
      description: "Under eye filler can reduce hollows and dark shadows, but it's one of the most technique-sensitive treatments. Here's what you need to know first.",
      canonical: `${BASE_URL}/blog/under-eye-filler`,
      keywords: ["under eye filler", "tear trough filler", "dark circles filler", "under eye filler aventura", "tear trough treatment"],
    },
  },
  {
    slug: "jawline-filler",
    title: "Jawline Filler: What to Expect Before and After",
    excerpt: "Jawline filler can sharpen and define your profile without surgery. Here's what it involves, what results look like, and how long it lasts.",
    category: "Injectables",
    date: "2026-06-02",
    readTime: "7 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1781297484/alexander-krivitskiy-ks7b752oXhw-unsplash_rgm8e0.jpg",
    body: jawlineFillerBody,
    seo: {
      title: "Jawline Filler: What to Expect",
      description: "Jawline filler can sharpen and define your profile without surgery. Here's what it involves, what results look like, and how long it lasts.",
      canonical: `${BASE_URL}/blog/jawline-filler`,
      keywords: ["jawline filler", "jawline filler aventura", "jaw filler before and after", "jaw contouring filler", "non surgical jawline"],
    },
  },
  {
    slug: "how-long-does-lip-filler-last",
    title: "How Long Does Lip Filler Last?",
    excerpt: "Lip filler doesn't last forever. Learn how long results typically hold, what affects longevity, and how to maintain your look over time.",
    category: "Injectables",
    date: "2026-06-04",
    readTime: "7 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1781297514/michal-binkiewicz-LrXd_-dgwbk-unsplash_f0qlb9.jpg",
    body: howLongLipFillerBody,
    seo: {
      title: "How Long Does Lip Filler Last?",
      description: "Lip filler doesn't last forever. Learn how long results typically hold, what affects longevity, and how to maintain your look over time.",
      canonical: `${BASE_URL}/blog/how-long-does-lip-filler-last`,
      keywords: ["how long does lip filler last", "lip filler longevity", "lip filler duration", "lip filler maintenance aventura", "how often to get lip filler"],
    },
  },
  {
    slug: "cheek-filler-before-and-after",
    title: "Cheek Filler Before and After: What Realistic Results Look Like",
    excerpt: "Curious about cheek filler results? Here's an honest look at before and after outcomes, what changes, and what realistic expectations look like.",
    category: "Injectables",
    date: "2026-06-06",
    readTime: "7 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1781297564/ehsan-ahmadi-SotFdA_TAIA-unsplash_xksa3m.jpg",
    body: cheekFillerBody,
    seo: {
      title: "Cheek Filler Before and After: Real Results",
      description: "Curious about cheek filler results? Here's an honest look at before and after outcomes, what changes, and what realistic expectations look like.",
      canonical: `${BASE_URL}/blog/cheek-filler-before-and-after`,
      keywords: ["cheek filler before and after", "cheek filler aventura", "cheek filler results", "midface filler", "cheekbone filler"],
    },
  },
  {
    slug: "laser-hair-removal-for-men",
    title: "Laser Hair Removal for Men: The Grooming Upgrade Worth Considering",
    excerpt: "More men are choosing laser hair removal than ever. Learn which areas work best, what to expect, and why it's worth considering for your routine.",
    category: "Laser Hair Removal",
    date: "2026-05-25",
    readTime: "7 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1780001146/mika-ruusunen-M6z4XBIcUSk-unsplash_n9y5zu.jpg",
    body: laserHairRemovalForMenBody,
    seo: {
      title: "Laser Hair Removal for Men",
      description: "More men are choosing laser hair removal than ever. Learn which areas work best, what to expect, and why it's worth considering for your routine.",
      canonical: `${BASE_URL}/blog/laser-hair-removal-for-men`,
      keywords: ["laser hair removal for men", "men's laser hair removal", "back laser hair removal men", "male laser hair removal aventura", "beard line laser hair removal"],
    },
  },
  {
    slug: "full-body-laser-hair-removal",
    title: "Full Body Laser Hair Removal: Is It Really Worth the Investment?",
    excerpt: "Thinking about full body laser hair removal? Here's what it actually includes, how long it takes, what it costs, and whether it's worth the investment.",
    category: "Laser Hair Removal",
    date: "2026-05-23",
    readTime: "7 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1780001652/dynamic-wang-cu4i3YN3Y-4-unsplash_1_rjsp5k.jpg",
    body: fullBodyLaserHairRemovalBody,
    seo: {
      title: "Full Body Laser Hair Removal",
      description: "Thinking about full body laser hair removal? Here's what it actually includes, how long it takes, what it costs, and whether it's worth the investment.",
      canonical: `${BASE_URL}/blog/full-body-laser-hair-removal`,
      keywords: ["full body laser hair removal", "full body laser hair removal cost", "laser hair removal package", "full body laser aventura", "is full body laser worth it"],
    },
  },
  {
    slug: "facial-laser-hair-removal-women",
    title: "Facial Laser Hair Removal for Women: A Permanent Solution to Unwanted Hair",
    excerpt: "Facial laser hair removal for women is one of the most confidence-restoring treatments available. Learn which areas it treats and what to realistically expect.",
    category: "Laser Hair Removal",
    date: "2026-05-21",
    readTime: "7 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1780001550/look-studio-HtXyytr9304-unsplash_bxogp0.jpg",
    body: facialLaserHairRemovalWomenBody,
    seo: {
      title: "Laser Hair Removal for Women's Faces",
      description: "Facial laser hair removal for women is one of the most confidence-restoring treatments available. Learn which areas it treats and what to realistically expect.",
      canonical: `${BASE_URL}/blog/facial-laser-hair-removal-women`,
      keywords: ["facial laser hair removal women", "female facial hair laser", "upper lip laser hair removal", "chin laser hair removal women", "facial laser hair removal aventura"],
    },
  },
  {
    slug: "botox-forehead-before-and-after",
    title: "Botox Forehead Before and After: What Realistic Results Actually Look Like",
    excerpt: "What do real Botox forehead results look like? Learn what changes, what stays the same, and how to set honest expectations before your appointment.",
    category: "Injectables",
    date: "2026-05-19",
    readTime: "7 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1780000950/botox-forehead_u2xrky.jpg",
    body: botoxForeheadBeforeAfterBody,
    seo: {
      title: "Botox Before and After: Forehead",
      description: "What do real Botox forehead results look like? Learn what changes, what stays the same, and how to set honest expectations before your appointment.",
      canonical: `${BASE_URL}/blog/botox-forehead-before-and-after`,
      keywords: ["botox forehead before and after", "forehead botox results", "botox before and after forehead", "forehead botox aventura", "natural forehead botox"],
    },
  },
  {
    slug: "laser-hair-removal-pcos",
    title: "Laser Hair Removal for PCOS: An Honest Guide to What Actually Works",
    excerpt: "Laser hair removal can help manage PCOS hair growth, but expectations matter. Learn what works, what doesn't, and how to plan realistic treatment.",
    category: "Laser Hair Removal",
    date: "2026-05-08",
    readTime: "7 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1778872166/alexander-krivitskiy-Cdw0oTj90_8-unsplash_zspb79.jpg",
    body: laserHairRemovalPCOSBody,
    faq: [
      {
        question: "Does laser hair removal work for PCOS?",
        answer: "Yes, laser hair removal significantly reduces hair density and coarseness in PCOS patients. However, because PCOS is hormonally driven, more sessions are needed and ongoing maintenance is typical. Most patients see meaningful improvement even if complete permanent removal is less likely than in non-PCOS patients.",
      },
      {
        question: "How many laser sessions does a PCOS patient need?",
        answer: "PCOS patients typically need 10 to 12 initial sessions rather than the standard 6 to 8, followed by maintenance sessions every 3 to 6 months depending on how well the underlying hormonal condition is managed.",
      },
      {
        question: "What areas does PCOS hair growth affect most?",
        answer: "The most commonly affected areas include the chin, upper lip, jawline, neck, chest, lower abdomen, and inner thighs — all androgen-sensitive zones that respond to elevated testosterone levels.",
      },
      {
        question: "Should I treat my PCOS before starting laser hair removal?",
        answer: "Ideally yes. Patients with well-managed PCOS see significantly better laser results. Working with a medical provider on hormonal management alongside laser treatment produces the best long-term outcomes.",
      },
    ],
    seo: {
      title: "Laser Hair Removal for PCOS",
      description: "Laser hair removal can help manage PCOS hair growth, but expectations matter. Learn what works, what doesn't, and how to plan realistic treatment.",
      canonical: `${BASE_URL}/blog/laser-hair-removal-pcos`,
      keywords: ["laser hair removal pcos", "pcos hair removal", "hirsutism laser treatment", "laser hair removal hormonal hair growth", "pcos facial hair laser aventura"],
    },
  },
  {
    slug: "botox-forehead-lines",
    title: "Botox for Forehead Lines: How to Get Natural Results That Last",
    excerpt: "Botox for forehead lines is one of the most popular treatments worldwide. Learn how it works, how many units you need, and what natural results look like.",
    category: "Injectables",
    date: "2026-05-11",
    readTime: "7 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1778872477/ehsan-ahmadi-7oM0L9yqcds-unsplash_vuebi1.jpg",
    body: botoxForeheadLinesBody,
    faq: [
      {
        question: "How many units of Botox do I need for forehead lines?",
        answer: "Forehead Botox typically requires 10 to 20 units depending on your muscle size, strength, and aesthetic goals. Men generally need more than women. An experienced injector will assess your facial movement before recommending a unit count.",
      },
      {
        question: "Will forehead Botox make me look frozen?",
        answer: "Not with proper dosing and placement. A skilled injector relaxes the frontalis muscle enough to soften lines while preserving natural movement. The goal is a refreshed appearance, not an expressionless one.",
      },
      {
        question: "Should I treat my forehead and glabella together?",
        answer: "Usually yes. Treating the forehead alone without the glabella can cause the brows to drop or feel heavy, as the frown muscles pull downward unopposed. Most experienced injectors treat both areas together as a coordinated upper face protocol.",
      },
      {
        question: "How long does forehead Botox last?",
        answer: "Forehead Botox typically lasts 3 to 4 months. Patients with stronger, more expressive foreheads may see movement return closer to 2.5 months, while those with smaller muscle groups may enjoy results up to 5 months.",
      },
    ],
    seo: {
      title: "Botox for Forehead Lines",
      description: "Botox for forehead lines is one of the most popular treatments worldwide. Learn how it works, how many units you need, and what natural results look like.",
      canonical: `${BASE_URL}/blog/botox-forehead-lines`,
      keywords: ["botox forehead lines", "botox for forehead", "forehead botox units", "botox forehead aventura", "how many units botox forehead"],
    },
  },
  {
    slug: "what-not-to-do-after-botox",
    title: "What Not to Do After Botox: 7 Mistakes That Ruin Your Results",
    excerpt: "Want the best Botox results? Avoid these common mistakes in the first 24 hours and beyond that can affect how your treatment settles.",
    category: "Injectables",
    date: "2026-05-13",
    readTime: "6 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1778872596/look-studio-KUjVATctN1I-unsplash_eomi50.jpg",
    body: whatNotToDoAfterBotoxBody,
    faq: [
      {
        question: "Can I lie down after Botox?",
        answer: "Avoid lying flat for at least four hours after your appointment. After that, normal activity resumes, though sleeping face-down is best avoided the first night.",
      },
      {
        question: "Can I exercise after Botox?",
        answer: "Skip intense exercise for the rest of the day after your appointment. Light walking is fine. You can resume normal workouts the following day.",
      },
      {
        question: "Can I drink alcohol after Botox?",
        answer: "Avoid alcohol for 24 hours before and after your appointment. Alcohol thins the blood and increases the likelihood of bruising at injection sites.",
      },
      {
        question: "When will I see my Botox results?",
        answer: "Most patients begin noticing changes between days 3 and 5. Full results are visible around days 10 to 14. Do not assess your outcome before the two-week mark.",
      },
      {
        question: "Can I touch my face after Botox?",
        answer: "Avoid pressing, rubbing, or massaging the treated area for the first 24 hours. Gentle skincare is fine after a few hours, applied with light pressure.",
      },
    ],
    seo: {
      title: "What Not to Do After Botox",
      description: "Want the best Botox results? Avoid these common mistakes in the first 24 hours and beyond that can affect how your treatment settles.",
      canonical: `${BASE_URL}/blog/what-not-to-do-after-botox`,
      keywords: ["what not to do after botox", "botox aftercare", "after botox instructions", "botox recovery tips", "botox dos and don'ts"],
    },
  },
  {
    slug: "laser-hair-removal-vs-waxing-guide",
    title: "Laser Hair Removal vs. Waxing: Which One Is Actually Worth It?",
    excerpt: "Laser hair removal vs. waxing: which is actually worth it? Compare cost, pain, results, and convenience to decide what's right for you.",
    category: "Laser Hair Removal",
    date: "2026-05-15",
    readTime: "7 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1778873043/womanizer-toys-1mqYa4ajqtU-unsplash_hradn6.jpg",
    body: laserVsWaxing2Body,
    faq: [
      {
        question: "Is laser hair removal better than waxing?",
        answer: "For most patients, yes. Laser permanently reduces hair growth after a complete course, while waxing only removes hair temporarily and must be repeated indefinitely. Laser is also less painful and more cost-effective over time.",
      },
      {
        question: "How much does laser hair removal cost compared to waxing?",
        answer: "A complete laser package for one area typically costs $800–$1,500 upfront. Waxing the same area costs $400–$640 per year indefinitely. Laser becomes the more economical choice within 2–3 years.",
      },
      {
        question: "Does laser hair removal hurt more than waxing?",
        answer: "Most patients find laser significantly less painful than waxing, particularly for the Brazilian area. Laser delivers brief pulses with integrated cooling, while waxing pulls hair from the root across the entire area at once.",
      },
      {
        question: "Who should choose waxing over laser?",
        answer: "Patients with very light, blonde, grey, or red hair may find laser less effective since it targets pigment. Those who are pregnant, want only temporary removal, or prefer not to commit to multiple sessions may also prefer waxing.",
      },
    ],
    seo: {
      title: "Laser Hair Removal vs. Waxing",
      description: "Laser hair removal vs. waxing: which is actually worth it? Compare cost, pain, results, and convenience to decide what's right for you.",
      canonical: `${BASE_URL}/blog/laser-hair-removal-vs-waxing-guide`,
      keywords: ["laser hair removal vs waxing", "laser vs waxing cost", "is laser better than waxing", "laser hair removal worth it", "waxing vs laser aventura"],
    },
  },
  {
    slug: "lip-filler-swelling",
    title: "Lip Filler Swelling: Your Day-by-Day Recovery Timeline",
    excerpt: "Lip filler swelling can be alarming if you don't know what's normal. Here's a day-by-day breakdown of what to expect and when results settle.",
    category: "Injectables",
    date: "2026-05-17",
    readTime: "6 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1778873290/trew-v40lRmz-fNQ-unsplash_hu4elw.jpg",
    body: lipFillerSwellingBody,
    faq: [
      {
        question: "How long does lip filler swelling last?",
        answer: "Swelling peaks around day one and subsides significantly by the end of the first week. Your true result is visible at the two-week mark when all residual swelling has resolved.",
      },
      {
        question: "Is it normal for lips to look uneven after filler?",
        answer: "Yes. Asymmetry in the first few days is very common and almost always resolves on its own as the filler integrates and swelling subsides. Assess your result at two weeks, not two days.",
      },
      {
        question: "How do I reduce lip filler swelling?",
        answer: "Apply cold compresses gently for the first 24 hours, sleep with your head elevated, avoid heat, alcohol, and intense exercise for 24–48 hours, and do not press or massage the lips during the first week.",
      },
      {
        question: "When should I be concerned about lip filler swelling?",
        answer: "Contact your provider if swelling is severe, asymmetric, and worsening after day three, if you have persistent or increasing pain, or if you notice white, blue, or mottled skin discoloration — these can indicate a vascular complication requiring immediate attention.",
      },
      {
        question: "When will I see my real lip filler results?",
        answer: "Your true result is visible at the two-week mark, once the filler has fully integrated and all swelling has resolved. Do not assess your outcome before then.",
      },
    ],
    seo: {
      title: "Lip Filler Swelling: Day-by-Day Timeline",
      description: "Lip filler swelling can be alarming if you don't know what's normal. Here's a day-by-day breakdown of what to expect and when results settle.",
      canonical: `${BASE_URL}/blog/lip-filler-swelling`,
      keywords: ["lip filler swelling", "lip filler recovery", "lip filler swelling timeline", "how long does lip filler swelling last", "lip filler aftercare"],
    },
  },
  {
    slug: "botox-how-long-to-work",
    title: "How Long Does Botox Take to Work? Your Day-by-Day Breakdown",
    excerpt: "Botox results don't appear overnight. Learn exactly when to expect changes, what influences the timeline, and how to get the best outcome.",
    category: "Injectables",
    date: "2026-05-01",
    readTime: "6 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1778263433/botox_pic_AdobeStock_225081708_ub9flf.jpg",
    body: botoxHowLongToWorkBody,
    faq: [
      {
        question: "How long does Botox take to work?",
        answer: "Most patients begin noticing early changes between days 3 and 5. Full results are typically visible by days 10 to 14 after treatment.",
      },
      {
        question: "Why is my Botox not working after 3 days?",
        answer: "This is completely normal. Botox takes time to bind to nerve terminals and inhibit muscle contractions. Visible results usually begin around day 3–5 and reach their peak at 10–14 days.",
      },
      {
        question: "What factors affect how fast Botox kicks in?",
        answer: "Metabolism, muscle mass, injection technique, and dosage all influence onset speed. People with faster metabolisms or stronger facial muscles may take slightly longer to see full results.",
      },
      {
        question: "How long do Botox results last?",
        answer: "Results typically last 3 to 4 months, though this varies by individual. Consistent treatment over time can extend the interval between appointments.",
      },
      {
        question: "When should I book Botox before an event?",
        answer: "Book at least 3 weeks before a significant event. This allows full results to appear and any minor bruising to resolve before your date.",
      },
    ],
    seo: {
      title: "How Long Does Botox Take to Work?",
      description: "Botox results don't appear overnight. Learn exactly when to expect changes, what influences the timeline, and how to get the best outcome.",
      canonical: `${BASE_URL}/blog/botox-how-long-to-work`,
      keywords: ["how long does botox take to work", "botox timeline", "when does botox kick in", "botox results days", "botox aventura"],
    },
  },
  {
    slug: "bikini-laser-hair-removal",
    title: "Bikini Laser Hair Removal: What to Know",
    excerpt: "Considering bikini laser hair removal? Learn what it covers, how it differs from a Brazilian, and what to expect from your sessions.",
    category: "Laser Hair Removal",
    date: "2026-05-02",
    readTime: "6 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1778275072/bikini_Adobe_315338719_pneqcq.jpg",
    body: bikiniLaserBody,
    faq: [
      {
        question: "What is the difference between bikini and Brazilian laser hair removal?",
        answer: "A bikini laser targets hair visible outside a swimsuit — the front bikini line and upper inner thighs. A Brazilian removes all hair in the intimate area, front to back. An extended bikini falls between the two.",
      },
      {
        question: "How many sessions does bikini laser hair removal take?",
        answer: "Most patients need six to eight sessions spaced four to six weeks apart to achieve permanent hair reduction in the bikini area.",
      },
      {
        question: "Does bikini laser hair removal hurt?",
        answer: "The bikini line is more sensitive than the legs or arms, but modern devices with integrated cooling keep the experience manageable. Most patients describe it as a brief warm snap with each pulse.",
      },
      {
        question: "How much does bikini laser hair removal cost?",
        answer: "A complete six-to-eight session bikini package at a quality clinic typically ranges from $400 to $700. Single sessions run between $75 and $200 depending on the clinic.",
      },
      {
        question: "Who is a good candidate for bikini laser hair removal?",
        answer: "Bikini laser works best for patients with darker hair and lighter to medium skin tones, though modern Nd:YAG lasers make it safe for darker skin tones too. It is not suitable during pregnancy.",
      },
    ],
    seo: {
      title: "Bikini Laser Hair Removal: What to Know",
      description: "Considering bikini laser hair removal? Learn what it covers, how it differs from a Brazilian, and what to expect from your sessions.",
      canonical: `${BASE_URL}/blog/bikini-laser-hair-removal`,
      keywords: ["bikini laser hair removal", "bikini laser aventura", "bikini vs brazilian laser", "bikini line laser hair removal", "laser hair removal bikini miami"],
    },
  },
  {
    slug: "is-botox-safe",
    title: "Is Botox Safe? Here's What the Science Actually Says",
    excerpt: "Is Botox really safe? Get a clear, science-based answer about how it works, what the research shows, and how to choose the right provider.",
    category: "Injectables",
    date: "2026-05-03",
    readTime: "7 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1778275217/AdobeStock_402181304_gzvurk.jpg",
    body: isBotoxSafeBody,
    faq: [
      {
        question: "Is Botox safe?",
        answer: "Yes, when administered by a qualified provider using authentic product. Botox has over four decades of clinical research behind it and one of the most extensive safety profiles of any aesthetic treatment.",
      },
      {
        question: "What are the risks of Botox?",
        answer: "Common side effects include minor bruising, brief redness, and occasional mild headache. Less common effects like temporary asymmetry or eyelid drooping are almost always linked to injector technique and resolve as the Botox wears off.",
      },
      {
        question: "Who should not get Botox?",
        answer: "Botox is not appropriate for pregnant or breastfeeding patients, those with neuromuscular disorders like myasthenia gravis, patients with active skin infections at the injection site, or those with known allergies to the formulation.",
      },
      {
        question: "How do I choose a safe Botox provider?",
        answer: "Look for board-certified physicians or highly trained nurse practitioners, ask about their experience and product sourcing, and ensure a thorough consultation is conducted before any injection. Avoid pop-up clinics and deeply discounted offers.",
      },
    ],
    seo: {
      title: "Is Botox Safe? What You Should Know",
      description: "Is Botox really safe? Get a clear, science-based answer about how it works, what the research shows, and how to choose the right provider.",
      canonical: `${BASE_URL}/blog/is-botox-safe`,
      keywords: ["is botox safe", "botox safety", "botox side effects", "botox risks", "is botox safe aventura"],
    },
  },
  {
    slug: "underarm-laser-hair-removal",
    title: "Underarm Laser Hair Removal: The Five-Minute Treatment That Changes Your Routine",
    excerpt: "Underarm laser hair removal is one of the easiest treatments to start with. Learn what to expect, how many sessions, and what it actually costs.",
    category: "Laser Hair Removal",
    date: "2026-05-04",
    readTime: "6 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1778275332/AdobeStock_504029612_oh8lve.jpg",
    body: underarmLaserBody,
    faq: [
      {
        question: "How many sessions does underarm laser hair removal take?",
        answer: "Most patients need six to eight sessions spaced four to six weeks apart. The underarms are one of the most responsive areas, and many patients see significant reduction by the third or fourth session.",
      },
      {
        question: "How much does underarm laser hair removal cost?",
        answer: "A complete six-to-eight session package typically costs between $300 and $600 at a quality clinic. Single sessions run between $75 and $150.",
      },
      {
        question: "Does underarm laser hair removal hurt?",
        answer: "The underarm area is sensitive, but sessions are only five to ten minutes long. Most patients describe the sensation as a brief warm snap with each pulse. Modern lasers with integrated cooling make the experience very manageable.",
      },
      {
        question: "Is underarm laser hair removal permanent?",
        answer: "Laser hair removal delivers permanent hair reduction, not guaranteed permanent removal. Most patients achieve 80–95% reduction after a full course and require only occasional maintenance sessions.",
      },
      {
        question: "Can I use deodorant after underarm laser hair removal?",
        answer: "Avoid deodorant or antiperspirant for the first 24 hours after each session to prevent irritation. After that, normal use can resume.",
      },
    ],
    seo: {
      title: "Underarm Laser Hair Removal Guide",
      description: "Underarm laser hair removal is one of the easiest treatments to start with. Learn what to expect, how many sessions, and what it actually costs.",
      canonical: `${BASE_URL}/blog/underarm-laser-hair-removal`,
      keywords: ["underarm laser hair removal", "armpit laser hair removal", "underarm laser aventura", "laser hair removal underarms cost", "underarm laser hair removal sessions"],
    },
  },
  {
    slug: "botox-lip-flip",
    title: "The Botox Lip Flip: A Subtle Way to Enhance Your Lips Without Filler",
    excerpt: "Curious about the Botox lip flip? Learn what it does, how it differs from filler, how long it lasts, and whether it's right for you.",
    category: "Injectables",
    date: "2026-05-05",
    readTime: "7 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1778275427/AdobeStock_362873263_b4wxtu.jpg",
    body: botoxLipFlipBody,
    faq: [
      {
        question: "What is a Botox lip flip?",
        answer: "A Botox lip flip uses 4–6 units of Botox injected into the upper lip muscle to relax it slightly, causing the upper lip to roll outward. The result is a more visible, subtly fuller-looking upper lip without adding volume.",
      },
      {
        question: "How long does a lip flip last?",
        answer: "A lip flip typically lasts two to three months. The lip area is highly mobile and metabolizes Botox more quickly than less active facial muscles.",
      },
      {
        question: "How much does a Botox lip flip cost?",
        answer: "A lip flip typically costs between $80 and $150, depending on the clinic's unit price. It is significantly less expensive than lip filler.",
      },
      {
        question: "What is the difference between a lip flip and lip filler?",
        answer: "A lip flip relaxes the upper lip muscle to make the lip appear more visible — it does not add volume. Lip filler physically adds volume and shape using hyaluronic acid. Filler lasts 6–12 months; a lip flip lasts 2–3 months.",
      },
      {
        question: "Does a lip flip affect speech or eating?",
        answer: "With proper dosing and placement, no. Overdosing or improper placement can cause temporary mild difficulty with certain sounds or drinking from a straw, which is why choosing an experienced injector matters.",
      },
    ],
    seo: {
      title: "Botox Lip Flip: What to Expect",
      description: "Curious about the Botox lip flip? Learn what it does, how it differs from filler, how long it lasts, and whether it's right for you.",
      canonical: `${BASE_URL}/blog/botox-lip-flip`,
      keywords: ["botox lip flip", "lip flip vs lip filler", "botox lip flip aventura", "lip flip cost", "what is a lip flip"],
    },
  },
  {
    slug: "peptide-therapy-fda-2026",
    title: "Peptides Are Coming Back: What the 2026 FDA Reclassification Means for Aesthetic Clients",
    excerpt: "The FDA is expected to restore access to 14 previously restricted peptides in 2026. Here's what it means for aesthetic treatments and what Kami Aesthetics in Aventura FL is preparing to offer.",
    category: "Wellness",
    date: "2026-04-12",
    readTime: "4 min read",
    image: "/images/service-prp-therapy.png",
    body: peptideTherapyBody,
    faq: [
      {
        question: "What is the 2026 FDA peptide reclassification?",
        answer: "On February 27, 2026, HHS Secretary RFK Jr. announced that approximately 14 of the 19 peptides previously placed on the FDA Category 2 restricted list are expected to move back to Category 1, restoring legal access through licensed compounding pharmacies with a physician's prescription.",
      },
      {
        question: "Is peptide reclassification the same as FDA approval?",
        answer: "No. Reclassification to Category 1 means licensed compounding pharmacies can legally prepare these peptides under a physician's prescription. It does not mean they are FDA-approved drugs. They remain off-label therapeutics requiring physician supervision.",
      },
      {
        question: "Which peptides are expected to return to legal compounding in 2026?",
        answer: "Peptides expected to return include BPC-157, Thymosin Alpha-1, TB-500, CJC-1295, Ipamorelin, AOD-9604, Selank, and Semax among others.",
      },
      {
        question: "Will Kami Aesthetics offer peptide therapy?",
        answer: "Yes. Kami Aesthetics is actively preparing to incorporate peptide-based wellness treatments as reclassification moves forward. All treatments will be properly supervised and sourced from licensed compounding pharmacies.",
      },
      {
        question: "Where can I get peptide therapy in Aventura FL?",
        answer: "Kami Aesthetics, located at 2999 NE 191st St, Suite 906, Aventura, FL 33180, is preparing to offer peptide therapy as the FDA reclassification is finalized. Book a consultation to learn more.",
      },
    ],
    seo: {
      title: "Peptides Are Coming Back: What the 2026 FDA Reclassification Means for Aesthetic Clients | Kami Aesthetics",
      description: "The FDA is expected to restore access to 14 previously restricted peptides in 2026. Here's what it means for aesthetic treatments and what Kami Aesthetics in Aventura FL is preparing to offer.",
      canonical: `${BASE_URL}/blog/peptide-therapy-fda-2026`,
      keywords: ["peptide therapy aventura", "bpc-157 miami", "fda peptide reclassification 2026", "peptide therapy near me", "compounding pharmacy peptides florida"],
    },
  },
  {
    slug: "does-laser-hair-removal-hurt",
    title: "Does Laser Hair Removal Hurt? Here's What Nobody Tells You",
    excerpt: "Worried laser hair removal will hurt? Here's what it really feels like, what affects pain levels, and how to make every session more comfortable.",
    category: "Laser Hair Removal",
    date: "2026-04-27",
    readTime: "6 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1777310666/farhad-ibrahimzade-szpFxaqS658-unsplash_zwf1md.jpg",
    body: doesLaserHurtBody,
    seo: {
      title: "Does Laser Hair Removal Hurt?",
      description: "Worried laser hair removal will hurt? Here's what it really feels like, what affects pain levels, and how to make every session more comfortable.",
      canonical: `${BASE_URL}/blog/does-laser-hair-removal-hurt`,
      keywords: ["does laser hair removal hurt", "laser hair removal pain", "laser hair removal uncomfortable", "laser hair removal vs waxing pain", "laser hair removal aventura"],
    },
  },
  {
    slug: "is-laser-hair-removal-permanent",
    title: "Is Laser Hair Removal Permanent? Let's Set the Record Straight",
    excerpt: "Is laser hair removal really permanent, or is the marketing oversold? Get the honest answer about long-term results and what to actually expect.",
    category: "Laser Hair Removal",
    date: "2026-04-25",
    readTime: "7 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1777310763/dynamic-wang-cu4i3YN3Y-4-unsplash_rb4dhb.jpg",
    body: isLaserPermanentBody,
    seo: {
      title: "Is Laser Hair Removal Permanent?",
      description: "Is laser hair removal really permanent, or is the marketing oversold? Get the honest answer about long-term results and what to actually expect.",
      canonical: `${BASE_URL}/blog/is-laser-hair-removal-permanent`,
      keywords: ["is laser hair removal permanent", "laser hair removal permanent reduction", "laser hair removal long term results", "does laser hair removal last", "laser hair removal aventura"],
    },
  },
  {
    slug: "lip-filler-cost",
    title: "Lip Filler Cost: What You're Actually Paying For",
    excerpt: "Lip filler prices vary more than people realize. Learn what affects the cost, what's included, and how to get natural results without overpaying.",
    category: "Injectables",
    date: "2026-04-24",
    readTime: "6 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1777311047/IMG_7820_dolalp.jpg",
    body: lipFillerCostBody,
    seo: {
      title: "Lip Filler Cost: What to Expect",
      description: "Lip filler prices vary more than people realize. Learn what affects the cost, what's included, and how to get natural results without overpaying.",
      canonical: `${BASE_URL}/blog/lip-filler-cost`,
      keywords: ["lip filler cost", "how much does lip filler cost", "lip filler price aventura", "lip filler miami", "lip filler worth it"],
    },
  },
  {
    slug: "what-is-botox",
    title: "What Is Botox, Really? The Beginner's Guide Worth Reading",
    excerpt: "New to Botox? Learn exactly what it is, how it works, what it treats, and what to expect before booking your first appointment.",
    category: "Injectables",
    date: "2026-04-23",
    readTime: "7 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1777311073/IMG_5848_xebot5.jpg",
    body: whatIsBotoxBody,
    seo: {
      title: "What Is Botox? A Beginner's Guide",
      description: "New to Botox? Learn exactly what it is, how it works, what it treats, and what to expect before booking your first appointment.",
      canonical: `${BASE_URL}/blog/what-is-botox`,
      keywords: ["what is botox", "how does botox work", "botox for beginners", "first time botox", "botox aventura"],
    },
  },
  {
    slug: "brazilian-laser-hair-removal",
    title: "Brazilian Laser Hair Removal: Everything You Were Too Afraid to Ask",
    excerpt: "Considering a Brazilian laser hair removal? Get an honest look at what it involves, how many sessions you need, and what to expect from start to finish.",
    category: "Laser Hair Removal",
    date: "2026-04-20",
    readTime: "7 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1777311540/farhad-ibrahimzade-_A0jYQvTm9M-unsplash_azlayf.jpg",
    body: brazilianLaserGuideBody,
    seo: {
      title: "Brazilian Laser Hair Removal Guide",
      description: "Considering a Brazilian laser hair removal? Get an honest look at what it involves, how many sessions you need, and what to expect from start to finish.",
      canonical: `${BASE_URL}/blog/brazilian-laser-hair-removal`,
      keywords: ["brazilian laser hair removal", "brazilian laser aventura", "full brazilian laser", "bikini laser hair removal miami", "brazilian laser hair removal guide"],
    },
  },
  {
    slug: "laser-hair-removal-cost",
    title: "The Real Cost of Laser Hair Removal (And Why It's Less Than You Think)",
    excerpt: "Wondering what laser hair removal costs and whether it's worth it? Get a clear breakdown of pricing, sessions, and long-term value before you book.",
    category: "Laser Hair Removal",
    date: "2026-04-10",
    readTime: "6 min read",
    image: "/images/service-laser-hair-removal.png",
    body: laserHairRemovalCostBody,
    seo: {
      title: "Laser Hair Removal Cost: Is It Worth It?",
      description: "Wondering what laser hair removal costs and whether it's worth it? Get a clear breakdown of pricing, sessions, and long-term value before you book.",
      canonical: `${BASE_URL}/blog/laser-hair-removal-cost`,
      keywords: ["laser hair removal cost", "how much does laser hair removal cost", "laser hair removal price aventura", "laser hair removal worth it", "laser hair removal vs waxing cost"],
    },
  },
  {
    slug: "botox-cost",
    title: "So, How Much Does Botox Actually Cost?",
    excerpt: "Botox pricing varies more than most people expect. Learn what drives the cost, how many units you need, and what a fair price actually looks like.",
    category: "Injectables",
    date: "2026-04-15",
    readTime: "6 min read",
    image: "/images/service-botox.png",
    body: botoxCostBody,
    seo: {
      title: "How Much Does Botox Cost?",
      description: "Botox pricing varies more than most people expect. Learn what drives the cost, how many units you need, and what a fair price actually looks like.",
      canonical: `${BASE_URL}/blog/botox-cost`,
      keywords: ["how much does botox cost", "botox price per unit", "botox cost aventura", "botox units by area", "botox worth it"],
    },
  },
  {
    slug: "how-long-does-botox-last",
    title: "How Long Does Botox Really Last? The Honest Answer",
    excerpt: "Botox results don't last forever, but how long exactly? Learn what affects your timeline, which areas fade fastest, and when to rebook.",
    category: "Injectables",
    date: "2026-04-20",
    readTime: "6 min read",
    image: "/images/service-botox.png",
    body: botoxHowLongBody,
    seo: {
      title: "How Long Does Botox Last?",
      description: "Botox results don't last forever, but how long exactly? Learn what affects your timeline, which areas fade fastest, and when to rebook.",
      canonical: `${BASE_URL}/blog/how-long-does-botox-last`,
      keywords: ["how long does botox last", "botox duration", "botox wear off", "botox timeline", "how often do you need botox"],
    },
  },
  {
    slug: "laser-hair-removal-vs-waxing",
    title: "Laser Hair Removal vs. Waxing: Why Aventura Clients Are Making the Switch",
    excerpt: "Tired of the endless waxing cycle? Discover why laser hair removal with the Splendor X delivers permanent results that save you time, money, and discomfort.",
    category: "Laser Hair Removal",
    date: "2026-03-15",
    readTime: "5 min read",
    image: "/images/service-laser-hair-removal.png",
    body: laserVsWaxingBody,
    seo: {
      title: "Laser Hair Removal vs Waxing in Aventura",
      description: "Compare laser hair removal and waxing. Learn why Aventura clients choose the Splendor X for permanent, painless hair removal.",
      canonical: `${BASE_URL}/blog/laser-hair-removal-vs-waxing`,
      keywords: ["laser hair removal vs waxing", "laser hair removal aventura", "permanent hair removal miami", "splendor x aventura"],
    },
  },
  {
    slug: "splendor-x-all-skin-types",
    title: "Why the Splendor X Is the Safest Laser for All Skin Types",
    excerpt: "Not all lasers are created equal. Learn how the Lumenis Splendor X's BLEND X™ technology makes it the gold standard for safe, effective treatment on every skin tone.",
    category: "Technology",
    date: "2026-03-01",
    readTime: "4 min read",
    image: "/images/splendor-x-laser.png",
    body: splendorXAllSkinTypesBody,
    seo: {
      title: "Splendor X: Safe Laser for All Skin Types",
      description: "Learn why the Lumenis Splendor X is the safest laser for all skin types, including dark skin tones. BLEND X™ technology explained.",
      canonical: `${BASE_URL}/blog/splendor-x-all-skin-types`,
      keywords: ["splendor x all skin types", "laser hair removal dark skin", "fitzpatrick skin type laser", "blend x technology"],
    },
  },
  {
    slug: "ipl-photofacial-sun-damage",
    title: "How IPL Photofacial Reverses Sun Damage: What to Expect",
    excerpt: "Living in South Florida means sun exposure. Discover how the Stellar M22 IPL can reverse years of sun damage and restore your skin's natural radiance.",
    category: "IPL / Skin",
    date: "2026-02-15",
    readTime: "6 min read",
    image: "/images/service-ipl-photofacial.png",
    body: iplSunDamageBody,
    seo: {
      title: "IPL Photofacial for Sun Damage in Aventura",
      description: "Learn how IPL photofacial with the Stellar M22 reverses sun damage, age spots, and rosacea. Aventura's premier skin rejuvenation clinic.",
      canonical: `${BASE_URL}/blog/ipl-photofacial-sun-damage`,
      keywords: ["ipl photofacial sun damage", "stellar m22 aventura", "sun spots treatment miami", "rosacea treatment aventura"],
    },
  },
  {
    slug: "ear-hair-removal",
    title: "Ear Hair Removal: Causes and How Laser Helps",
    excerpt: "Ear hair is common and driven by hormones, not hygiene. Learn why it grows and how laser hair removal offers longer-lasting results.",
    category: "Laser Hair Removal",
    date: "2026-07-22",
    readTime: "6 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1784739883/julia-d-3O0TczFgBe4-unsplash_dovqcm.jpg",
    body: earHairRemovalBody,
    seo: {
      title: "Ear Hair Removal: Causes and How Laser Helps",
      description: "Ear hair is common and driven by hormones, not hygiene. Learn why it grows and how laser hair removal offers longer-lasting results.",
      canonical: `${BASE_URL}/blog/ear-hair-removal`,
      keywords: ["ear hair removal", "laser ear hair removal", "why does ear hair grow", "ear hair removal aventura"],
    },
  },
  {
    slug: "laser-vs-waxing-ear-hair",
    title: "Laser vs. Waxing for Ear Hair: What Works Best",
    excerpt: "Trimming and waxing offer quick fixes for ear hair. See how they compare to laser hair removal for lasting, low-maintenance results.",
    category: "Laser Hair Removal",
    date: "2026-07-24",
    readTime: "6 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1784739959/maryam-shittu-dFAdCxeJmwo-unsplash_pdw8pj.jpg",
    body: laserVsWaxingEarHairBody,
    seo: {
      title: "Laser vs. Waxing for Ear Hair",
      description: "Trimming and waxing offer quick fixes for ear hair. See how they compare to laser hair removal for lasting, low-maintenance results.",
      canonical: `${BASE_URL}/blog/laser-vs-waxing-ear-hair`,
      keywords: ["laser vs waxing ear hair", "ear hair removal options", "trimming vs laser ear hair", "ear hair removal aventura"],
    },
  },
  {
    slug: "eyebrow-laser-hair-removal-shaping-vs-full-removal",
    title: "Eyebrow Laser Hair Removal: Shaping vs. Full Removal",
    excerpt: "Laser can shape stray brow hairs or reduce them fully. Learn the difference, the safety factors, and what's realistic for your brows.",
    category: "Laser Hair Removal",
    date: "2026-07-26",
    readTime: "6 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1784739988/takwa-abdo-2IK78QZhkfo-unsplash_xnfeox.jpg",
    body: eyebrowLaserHairRemovalBody,
    seo: {
      title: "Eyebrow Laser Hair Removal: Shaping vs. Removal",
      description: "Laser can shape stray brow hairs or reduce them fully. Learn the difference, the safety factors, and what's realistic for your brows.",
      canonical: `${BASE_URL}/blog/eyebrow-laser-hair-removal-shaping-vs-full-removal`,
      keywords: ["eyebrow laser hair removal", "brow hair removal", "eyebrow shaping laser", "eyebrow hair removal aventura"],
    },
  },
  {
    slug: "laser-unibrow-stray-brow-hairs",
    title: "Laser for Unibrow and Stray Brow Hairs",
    excerpt: "Tired of tweezing your unibrow or stray brow hairs daily? See how laser hair removal offers a longer-lasting alternative.",
    category: "Laser Hair Removal",
    date: "2026-07-28",
    readTime: "6 min read",
    image: "https://res.cloudinary.com/dnuxtgg11/image/upload/q_auto/f_auto/v1784740026/laura-cukaj-0KBldNt0zEA-unsplash_l4v1ll.jpg",
    body: laserUnibrowBody,
    seo: {
      title: "Laser for Unibrow and Stray Brow Hairs",
      description: "Tired of tweezing your unibrow or stray brow hairs daily? See how laser hair removal offers a longer-lasting alternative.",
      canonical: `${BASE_URL}/blog/laser-unibrow-stray-brow-hairs`,
      keywords: ["laser unibrow removal", "stray brow hair removal", "unibrow laser treatment", "eyebrow hair removal aventura"],
    },
  },
  {
    slug: "biorevitalization",
    title: "What Is Biorevitalization? How It Differs From Fillers",
    excerpt: "Biorevitalization improves skin quality rather than shape. Learn how it differs from traditional dermal fillers, what to expect, and who it may suit.",
    category: "Injectables",
    date: "2026-09-02",
    readTime: "8 min read",
    image: "/images/services/biorevitalization/biorevitalization-hero.webp",
    body: biorevitalizationBody,
    faq: [
      {
        question: "What is biorevitalization?",
        answer: "Biorevitalization is an injectable skin treatment that places small amounts of hyaluronic acid into the skin to improve hydration, texture, and radiance. Unlike traditional fillers, it is not designed to add volume or change facial contours. It is often grouped with treatments called skin boosters.",
      },
      {
        question: "Does biorevitalization really work?",
        answer: "Studies of HA-based skin boosters show improvements in skin quality such as hydration and smoothness, although products, protocols, and study quality vary. Results are typically subtle and build over a series of sessions. It works best for people whose main concerns are dryness, dullness, and fine lines.",
      },
      {
        question: "What are the potential side effects of biorevitalization treatment?",
        answer: "Common effects are temporary redness, small bumps at injection points, swelling, and occasional bruising, usually resolving within a few days. Less common risks include infection, allergic reactions, and lumps. Choosing a qualified provider and discussing your medical history beforehand reduces risk.",
      },
      {
        question: "Is a skin booster considered a filler?",
        answer: "Skin boosters are usually made from hyaluronic acid, like some fillers, but they are used differently. Fillers add volume and shape, while skin boosters aim to improve skin quality such as hydration and texture. Some products blur the line, so it is useful to ask what a specific product is designed to do.",
      },
      {
        question: "How much do skin boosters usually cost?",
        answer: "Cost varies by product, area treated, and number of sessions. Treatment is typically priced per session or as a package, since results build over a series. A consultation will give you an accurate quote based on your goals and the plan recommended.",
      },
      {
        question: "Are skin boosters better than Botox?",
        answer: "They do different jobs, so neither is better overall. Botox relaxes specific muscles to soften expression lines, while skin boosters hydrate and improve skin quality. Many people use both, and a provider can help you decide which concern to address first.",
      },
    ],
    seo: {
      title: "Biorevitalization vs. Fillers: What's the Difference?",
      description: "Explore what biorevitalization involves, how it differs from traditional dermal fillers, and what to ask about treatment options, recovery, and results.",
      canonical: `${BASE_URL}/blog/biorevitalization`,
      keywords: ["biorevitalization", "skin booster treatment", "biorevitalization vs fillers", "hyaluronic acid skin booster", "biorevitalization aventura"],
    },
  },
  {
    slug: "radiesse-vs-hyaluronic-acid-fillers",
    title: "Radiesse vs. Hyaluronic Acid Fillers: Key Differences",
    excerpt: "Radiesse and HA fillers do different jobs. Compare longevity, reversibility, and ideal treatment areas to see which fits your goals.",
    category: "Injectables",
    date: "2026-09-07",
    readTime: "8 min read",
    image: "/images/services/radiesse/radiesse-hero.webp",
    body: radiesseVsHaFillersBody,
    faq: [
      {
        question: "How is Radiesse different from other fillers?",
        answer: "Radiesse is made of calcium hydroxylapatite microspheres in a gel, and it both adds immediate volume and stimulates collagen production. Hyaluronic acid fillers are gels that mainly add volume and hydration. Radiesse is often called a biostimulator, and HA fillers are usually described as volumizers.",
      },
      {
        question: "Is Radiesse better than normal fillers?",
        answer: "Neither is better in every situation. Radiesse often suits structure, such as the cheeks and jawline, and lasts longer for many people. HA fillers suit lips, under-eyes, and fine lines, and they can be dissolved if needed. The right choice depends on the area treated and your goals.",
      },
      {
        question: "What are the disadvantages of Radiesse?",
        answer: "The main disadvantage is that Radiesse cannot be dissolved like hyaluronic acid fillers, so an unwanted lump or an unsatisfactory result is harder to correct. It is also not suited to lips or under-eyes. Because of this, many injectors stress careful technique and conservative amounts.",
      },
      {
        question: "How long does Radiesse last?",
        answer: "Results generally last about a year, although this varies by person, treatment area, and how much product is used. Some people see benefits for longer. Cleveland Clinic gives about a year as a general range for calcium hydroxylapatite fillers.",
      },
      {
        question: "Can Radiesse be dissolved?",
        answer: "No. Unlike hyaluronic acid fillers, which can be broken down with hyaluronidase, Radiesse has no dissolving agent. The body gradually breaks down the material over time. This is why choosing an experienced injector matters.",
      },
      {
        question: "How much does Radiesse usually cost?",
        answer: "Cost is typically quoted per syringe and varies with the provider, location, and number of syringes needed. Radiesse can cost more per syringe than HA fillers but may last longer. A consultation is the best way to get an accurate quote for your goals.",
      },
    ],
    seo: {
      title: "Radiesse vs. Hyaluronic Acid Fillers",
      description: "How does Radiesse compare with hyaluronic acid fillers? Explore differences in treatment goals, longevity, reversibility, and questions for your consultation.",
      canonical: `${BASE_URL}/blog/radiesse-vs-hyaluronic-acid-fillers`,
      keywords: ["radiesse vs hyaluronic acid fillers", "radiesse vs juvederm", "radiesse vs restylane", "calcium hydroxylapatite filler", "radiesse aventura"],
    },
  },
  {
    slug: "prp-therapy-guide",
    title: "What Is PRP Therapy? Treatment, Recovery & Results",
    excerpt: "PRP uses your own blood to support skin and hair renewal. Learn how it works, what recovery looks like, and who tends to be a good candidate.",
    category: "Wellness",
    date: "2026-09-11",
    readTime: "8 min read",
    image: "/images/service-prp-therapy.png",
    body: prpTherapyGuideBody,
    faq: [
      {
        question: "What does PRP do to the face?",
        answer: "PRP delivers concentrated growth factors from your own blood to the skin to support repair and renewal. Over time it may improve texture, tone, and fine lines, and support a healthier glow. Results are gradual and subtle rather than dramatic, and vary by person.",
      },
      {
        question: "Is a PRP facial worth the money?",
        answer: "It can be for people who want gradual improvement in skin quality and accept subtle results. Value depends on your goals, the number of sessions you need, and the provider. Because evidence and results vary, it is best to discuss realistic expectations and total cost first.",
      },
      {
        question: "How long does it take to recover from a PRP injection?",
        answer: "Recovery is usually quick. Swelling and soreness commonly last one to two days, and redness after PRP microneedling often settles within a few days. Most people resume normal activities quickly, and your provider will give specific aftercare instructions.",
      },
      {
        question: "What is the downside of PRP?",
        answer: "The main downsides are cost, the need for multiple sessions, and results that vary and build slowly. Temporary swelling, bruising, and soreness are common, while infection and other complications are rare. Research is still evolving because preparation methods are not standardized.",
      },
      {
        question: "What should you avoid after a PRP injection?",
        answer: "Avoid strenuous exercise, heat, direct sun, and makeup for the first day or so, or as your provider advises. Ask before taking anti-inflammatory medications, as they may interfere with the healing response. Follow the specific instructions you are given.",
      },
      {
        question: "How long do PRP injections last?",
        answer: "Effects may last from about six months to a year or longer, depending on the area treated and the person. Results often build over a series of sessions, and maintenance treatments help sustain them.",
      },
      {
        question: "Does microneedling with PRP actually work?",
        answer: "Many people report improved texture, tone, and scarring, and microneedling alone is known to stimulate collagen. Evidence for the added benefit of PRP varies between studies. It is generally considered a low-risk option, and results depend on your skin and the number of sessions.",
      },
    ],
    seo: {
      title: "PRP Therapy: Treatment, Recovery & Results",
      description: "Learn how platelet-rich plasma therapy works, what a PRP appointment involves, and what to ask about potential benefits, risks, recovery, and results.",
      canonical: `${BASE_URL}/blog/prp-therapy-guide`,
      keywords: ["prp therapy", "prp facial", "platelet rich plasma", "prp vs microneedling", "prp therapy aventura"],
    },
  },
  {
    slug: "resurfx-laser-treatment",
    title: "ResurFX Laser: What to Expect, Recovery & Results",
    excerpt: "ResurFX offers gradual texture improvement with modest downtime. See how the treatment works, what recovery looks like, and who it may suit.",
    category: "IPL / Skin",
    date: "2026-09-15",
    readTime: "8 min read",
    image: "/images/service-resurfx.png",
    body: resurfxLaserTreatmentBody,
    faq: [
      {
        question: "What is ResurFX laser good for?",
        answer: "ResurFX is a non-ablative fractional laser used to improve acne scars, uneven skin texture, fine lines, enlarged pores, and sun damage. It stimulates collagen with minimal downtime. It does not tighten loose skin or replace surgical procedures.",
      },
      {
        question: "How long does it take to recover from a ResurFX laser treatment?",
        answer: "Most people experience redness and mild swelling for one to two days, and skin that feels rough or dry for several days. Many return to work within a day or two. Daily sunscreen and gentle skincare are important throughout the healing period.",
      },
      {
        question: "Is ResurFX worth it?",
        answer: "For people who want gradual improvement in texture and mild to moderate acne scars without long downtime, it can be worth it. It usually requires several sessions, and results are improvement rather than perfection. Realistic expectations and sun protection are key.",
      },
      {
        question: "Is ResurFX the same as Fraxel?",
        answer: "They are similar but not identical. Both are non-ablative fractional lasers that create microscopic treatment zones to stimulate collagen. They are different devices with different wavelengths, and results depend more on your skin, the settings, and the provider than on the brand name alone.",
      },
      {
        question: "How long do ResurFX results last?",
        answer: "Collagen improvements can last for a long time, but skin continues to age and sun exposure can undo progress. Many people maintain results with occasional touch-up sessions, sun protection, and good skincare. Longevity varies by person and concern.",
      },
      {
        question: "Can you get rid of acne scars completely with laser?",
        answer: "Lasers can improve the appearance of acne scars, but complete removal is not realistic. Results depend on scar type and depth, with deeper scars often needing combined treatments. A consultation can clarify what improvement is achievable for your skin.",
      },
      {
        question: "How much does ResurFX cost?",
        answer: "Cost is usually quoted per session and varies with the treatment area, the number of sessions, and package options. Since results build over a series, ask for the total expected cost. A consultation will give an accurate quote for your goals.",
      },
    ],
    seo: {
      title: "ResurFX Laser: What to Expect & Results",
      description: "Considering ResurFX laser treatment? Learn about the procedure, recovery, potential risks, and what to ask about sessions for acne scars and uneven skin texture.",
      canonical: `${BASE_URL}/blog/resurfx-laser-treatment`,
      keywords: ["resurfx laser", "resurfx recovery", "resurfx vs fraxel", "fractional laser resurfacing", "resurfx aventura"],
    },
  },
  {
    slug: "iv-therapy-guide",
    title: "What Is IV Therapy? Uses, Risks & What to Expect",
    excerpt: "IV therapy has moved from hospitals into wellness studios. Learn what an infusion actually involves, where the evidence is solid, and what to ask first.",
    category: "Wellness",
    date: "2026-09-19",
    readTime: "7 min read",
    image: "/images/services/iv-therapy/iv-therapy-hero.webp",
    body: ivTherapyGuideBody,
    faq: [
      {
        question: "What is IV therapy used for?",
        answer: "It delivers fluids, electrolytes, vitamins, or medication directly into the bloodstream. In medical settings it treats dehydration and nutrient deficiencies. In wellness settings it is most often used for rehydration, recovery after illness or travel, and general nutrient support.",
      },
      {
        question: "Who would need IV therapy?",
        answer: "People who cannot drink enough fluids, absorb nutrients well, or recover quickly may benefit most, for example after a stomach illness, heavy heat exposure, or with a diagnosed deficiency. Most healthy adults do not need infusions, and a screening conversation with a licensed provider is the best way to tell.",
      },
      {
        question: "Is IV therapy really worth it?",
        answer: "It depends on the reason. For genuine dehydration or a documented deficiency, it can be worthwhile because it works quickly. For general wellness in a healthy person, the evidence is limited, so it is best viewed as an occasional convenience rather than a necessity.",
      },
      {
        question: "What are the downsides or risks of IV therapy?",
        answer: "Common downsides include bruising, vein irritation, and discomfort at the insertion site. Less common risks include infection, fluid overload, nutrient excess, and medication interactions. People with heart or kidney conditions, and those who are pregnant, should speak with their doctor first. Cost is another factor, as most wellness infusions are paid out of pocket.",
      },
      {
        question: "How long does it take to see results after an IV drip?",
        answer: "Hydration benefits can be noticeable within hours, and some people feel more refreshed the same day. Effects on energy or mood vary and can be subtle. Feeling no dramatic change does not mean the infusion failed, only that your body may not have been low on what was delivered.",
      },
      {
        question: "How often should you get IV therapy?",
        answer: "There is no universal schedule. Many people use it occasionally, such as after illness, travel, or intense training, rather than on a fixed weekly plan. A licensed provider can recommend a frequency based on your health history, the formula used, and your goals.",
      },
    ],
    seo: {
      title: "IV Therapy: Uses, Risks & What to Expect",
      description: "Considering IV therapy? Learn what an appointment involves, why people seek treatment, potential risks, and what to ask before your first infusion.",
      canonical: `${BASE_URL}/blog/iv-therapy-guide`,
      keywords: ["iv therapy", "iv hydration therapy", "iv vitamin drip", "myers cocktail", "iv therapy aventura"],
    },
  },
  {
    slug: "medical-weight-loss-guide",
    title: "Medical Weight Loss: What to Expect From a Program",
    excerpt: "Weight is shaped by more than willpower. Learn what a medically supervised weight loss program involves, who it may suit, and what to ask before you enroll.",
    category: "Wellness",
    date: "2026-09-23",
    readTime: "7 min read",
    image: "/images/service-prp-therapy.png",
    body: medicalWeightLossGuideBody,
    faq: [
      {
        question: "How does a medical weight loss program work?",
        answer: "A program begins with a medical assessment of your health history, medications, and goals, often with lab work. Your provider then builds a plan that may combine nutrition, activity, behavior support, and prescription medication when appropriate. Regular follow-up visits monitor progress, adjust treatment, and manage side effects.",
      },
      {
        question: "What qualifies for medical weight loss?",
        answer: "Providers may consider medication for adults with a BMI of 30 or higher, or a BMI of 27 or higher with a weight-related condition such as high blood pressure or type 2 diabetes. Eligibility also depends on your medical history and previous weight loss attempts, so a clinical evaluation is needed.",
      },
      {
        question: "Is medical weight loss worth it?",
        answer: "It can be worth it for people who have struggled with lifestyle changes alone and want medical oversight. Research summarized by the NIDDK shows medication combined with lifestyle changes produces greater weight loss than lifestyle changes alone. Long-term maintenance and follow-up are what determine lasting value.",
      },
      {
        question: "What is the best medical weight loss method?",
        answer: "There is no single best method, because the right approach depends on your health, goals, and how your body responds. Options include nutrition and behavior support, several FDA-approved medications, and in some cases surgery. A provider can match the approach to your situation.",
      },
      {
        question: "How much do weight loss clinics cost?",
        answer: "Costs vary by clinic, program length, and whether medication and lab work are included. Ask what the price covers, including follow-up visits and maintenance support, and whether any medication is billed separately. Insurance coverage for weight management medication also varies by plan.",
      },
      {
        question: "What is blocking my weight loss?",
        answer: "Many factors can slow progress, including poor sleep, chronic stress, certain medications, thyroid or hormonal conditions, and insulin resistance. A medical evaluation can help identify contributors that diet and exercise alone do not address. Do not assume a plateau is a personal failing.",
      },
    ],
    seo: {
      title: "Medical Weight Loss: What to Expect",
      description: "What does a medically supervised weight loss program involve? Learn about the initial assessment, treatment options, follow-up visits, and long-term planning.",
      canonical: `${BASE_URL}/blog/medical-weight-loss-guide`,
      keywords: ["medical weight loss", "medically supervised weight loss", "weight loss program aventura", "glp-1 weight loss", "medical weight loss clinic"],
    },
  },
].map(applySeoBlogUpdates);

// ─── Site-wide SEO Config ───
export const siteSEO = {
  siteName: "Kami Aesthetics",
  baseUrl: BASE_URL,
  defaultOgImage: `${BASE_URL}${DEFAULT_OG_IMAGE}`,
  homeSEO: {
    title: "Kami Aesthetics | Laser Hair Removal & Med Spa Aventura FL",
    description:
      "Premium laser hair removal & aesthetic treatments in Aventura, FL. Lumenis Splendor X — safe for all skin types. Botox, fillers, IPL, ResurFX. Free consult",
    canonical: BASE_URL,
    keywords: ["med spa aventura", "laser hair removal aventura", "botox aventura", "dermal fillers aventura", "splendor x miami", "kami aesthetics"],
  },
};

// ─── LocalBusiness Schema ───
export const localBusinessSchema = {
  "@context": "https://schema.org",
  "@type": "MedicalBusiness",
  "@id": `${BASE_URL}/#business`,
  name: "Kami Aesthetics",
  description: siteSEO.homeSEO.description,
  url: BASE_URL,
  telephone: "+19544697153",
  address: {
    "@type": "PostalAddress",
    streetAddress: "2999 NE 191st St, Suite 906",
    addressLocality: "Aventura",
    addressRegion: "FL",
    postalCode: "33180",
    addressCountry: "US",
  },
  geo: { "@type": "GeoCoordinates", latitude: 25.956, longitude: -80.1426 },
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
      opens: "10:00",
      closes: "18:00",
    },
  ],
  image: `${BASE_URL}/images/splendor-x-laser.png`,
  priceRange: "$$",
  areaServed: ["Aventura", "Sunny Isles Beach", "Hallandale Beach", "North Miami Beach", "Golden Beach", "Bal Harbour", "Surfside"].map(name => ({ "@type": "City", name })),
  sameAs: [
    INSTAGRAM_URL,
    FACEBOOK_URL,
    TIKTOK_URL,
  ],
};
