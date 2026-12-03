"use client";
import { useEffect } from "react";
import { track } from "@/lib/track";

// Explicit data-track events take precedence. Fallbacks cover untagged booking,
// telephone and email links without turning clicks into confirmed bookings.
export default function TrackingListener() {
  useEffect(() => {
    // Tag Mangomint booking links with UTM parameters at interaction time, so the
    // booking platform can attribute each booking to the page it came from.
    const decorate = (event: Event) => {
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;
      let url: URL;
      try { url = new URL(anchor.href, window.location.href); } catch { return; }
      if (url.hostname !== "booking.mangomint.com" || url.pathname.endsWith(".js")) return;
      if (!url.searchParams.has("utm_source")) {
        url.searchParams.set("utm_source", "kamiaesthetics.com");
        url.searchParams.set("utm_medium", "website");
        url.searchParams.set("utm_campaign", "site_booking");
      }
      url.searchParams.set("utm_content", window.location.pathname);
      anchor.href = url.toString();
    };
    // Capture phase runs before the Mangomint widget's own link handlers.
    document.addEventListener("pointerdown", decorate, true);
    document.addEventListener("click", decorate, true);
    document.addEventListener("auxclick", decorate, true);
    document.addEventListener("keydown", decorate, true);
    const handler = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const tagged = event.target.closest<HTMLElement>("[data-track]");
      const anchor = event.target.closest<HTMLAnchorElement>("a[href]");
      let eventName = tagged?.dataset.track;
      const params: Record<string, string> = { page_path: window.location.pathname };
      if (tagged) {
        for (const [key, value] of Object.entries(tagged.dataset)) {
          if (key !== "track" && key.startsWith("track") && value) params[key.replace("track", "").replace(/^./, c => c.toLowerCase())] = value;
        }
      } else if (anchor) {
        const url = new URL(anchor.href, window.location.href);
        if (url.hostname === "booking.mangomint.com") eventName = "booking_click";
        else if (url.protocol === "tel:") eventName = "phone_click";
        else if (url.protocol === "mailto:") eventName = "email_click";
        // Deliberately omit destination query strings and email/phone values.
        if (eventName) params.location = "website_link";
      }
      if (eventName) track(eventName, params);
    };
    document.addEventListener("click", handler);
    return () => {
      document.removeEventListener("click", handler);
      document.removeEventListener("pointerdown", decorate, true);
      document.removeEventListener("click", decorate, true);
      document.removeEventListener("auxclick", decorate, true);
      document.removeEventListener("keydown", decorate, true);
    };
  }, []);
  return null;
}
