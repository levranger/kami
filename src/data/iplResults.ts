import { BA_IMAGES } from "./constants";

// November 19: image ownership and written client consent still pending.
// Enable only after all three images and their treatment histories are verified.
export const iplResults = {
  consentVerified: false,
  title: "IPL Before and After Results",
  subtitle: "Results from IPL photofacial series at Kami Aesthetics. Individual results vary.",
  pairs: [
    { area: "Sun Damage — Full Face", before: "Sun spots, uneven pigmentation and dull tone.", after: "After 3 sessions: a more even tone with clearly fewer dark spots.", image: BA_IMAGES.iplSunspots, imageAlt: "IPL photofacial before and after for sun damage on the full face, Kami Aesthetics Aventura" },
    { area: "Rosacea — Cheeks & Nose", before: "Persistent redness and visible blood vessels.", after: "After 4 sessions: less redness and fewer visible vessels.", image: BA_IMAGES.iplRosacea, imageAlt: "IPL photofacial before and after for redness on the cheeks and nose, Kami Aesthetics Aventura" },
    { area: "Age Spots — Hands", before: "Several brown spots on the back of the hands.", after: "After the series: lighter, more even skin with fewer spots.", image: BA_IMAGES.iplHands, imageAlt: "IPL photofacial before and after for age spots on the hands, Kami Aesthetics Aventura" },
  ],
};
