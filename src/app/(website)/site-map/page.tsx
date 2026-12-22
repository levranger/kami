import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { buildPageMetadata } from "@/lib/seo";
import { siteSEO, servicePages, blogPosts } from "@/data/content";
import { LASER_AREA_LINKS } from "@/data/laserPricing";
import { SLUG_TO_CATEGORY, categoryDefs } from "@/data/categories";

export const metadata: Metadata = buildPageMetadata({
  title: "Site Map | Kami Aesthetics Aventura",
  description: "Browse all pages on the Kami Aesthetics website — services, blog, and more.",
  canonical: `${siteSEO.baseUrl}/site-map`,
  noIndex: false,
});

export default function SiteMapPage() {
  return (
    <div className="min-h-screen bg-white">
      <a href="#sitemap-main" className="skip-to-content">Skip to main content</a>
      <Header />
      <main id="sitemap-main" role="main" className="section-padding">
        <div className="container mx-auto px-4 md:px-8 max-w-3xl">
          <h1 className="font-playfair text-3xl font-bold text-[#1A1A1A] mb-10">Site Map</h1>

          <section className="mb-10">
            <h2 className="font-inter text-sm font-semibold tracking-wider uppercase text-gold mb-4">Main Pages</h2>
            <ul className="space-y-2">
              <li><Link href="/" className="font-inter text-sm text-[#1A1A1A] hover:text-gold transition-colors">Home</Link></li>
              <li><Link href="/blog" className="font-inter text-sm text-[#1A1A1A] hover:text-gold transition-colors">Blog</Link></li>
              <li><Link href="/privacy-policy" className="font-inter text-sm text-[#1A1A1A] hover:text-gold transition-colors">Privacy Policy</Link></li>
              <li><Link href="/terms" className="font-inter text-sm text-[#1A1A1A] hover:text-gold transition-colors">Terms of Service</Link></li>
              <li><Link href="/cancellation-policy" className="font-inter text-sm text-[#1A1A1A] hover:text-gold transition-colors">Cancellation Policy</Link></li>
            </ul>
          </section>

          <section className="mb-10"><h2 className="font-inter text-sm font-semibold tracking-wider uppercase text-gold mb-4">Service Categories</h2><ul className="space-y-2">{categoryDefs.map(category=><li key={category.slug}><Link className="font-inter text-sm hover:text-gold" href={`/services/${category.slug}`}>{category.title}</Link></li>)}</ul></section>
          <section className="mb-10">
            <h2 className="font-inter text-sm font-semibold tracking-wider uppercase text-gold mb-4">Services</h2>
            <ul className="space-y-2">
              {servicePages.filter(s => !LASER_AREA_LINKS.some(area => area.href.endsWith(`/${s.slug}`))).map((s) => (
                <li key={s.slug}>
                  <Link href={`/services/${SLUG_TO_CATEGORY[s.slug]}/${s.slug}`} className="font-inter text-sm text-[#1A1A1A] hover:text-gold transition-colors">
                    {s.title}
                  </Link>
                  {s.slug === "laser-hair-removal" && <ul className="ml-6 mt-3 space-y-2">{LASER_AREA_LINKS.map(area => <li key={area.href}><Link className="font-inter text-sm hover:text-gold" href={area.href}>{area.label}</Link></li>)}</ul>}
                </li>
              ))}
            </ul>
          </section>
          <section className="mb-10"><h2 className="font-inter text-sm font-semibold tracking-wider uppercase text-gold mb-4">Blog</h2><ul className="space-y-2">{blogPosts.map(post=><li key={post.slug}><Link className="font-inter text-sm hover:text-gold" href={`/blog/${post.slug}`}>{post.title}</Link></li>)}</ul></section>
          <section className="mb-10"><h2 className="font-inter text-sm font-semibold tracking-wider uppercase text-gold mb-4">Team</h2><ul className="space-y-2">{[["team", "Our Team"], ["team/valeriia-polshkova", "Valeriia Polshkova"], ["team/valeriia-tiertyshnikova", "Valeriia Tiertyshnikova"], ["team/paul-goldberg", "Dr. Paul M. Goldberg"], ["team/yeva-polshkova", "Yeva Polshkova"]].map(([path,name])=><li key={path}><Link className="font-inter text-sm hover:text-gold" href={`/${path}`}>{name}</Link></li>)}</ul></section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
