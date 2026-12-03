"use client";

import { useState } from "react";
import Image from "next/image";
import { Play } from "lucide-react";

const INJECTOR_IMAGE =
  "https://yvi9cjjbbt9jgwkg.public.blob.vercel-storage.com/B350E7E6-519E-42B4-BEB5-F1879BD3E2FF_1_105_c.jpeg";
const TREATMENT_VIDEO =
  "https://yvi9cjjbbt9jgwkg.public.blob.vercel-storage.com/AB825FE7-943A-4171-956B-2C0B0022462F.mov";

export default function TreatmentMediaSection() {
  return (
    <section className="section-padding bg-warm-white" aria-labelledby="treatment-media-heading">
      <div className="container mx-auto px-4 md:px-8">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="flex items-center gap-3 mb-4">
            <div className="h-px w-8 bg-gold" aria-hidden="true" />
            <span className="font-inter text-xs tracking-[0.3em] uppercase text-gold font-medium">
              Real Treatments
            </span>
          </div>
          <div className="grid lg:grid-cols-2 gap-4 lg:gap-6 items-start mb-8">
            <h2
              id="treatment-media-heading"
              className="font-playfair text-3xl md:text-4xl font-bold text-[#1A1A1A]"
            >
              Real Treatments at<br />Kami Aesthetics
            </h2>
            <p className="font-inter text-sm text-warm-gray leading-relaxed lg:pt-2">
              Every treatment at Kami Aesthetics is performed by licensed medical professionals
              using precision technique and premium products. What you see is what you get —
              no filters, no stock footage.
            </p>
          </div>

          {/* Media grid */}
          <div className="grid lg:grid-cols-2 gap-4 lg:gap-6">
            {/* Injector image */}
            <div className="relative rounded-sm overflow-hidden aspect-[4/3] shadow-sm">
              {/* <Image
                src={INJECTOR_IMAGE}
                alt="Licensed injector performing a precision injectable treatment at Kami Aesthetics in Aventura, FL"
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 50vw"
                loading="lazy"
              /> */}


            {/* Video player */}
            <VideoPlayer />
          </div>
        </div>
      </div>
      </div>
    </section>
  );
}

function VideoPlayer() {
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);

  if (error) {
    // Graceful fallback — show static image, no broken player
    return (
      <div className="relative rounded-sm overflow-hidden aspect-[4/3] shadow-sm">
        <Image
          src={INJECTOR_IMAGE}
          alt="Injectable treatment at Kami Aesthetics"
          fill
          className="object-cover"
          sizes="(max-width: 1024px) 100vw, 50vw"
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div className="relative rounded-sm overflow-hidden aspect-[4/3] shadow-sm bg-[#1A1A1A]">
      {!playing ? (
        // Poster state — image only, no video bytes loaded
        <>
          <Image
            src={INJECTOR_IMAGE}
            alt="Watch a real injectable treatment at Kami Aesthetics"
            fill
            className="object-cover opacity-80"
            sizes="(max-width: 1024px) 100vw, 50vw"
            loading="lazy"
          />
          {/* Overlay */}
          <div className="absolute inset-0 bg-[#1A1A1A]/30" aria-hidden="true" />
          <button
            onClick={() => setPlaying(true)}
            aria-label="Play treatment video"
            className="absolute inset-0 flex items-center justify-center group focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            <div className="w-16 h-16 rounded-full bg-white/90 flex items-center justify-center shadow-lg group-hover:bg-gold group-hover:scale-110 transition-all duration-300">
              <Play className="h-6 w-6 text-[#1A1A1A] group-hover:text-white ml-1" aria-hidden="true" />
            </div>
          </button>
          <div className="absolute bottom-4 left-4">
            <span className="font-inter text-xs tracking-wider uppercase text-white/80">
              Watch a real treatment
            </span>
          </div>
        </>
      ) : (
        // Video loads only after click
        <video
          className="absolute inset-0 w-full h-full object-cover"
          autoPlay
          controls
          playsInline
          preload="metadata"
          poster={INJECTOR_IMAGE}
          onError={() => setError(true)}
        >
          <source src={TREATMENT_VIDEO} type="video/mp4" />
          Your browser does not support video playback.
        </video>
      )}
    </div>
  );
}
