import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CollabForm from "@/components/collab/CollabForm";

export const metadata: Metadata = {
  title: { absolute: "Collab With Us | Kami Aesthetics" },
  description: "Creators in South Florida: apply to collaborate with Kami Aesthetics in Aventura.",
  robots: "noindex, follow",
};

export default function CollabPage() {
  return (
    <div className="min-h-screen bg-white">
      <Header />
      <main>
        <section className="bg-warm-white border-b border-warm-border">
          <div className="container mx-auto px-4 md:px-8 py-16 md:py-20 text-center max-w-2xl">
            <p className="font-inter text-xs tracking-[0.25em] uppercase text-gold mb-4">Creator collaborations</p>
            <h1 className="font-playfair text-4xl md:text-5xl font-bold text-[#1A1A1A] mb-5">Collab with Kami</h1>
            <p className="font-inter text-base text-warm-gray leading-relaxed">
              We partner with creators whose audience lives in South Florida. Tell us about your audience and
              share a few screenshots from your insights. We review every application and reply within a few days.
            </p>
          </div>
        </section>
        <section className="py-12 md:py-16">
          <div className="container mx-auto px-4 md:px-8 max-w-2xl">
            <CollabForm />
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
