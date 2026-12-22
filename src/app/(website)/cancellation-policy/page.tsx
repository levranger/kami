import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { buildPageMetadata } from "@/lib/seo";
import "@/app/prose.css";
import { siteSEO } from "@/data/content";
import { BUSINESS_NAME, PHONE_HREF, PHONE_NUMBER } from "@/data/constants";

export const metadata: Metadata = buildPageMetadata({
  title: "Cancellation Policy | Kami Aesthetics Aventura",
  description: "Kami Aesthetics cancellation and no-show policy: please give at least 24 hours' notice to cancel or reschedule.",
  canonical: `${siteSEO.baseUrl}/cancellation-policy`,
  noIndex: false,
});

const EFFECTIVE_DATE = "December 22, 2026";
const FEE = "$50";

export default function CancellationPolicyPage() {
  return (
    <div className="min-h-screen bg-white">
      <a href="#legal-main" className="skip-to-content">Skip to main content</a>
      <Header />
      <main id="legal-main" role="main">
        <section className="bg-[#1A1A1A] py-16 md:py-20">
          <div className="container mx-auto px-4 md:px-8 max-w-3xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-px w-8 bg-gold" aria-hidden="true" />
              <span className="font-inter text-xs tracking-[0.3em] uppercase text-gold">Policies</span>
            </div>
            <h1 className="font-playfair text-4xl font-bold text-white">Cancellation Policy</h1>
            <p className="font-inter text-sm text-white/70 mt-3">Effective Date: {EFFECTIVE_DATE}</p>
          </div>
        </section>

        <section className="section-padding">
          <div className="container mx-auto px-4 md:px-8 max-w-3xl">
            <div className="prose-legal">
              <p>
                Every appointment at {BUSINESS_NAME} reserves time with one of our providers just for you. When a visit is
                missed or cancelled at the last minute, that time usually can&apos;t be offered to another client. Thank you
                for helping us keep our schedule fair for everyone.
              </p>

              <h2>Cancelling or rescheduling</h2>
              <p>
                Please let us know at least <strong>24 hours</strong> before your appointment if you need to cancel or
                reschedule. You can reply to your appointment text, message us on Instagram, or call us at{" "}
                <a href={PHONE_HREF} className="text-gold hover:text-gold-dark transition-colors">{PHONE_NUMBER}</a>.
                We&apos;re always happy to find you a new time.
              </p>

              <h2>Late cancellations and no-shows</h2>
              <p>
                Cancellations made less than 24 hours before the appointment, and missed appointments without notice
                (no-shows), are subject to a <strong>{FEE} fee</strong>, charged to the card on file.
              </p>

              <h2>Card on file</h2>
              <p>
                We ask for a card when you confirm your appointment. It is not charged when you book. It is only
                charged for the fee above if a late cancellation or no-show happens.
              </p>

              <h2>Running late</h2>
              <p>
                If you&apos;re running late, please let us know. We&apos;ll do our best to see you, but your treatment may
                need to be shortened or rescheduled so the next client isn&apos;t delayed.
              </p>

              <h2>Questions</h2>
              <p>
                If something unexpected comes up, please reach out. We understand emergencies happen. See also our{" "}
                <Link href="/terms" className="text-gold hover:text-gold-dark transition-colors">Terms of Service</Link>.
              </p>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
