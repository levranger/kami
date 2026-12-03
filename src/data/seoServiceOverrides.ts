import type { ServicePageContent } from "@/types";
import briefContent from "./seoBriefContent.json";
const descriptions = {
  "laser-hair-removal": "Laser hair removal in Aventura with the Lumenis Splendor X, for all skin types. New clients: $149 for Full Brazilian, underarms and half legs. Book a consult.",
  "ipl-treatments": "IPL photofacial in Aventura with the Lumenis Stellar M22 for sun spots, redness, rosacea and broken capillaries. Book a consultation at Kami Aesthetics.",
  "facial-hair-removal": "Facial laser hair removal in Aventura for the upper lip, chin, jawline, neck and sideburns, on all skin types with the Splendor X. Book a consultation.",
};
export function applySeoServiceUpdates(service: ServicePageContent): ServicePageContent {
  const slug = service.slug as keyof typeof descriptions;
  if (!(slug in descriptions)) return service;
  const brief = briefContent[slug];
  return {
    ...service,
    title: slug === "ipl-treatments" ? "IPL Photofacial" : service.title,
    heroImageAlt: slug === "ipl-treatments" ? "IPL photofacial with the Lumenis Stellar M22 at Kami Aesthetics in Aventura, FL" : slug === "laser-hair-removal" ? "Laser hair removal with the Lumenis Splendor X at Kami Aesthetics in Aventura, FL" : slug === "facial-hair-removal" ? "Upper lip and chin laser hair removal with the Splendor X at Kami Aesthetics, Aventura" : service.heroImageAlt,
    heroH1: brief.sections["1"][0].replace(/^H1\s+/, ""),
    heroDescription: brief.sections["1"][1],
    shortDescription: brief.sections["1"][1],
    faq: brief.faq,
    seo: { ...service.seo, title: `${slug === "ipl-treatments" ? "IPL Photofacial" : service.title} in Aventura, FL | Kami Aesthetics`, description: descriptions[slug] },
    ctaHeadline: slug === "ipl-treatments" ? "Book Your IPL Photofacial Consultation" : "Ready for Smoother Skin?",
    ctaSubtext: slug === "ipl-treatments" ? "Tell us what you would like to fade, from sun spots to redness, and we will check your skin and plan a series that fits." : slug === "facial-hair-removal" ? "Book a facial laser consultation in Aventura. We will look at your skin and hair, tell you honestly what laser can do, and plan your sessions." : "Start with the $149 new-client package or book a consultation, and we will plan your sessions around your skin, your hair and your schedule.",
    sidebarCtaSubtext: slug === "ipl-treatments" ? "Book your IPL photofacial consultation today." : service.sidebarCtaSubtext,
  };
}
