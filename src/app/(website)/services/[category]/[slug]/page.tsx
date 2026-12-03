import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowLeft, Check, Clock, Calendar, Sparkles, Timer, MapPin, ClipboardCheck, FlaskConical, Stethoscope, ClipboardList, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import JsonLd from "@/components/JsonLd";
import SeoServiceContent, { isSeoService } from "@/components/sections/SeoServiceContent";
import { LASER_OFFER_TERMS } from "@/data/laserPricing";
import ServiceFAQ from "@/components/sections/ServiceFAQ";
import SavingsCalculator from "@/components/SavingsCalculator";
import BeforeAfterSection from "@/components/sections/BeforeAfterSection";
import TechnologySection from "@/components/sections/TechnologySection";
import ProcessStepsSection from "@/components/sections/ProcessStepsSection";
import ResultsGallerySection from "@/components/sections/ResultsGallerySection";
import WhatToExpectSection from "@/components/sections/WhatToExpectSection";
import IVMenuSection from "@/components/sections/IVMenuSection";
import ComparisonSection from "@/components/sections/ComparisonSection";
import ExpectGroupsSection from "@/components/sections/ExpectGroupsSection";
import InfoListSection from "@/components/sections/InfoListSection";
import SafetyInfoSection from "@/components/sections/SafetyInfoSection";
import ProviderCredit from "@/components/sections/ProviderCredit";
import AnnouncementBar from "@/components/AnnouncementBar";
import { servicePages, newClientOffer, BOOKING_URL, PHONE_NUMBER, PHONE_HREF, localBusinessSchema, blogPosts, relatedBlogMap } from "@/data/content";
import { ADDRESS_SHORT, CITY_STATE, MAPS_URL } from "@/data/constants";
import { buildFAQSchema, buildServiceSchema, buildBreadcrumbSchema, buildPageMetadata } from "@/lib/seo";
import { categoryDefs, SLUG_TO_CATEGORY } from "@/data/categories";

interface Props {
  params: { category: string; slug: string };
}

export function generateStaticParams() {
  return servicePages.flatMap((s) => {
    const cat = SLUG_TO_CATEGORY[s.slug];
    if (!cat) return [];
    return [{ category: cat, slug: s.slug }];
  });
}

export function generateMetadata({ params }: Props): Metadata {
  const service = servicePages.find((s) => s.slug === params.slug);
  if (!service) return {};
  const metadata = buildPageMetadata(service.seo);
  if (service.slug === "facial-hair-removal") {
    metadata.openGraph.title = "Facial Laser Hair Removal in Aventura, FL";
    metadata.twitter.title = "Facial Laser Hair Removal in Aventura, FL";
  }
  return metadata;
}

export default function ServicePage({ params }: Props) {
  const service = servicePages.find((s) => s.slug === params.slug);
  const cat = categoryDefs.find((c) => c.slug === params.category);
  if (!service || !cat || SLUG_TO_CATEGORY[params.slug] !== params.category) notFound();

  const relatedServices = servicePages.filter((s) => service.relatedSlugs.includes(s.slug));
  const relatedBlogSlugs = relatedBlogMap[service.slug] ?? [];
  const relatedBlogPosts = blogPosts.filter((p) => relatedBlogSlugs.includes(p.slug));
  const isLaserService = ["laser-hair-removal", "arm-hair-removal", "back-hair-removal", "bikini-hair-removal", "chest-hair-removal", "ear-hair-removal", "eyebrow-hair-removal", "facial-hair-removal", "leg-hair-removal", "upper-lip-hair-removal", "neck-hair-removal", "stomach-hair-removal", "underarm-hair-removal", "laser-hair-removal-dark-skin"].includes(service.slug);

  const statItems = service.heroStats ?? [
    { icon: "duration" as const, label: "Duration", value: service.duration },
    { icon: "downtime" as const, label: "Downtime", value: service.downtime },
    { icon: "results" as const, label: "Results", value: service.resultsTimeline },
    { icon: "sessions" as const, label: "Sessions", value: service.sessionsNeeded },
  ];
  const ctaLabel = service.heroCtaLabel ?? "Book Now";
  const bottomCtaLabel = service.bottomCtaLabel ?? ctaLabel;

  const seoUpdated = isSeoService(service.slug);
  const isLaserArea = isLaserService && service.slug !== "laser-hair-removal";
  const faqSchema = buildFAQSchema(service.faq.map((f) => ({ question: f.q, answer: f.a })));
  const serviceSchema = buildServiceSchema(service);
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Home", url: "https://kamiaesthetics.com" },
    { name: "Services", url: "https://kamiaesthetics.com/services" },
    { name: cat.title, url: cat.seo.canonical },
    ...(isLaserArea ? [{ name: "Laser Hair Removal", url: "https://kamiaesthetics.com/services/lasers/laser-hair-removal" }] : []),
    { name: service.slug === "facial-hair-removal" ? "Facial" : service.title, url: service.seo.canonical },
  ]);

  return (
    <div className={`min-h-screen bg-white ${seoUpdated ? "pb-24" : ""}`}>
      <JsonLd data={[localBusinessSchema, faqSchema, serviceSchema, breadcrumbSchema, ...(service.slug === "ipl-treatments" ? [{ "@context": "https://schema.org", "@type": "MedicalWebPage", "@id": `${service.seo.canonical}#webpage`, url: service.seo.canonical, name: service.heroH1, reviewedBy: { "@id": "https://kamiaesthetics.com/team/paul-goldberg#person" }, lastReviewed: "2026-11-19", mainEntity: { "@id": `${service.seo.canonical}#service` } }] : [])]} />
      <a href="#service-main-content" className="skip-to-content">Skip to main content</a>
      {service.slug !== "ipl-treatments" && <AnnouncementBar />}
      <Header />

      <main id="service-main-content" role="main">
        {/* Hero Banner */}
        <section className="relative py-24 md:py-32 overflow-hidden">
          <div className="absolute inset-0" aria-hidden="true">
            <Image
              src={service.heroImage}
              alt={service.heroImageAlt ?? `${service.title} at Kami Aesthetics Aventura`}
              fill
              priority
              quality={90}
              className="object-cover"
              style={{ objectPosition: service.heroImagePosition ?? "center" }}
              sizes="100vw"
            />
            <div className={`absolute inset-0 bg-gradient-to-r ${service.heroGradient}`} />
          </div>
          <div className="relative z-10 container mx-auto px-4 md:px-8">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 mb-8">
              <Link href="/" className="font-inter text-xs text-white/70 hover:text-gold transition-colors">Home</Link>
              <span className="text-white/30" aria-hidden="true">/</span>
              <Link href="/services" className="font-inter text-xs text-white/70 hover:text-gold transition-colors">Services</Link>
              <span className="text-white/30" aria-hidden="true">/</span>
              <Link href={`/services/${params.category}`} className="font-inter text-xs text-white/70 hover:text-gold transition-colors">{cat.title}</Link>
              <span className="text-white/30" aria-hidden="true">/</span>
              {isLaserArea && <><Link className="font-inter text-xs text-white/70 hover:text-gold" href="/services/lasers/laser-hair-removal">Laser Hair Removal</Link><span className="text-white/30" aria-hidden="true">/</span></>}
              <span className="font-inter text-xs text-gold">{service.slug === "facial-hair-removal" ? "Facial" : service.title}</span>
            </nav>

            <div className="max-w-2xl">
              <div className="flex items-center gap-3 mb-6">
                <div className="h-px w-12 bg-gold" aria-hidden="true" />
                <span className="font-inter text-xs tracking-[0.3em] uppercase text-gold">{service.heroEyebrow ?? service.locationTag}</span>
              </div>
              <h1 className="font-playfair text-4xl md:text-5xl lg:text-6xl font-bold text-white leading-[1.1] mb-6">
                {service.heroH1 ?? (
                  <>
                    {service.title}{" "}
                    <span className="block text-gold text-2xl md:text-3xl mt-2 font-normal">{service.locationTag}</span>
                  </>
                )}
              </h1>
              <p className="font-inter text-base md:text-lg text-white/80 leading-relaxed mb-8 max-w-xl">
                {service.heroDescription ?? service.shortDescription}
              </p>

              <div className="flex flex-wrap gap-6 mb-10">
                {statItems.map((stat) => (
                  <QuickStat key={stat.label} icon={<StatIcon iconKey={stat.icon} className="h-4 w-4" />} label={stat.label} value={stat.value} />
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-4">
                <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer">
                  <Button size="lg" className="bg-gold hover:bg-gold-dark text-white font-inter text-sm tracking-wider px-8 py-6 rounded-none transition-all duration-300 group">
                    {ctaLabel}
                    <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform duration-200" />
                  </Button>
                </a>
                {isLaserService && (
                  <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer">
                    <Button size="lg" variant="outline" className="!bg-transparent border-gold text-gold hover:bg-gold hover:text-white font-inter text-sm tracking-wider px-8 py-6 rounded-none transition-all duration-300">
                      $149 New Client Package
                    </Button>
                  </a>
                )}
                {service.heroShowPhoneCta && (
                  <a href={PHONE_HREF} data-track="phone_click" data-track-location="hero" aria-label={`Call us at ${PHONE_NUMBER}`}>
                    <Button size="lg" variant="outline" className="!bg-transparent border-white/40 text-white hover:bg-white hover:text-[#1A1A1A] font-inter text-sm tracking-wider px-8 py-6 rounded-none transition-all duration-300 group">
                      <Phone className="mr-2 h-4 w-4" />
                      Call {PHONE_NUMBER}
                    </Button>
                  </a>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* $149 Offer Banner (Laser only) */}
        {isLaserService && (
          <section className="bg-gradient-to-r from-gold/10 to-gold/5 border-y border-gold/20 py-6">
            <div className="container mx-auto px-4 md:px-8">
              <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-gold/20 flex items-center justify-center flex-shrink-0">
                    <Sparkles className="h-5 w-5 text-gold" />
                  </div>
                  <div>
                    <p className="font-inter text-sm font-semibold text-[#1A1A1A]">
                      New Client Special: {newClientOffer.price} Laser Package
                    </p>
                    <p className="font-inter text-xs text-warm-gray">
                      {LASER_OFFER_TERMS} {service.slug === "facial-hair-removal" && "Facial areas are priced separately."}
                    </p>
                  </div>
                </div>
                <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer">
                  <Button className="bg-gold hover:bg-gold-dark text-white font-inter text-xs tracking-wider px-6 rounded-none transition-all duration-300">
                    Claim Offer <ArrowRight className="ml-1.5 h-3 w-3" />
                  </Button>
                </a>
              </div>
            </div>
          </section>
        )}

        {/* Main Content */}
        <section className="section-padding bg-white">
          <div className="container mx-auto px-4 md:px-8">
            <div className="grid lg:grid-cols-3 gap-16 max-w-6xl mx-auto">
              {/* Left: Description + Benefits */}
              <div className="lg:col-span-2">
                {isLaserArea && <p className="font-inter text-sm mb-6">Explore all areas and packages for <Link href="/services/lasers/laser-hair-removal" className="text-gold underline">laser hair removal in Aventura</Link>.</p>}
                {isSeoService(service.slug) ? <SeoServiceContent slug={service.slug} /> : <>
                <h2 className="font-playfair text-2xl md:text-3xl font-bold text-[#1A1A1A] mb-6">
                  {service.aboutHeading ?? `About ${service.title} in ${service.locationTag}`}
                </h2>
                {service.provider && <ProviderCredit provider={service.provider} />}
                {service.aboutBodyOverride ?? (
                  <p className="font-inter text-sm md:text-base text-warm-gray leading-relaxed mb-10">
                    {service.fullDescription}
                  </p>
                )}

                <h3 className="font-playfair text-xl font-bold text-[#1A1A1A] mb-6">{service.benefitsHeading ?? "Key Benefits"}</h3>
                <div className="grid sm:grid-cols-2 gap-4 mb-12">
                  {service.benefits.map((benefit) => (
                    <div key={benefit} className="flex items-start gap-3">
                      <div className="flex-shrink-0 w-5 h-5 rounded-full bg-gold/10 flex items-center justify-center mt-0.5">
                        <Check className="h-3 w-3 text-gold" />
                      </div>
                      <span className="font-inter text-sm text-[#1A1A1A]">{benefit}</span>
                    </div>
                  ))}
                </div>

                {!service.hideTreatmentAreas && (
                  <>
                    <h3 className="font-playfair text-xl font-bold text-[#1A1A1A] mb-6">Treatment Areas</h3>
                    <div className={`flex flex-wrap gap-3 ${service.areasNote ? "mb-4" : "mb-12"}`}>
                      {service.areas.map((area) => (
                        <span key={area} className="font-inter text-sm px-4 py-2 bg-warm-white border border-warm-border rounded-sm text-[#1A1A1A]">
                          {area}
                        </span>
                      ))}
                    </div>
                    {service.areasNote && <p className="font-inter text-xs text-warm-gray leading-relaxed mb-12">{service.areasNote}</p>}
                  </>
                )}

                <h2 className="font-playfair text-xl font-bold text-[#1A1A1A] mb-6">Frequently Asked Questions</h2>
                <ServiceFAQ items={service.faq} />

                {isLaserService && (
                  <div id="savings-calculator" className="mt-12">
                    <SavingsCalculator />
                  </div>
                )}

                </>}
                {["upper-lip-hair-removal", "neck-hair-removal"].includes(service.slug) && <p className="font-inter text-sm my-6">Explore <Link href="/services/lasers/facial-hair-removal" className="text-gold underline">facial laser hair removal</Link> for the lip, chin, face and beard line.</p>}
                {["upper-lip-hair-removal", "bikini-hair-removal"].includes(service.slug) && <p className="font-inter text-sm my-6">Read our guide: <Link href="/blog/does-laser-hair-removal-hurt" className="text-gold underline">does laser hair removal hurt?</Link></p>}
                {service.slug === "resurfx" && <p className="font-inter text-sm my-6">For pigment and redness, explore <Link href="/services/lasers/ipl-treatments" className="text-gold underline">IPL photofacial</Link>.</p>}
                {/* Internal links */}
                <div className="mt-10 pt-8 border-t border-warm-border">
                  <p className="font-inter text-xs tracking-wider uppercase text-warm-gray mb-4">Explore More</p>
                  <div className="flex flex-wrap gap-3">
                    <Link href={`/services/${params.category}`} className="font-inter text-sm text-[#1A1A1A] hover:text-gold transition-colors flex items-center gap-1">
                      <ArrowLeft className="h-3 w-3" /> All {cat.title}
                    </Link>
                    <Link href="/faq" className="font-inter text-sm text-[#1A1A1A] hover:text-gold transition-colors">
                      FAQ
                    </Link>
                    <Link href="/" className="font-inter text-sm text-[#1A1A1A] hover:text-gold transition-colors">
                      Home
                    </Link>
                  </div>
                </div>
              </div>

              {/* Right Sidebar */}
              <div className="lg:col-span-1">
                <div className="sticky top-28 space-y-6">
                  <div className="bg-warm-white border border-warm-border p-8 rounded-sm">
                    <h3 className="font-playfair text-xl font-bold text-[#1A1A1A] mb-2">Ready to Get Started?</h3>
                    <p className="font-inter text-sm text-warm-gray leading-relaxed mb-6">
                      {service.sidebarCtaSubtext ?? `Book your ${service.title.toLowerCase()} consultation today.`}
                    </p>
                    <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer" data-track="booking_click" data-track-location="service_page" data-track-service={params.slug} className="block">
                      <Button className="w-full bg-gold hover:bg-gold-dark text-white font-inter text-sm tracking-wider rounded-none py-6 transition-all duration-300 group">
                        {ctaLabel}
                        <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform duration-200" />
                      </Button>
                    </a>
                    <div className="mt-4 text-center">
                      <span className="font-inter text-xs text-warm-gray">or call us at</span>
                      <br />
                      <a href={PHONE_HREF} data-track="phone_click" data-track-location="service_page" className="font-inter text-sm font-semibold text-[#1A1A1A] hover:text-gold transition-colors" aria-label={`Call us at ${PHONE_NUMBER}`}>
                        {PHONE_NUMBER}
                      </a>
                    </div>
                    <div className="border-t border-warm-border my-6" />
                    <div className="space-y-3">
                      {statItems.map((stat) => (
                        <SidebarStat key={stat.label} label={stat.label} value={stat.value} />
                      ))}
                    </div>
                  </div>

                  <div className="bg-[#1A1A1A] p-6 rounded-sm">
                    <div className="flex items-center gap-2 mb-3">
                      <MapPin className="h-4 w-4 text-gold" aria-hidden="true" />
                      <span className="font-inter text-sm font-semibold text-white">Visit Us</span>
                    </div>
                    <a href={MAPS_URL} target="_blank" rel="noopener noreferrer" className="font-inter text-sm text-white/60 hover:text-gold transition-colors duration-200">
                      {ADDRESS_SHORT}<br />{CITY_STATE}
                    </a>
                    <a href={PHONE_HREF} className="font-inter text-sm text-gold hover:text-gold-light mt-2 inline-block transition-colors">
                      {PHONE_NUMBER}
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Unique Sections */}
        {!seoUpdated && service.uniqueSections?.map((section, idx) => {
          if (section.type === "before-after") return <BeforeAfterSection key={idx} title={section.title} subtitle={section.subtitle} pairs={section.beforeAfterPairs ?? []} />;
          if (section.type === "technology") return <TechnologySection key={idx} title={section.title} subtitle={section.subtitle} content={section.content} items={section.items ?? []} />;
          if (section.type === "process-steps") return <ProcessStepsSection key={idx} title={section.title} subtitle={section.subtitle} items={section.items ?? []} />;
          if (section.type === "results-gallery") return <ResultsGallerySection key={idx} title={section.title} subtitle={section.subtitle} items={section.items ?? []} />;
          if (section.type === "what-to-expect") return <WhatToExpectSection key={idx} title={section.title} subtitle={section.subtitle} items={section.items ?? []} image={section.image} imageAlt={section.imageAlt} />;
          if (section.type === "iv-menu") return <IVMenuSection key={idx} title={section.title} subtitle={section.subtitle} />;
          if (section.type === "comparison") return <ComparisonSection key={idx} title={section.title} subtitle={section.subtitle} columns={section.comparisonColumns ?? []} content={section.content} />;
          if (section.type === "expect-groups") return <ExpectGroupsSection key={idx} title={section.title} subtitle={section.subtitle} groups={section.groups ?? []} />;
          if (section.type === "info-list") return <InfoListSection key={idx} title={section.title} subtitle={section.subtitle} points={section.points ?? []} note={section.note} />;
          if (section.type === "safety-info") return <SafetyInfoSection key={idx} title={section.title} content={section.content} points={section.points ?? []} points2={section.points2} points2Label={section.points2Label} note={section.note} link={section.link} />;
          if (section.type === "disclaimer") return (
            <section key={idx} className="bg-white border-t border-warm-border">
              <div className="container mx-auto px-4 md:px-8 py-8">
                <p className="font-inter text-xs text-warm-gray leading-relaxed max-w-3xl mx-auto text-center">{section.content}</p>
              </div>
            </section>
          );
          return null;
        })}

        {["ipl-treatments", "laser-hair-removal", "facial-hair-removal"].includes(service.slug) && <>
        {/* Bottom CTA */}
        <section className="py-16 bg-[#1A1A1A]">
          <div className="container mx-auto px-4 md:px-8 text-center">
            <h2 className="font-playfair text-2xl md:text-3xl font-bold text-white mb-4">{service.ctaHeadline}</h2>
            <p className="font-inter text-white/60 text-sm mb-8 max-w-md mx-auto">{service.ctaSubtext}</p>
            <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer" data-track="booking_click" data-track-location="service_page_bottom" data-track-service={params.slug}>
              <Button size="lg" className="bg-gold hover:bg-gold-dark text-white font-inter text-sm tracking-wider px-10 py-6 rounded-none transition-all duration-300">
                {bottomCtaLabel} <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </a>
          </div>
        </section>
        </>}

        {/* Related Services */}
        {relatedServices.length > 0 && (
          <section className="section-padding bg-warm-white">
            <div className="container mx-auto px-4 md:px-8">
              <div className="text-center mb-12">
                <div className="flex items-center justify-center gap-3 mb-4">
                  <div className="h-px w-8 bg-gold" />
                  <span className="font-inter text-xs tracking-[0.3em] uppercase text-gold font-medium">Related Treatments</span>
                  <div className="h-px w-8 bg-gold" />
                </div>
                <h2 className="font-playfair text-3xl font-bold text-[#1A1A1A]">You May Also Like</h2>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
                {relatedServices.map((t) => {
                  const relCat = SLUG_TO_CATEGORY[t.slug];
                  return (
                    <Link key={t.slug} href={relCat ? `/services/${relCat}/${t.slug}` : `/services/${t.slug}`} aria-label={`Learn more about ${t.title}`} className="bg-white border border-warm-border p-6 rounded-sm hover-lift group block">
                      <h3 className="font-playfair text-lg font-semibold text-[#1A1A1A] mb-2 group-hover:text-gold transition-colors duration-200">{t.title}</h3>
                      <p className="font-inter text-sm text-warm-gray leading-relaxed mb-4">{t.shortDescription}</p>
                      <span className="font-inter text-xs tracking-wider uppercase text-gold flex items-center gap-1" aria-hidden="true">
                        Learn More <ArrowRight className="h-3 w-3 group-hover:translate-x-1 transition-transform duration-200" />
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* From Our Blog */}
        {relatedBlogPosts.length > 0 && (
          <section className="section-padding bg-white">
            <div className="container mx-auto px-4 md:px-8">
              <div className="text-center mb-12">
                <div className="flex items-center justify-center gap-3 mb-4">
                  <div className="h-px w-8 bg-gold" />
                  <span className="font-inter text-xs tracking-[0.3em] uppercase text-gold font-medium">From Our Blog</span>
                  <div className="h-px w-8 bg-gold" />
                </div>
                <p className="font-playfair text-3xl font-bold text-[#1A1A1A]">Learn More About {service.title}</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-6 max-w-3xl mx-auto">
                {relatedBlogPosts.map((post) => (
                  <Link key={post.slug} href={`/blog/${post.slug}`} aria-label={`Read: ${post.title}`} className="bg-warm-white border border-warm-border p-6 rounded-sm hover-lift group block">
                    <h3 className="font-playfair text-lg font-semibold text-[#1A1A1A] mb-2 group-hover:text-gold transition-colors duration-200">{post.title}</h3>
                    <p className="font-inter text-sm text-warm-gray leading-relaxed mb-4">{post.excerpt}</p>
                    <span className="font-inter text-xs tracking-wider uppercase text-gold flex items-center gap-1" aria-hidden="true">
                      Read Article <ArrowRight className="h-3 w-3 group-hover:translate-x-1 transition-transform duration-200" />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {!["ipl-treatments", "laser-hair-removal", "facial-hair-removal"].includes(service.slug) && <>
        {/* Bottom CTA */}
        <section className="py-16 bg-[#1A1A1A]">
          <div className="container mx-auto px-4 md:px-8 text-center">
            <h2 className="font-playfair text-2xl md:text-3xl font-bold text-white mb-4">{service.ctaHeadline}</h2>
            <p className="font-inter text-white/60 text-sm mb-8 max-w-md mx-auto">{service.ctaSubtext}</p>
            <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer" data-track="booking_click" data-track-location="service_page_bottom" data-track-service={params.slug}>
              <Button size="lg" className="bg-gold hover:bg-gold-dark text-white font-inter text-sm tracking-wider px-10 py-6 rounded-none transition-all duration-300">
                {bottomCtaLabel} <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </a>
          </div>
        </section>
        </>}
      </main>
      <Footer />
      {seoUpdated && <div className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-warm-border shadow-lg px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"><div className="max-w-6xl mx-auto flex items-center justify-between gap-4"><p className="hidden md:block font-inter text-sm">{service.slug === "laser-hair-removal" ? "Claim the $149 new-client laser package." : service.slug === "ipl-treatments" ? "Fade sun spots and redness: book an IPL photofacial consultation." : service.slug === "facial-hair-removal" ? "Book a facial laser consultation in Aventura." : `Book a ${service.title.toLowerCase()} consultation`}</p><div className="flex gap-3 w-full md:w-auto"><a className="bg-gold text-white font-inter text-sm text-center px-6 py-3 flex-1" href={BOOKING_URL} target="_blank" rel="noopener noreferrer" data-track="booking_click" data-track-location="sticky_service" data-track-service={service.slug}>Book Now</a><a className="border border-gold text-[#1A1A1A] font-inter text-sm text-center px-6 py-3 flex-1" href={PHONE_HREF} data-track="phone_click" data-track-location="sticky_service">Call</a></div></div></div>}

    </div>
  );
}

const STAT_ICON_MAP = {
  duration: Timer,
  downtime: Clock,
  results: Sparkles,
  sessions: Calendar,
  evaluation: ClipboardCheck,
  formulation: FlaskConical,
  administration: Stethoscope,
  plan: ClipboardList,
} as const;

function StatIcon({ iconKey, className }: { iconKey: keyof typeof STAT_ICON_MAP; className?: string }) {
  const Icon = STAT_ICON_MAP[iconKey];
  return <Icon className={className} />;
}

function QuickStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="text-gold" aria-hidden="true">{icon}</div>
      <div>
        <p className="font-inter text-[10px] uppercase tracking-wider text-white/50">{label}</p>
        <p className="font-inter text-sm font-medium text-white">{value}</p>
      </div>
    </div>
  );
}

function SidebarStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="font-inter text-xs text-warm-gray">{label}</span>
      <span className="font-inter text-xs font-medium text-[#1A1A1A]">{value}</span>
    </div>
  );
}
