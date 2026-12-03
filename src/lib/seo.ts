import type { FAQEntry, ServicePageContent } from "@/types";
import { siteSEO, localBusinessSchema } from "@/data/content";
import { LASER_AREA_LINKS } from "@/data/laserPricing";

export function buildFAQSchema(faqs: FAQEntry[] | { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: "question" in faq ? faq.question : (faq as { q: string; a: string }).q,
      acceptedAnswer: {
        "@type": "Answer",
        text: "answer" in faq ? faq.answer : (faq as { q: string; a: string }).a,
      },
    })),
  };
}

export function buildServiceSchema(service: ServicePageContent) {
  const url = service.seo.canonical;
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${url}#service`,
    name: service.title,
    serviceType: service.slug === "ipl-treatments" ? "IPL photofacial" : service.slug === "laser-hair-removal" ? "Laser hair removal" : service.slug === "facial-hair-removal" ? "Facial laser hair removal" : service.title,
    description: service.shortDescription,
    url,
    image: new URL(service.heroImage, siteSEO.baseUrl).href,
    provider: { "@id": localBusinessSchema["@id"] },
    areaServed: localBusinessSchema.areaServed,
    ...(service.slug === "laser-hair-removal" ? {
      offers: { "@type": "Offer", name: "New-client laser package: Full Brazilian, underarms and half legs", price: "149", priceCurrency: "USD", description: "One session for first-time clients only. No substitutions.", url },
      hasOfferCatalog: { "@type": "OfferCatalog", name: "Laser hair removal areas", itemListElement: LASER_AREA_LINKS.map(area => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: area.label, url: `${siteSEO.baseUrl}${area.href}` } })) },
    } : {}),
    ...(service.slug === "facial-hair-removal" ? { isRelatedTo: { "@id": `${siteSEO.baseUrl}/services/lasers/laser-hair-removal#service` } } : {}),
    ...(service.slug === "ipl-treatments" ? { offers: { "@type": "Offer", name: "Full-face IPL photofacial session", price: "360", priceCurrency: "USD", url } } : {}),
  };
}

export function buildBreadcrumbSchema(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function buildPageMetadata({
  title,
  description,
  canonical,
  ogImage,
  keywords,
  noIndex,
}: {
  title: string;
  description: string;
  canonical: string;
  ogImage?: string;
  keywords?: string[];
  noIndex?: boolean;
}) {
  const brandedTitle = /Kami Aesthetics/i.test(title) ? title : `${title} | Kami Aesthetics`;
  return {
    title: { absolute: brandedTitle },
    description,
    robots: noIndex ? "noindex, nofollow" : "index, follow",
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: siteSEO.siteName,
      images: [{ url: ogImage ?? siteSEO.defaultOgImage, width: 1200, height: 630, alt: title }],
      type: "website" as const,
    },
    twitter: {
      card: "summary_large_image" as const,
      title,
      description,
      images: [ogImage ?? siteSEO.defaultOgImage],
    },
  };
}
