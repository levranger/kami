import type { BlogPost } from "@/types";
import briefContent from "./seoBriefContent.json";
const updates = {
  "laser-hair-removal-cost": { title: "Laser Hair Removal Cost in Aventura | Kami Aesthetics", description: "What laser hair removal costs per session and per package, what changes the price, and what our $149 new-client offer covers in Aventura, FL." },
  "does-laser-hair-removal-hurt": { title: "Does Laser Hair Removal Hurt? Pain by Area (1–10)", description: "What laser hair removal really feels like, a 1–10 pain guide by body area, and simple ways to make sessions more comfortable. From Kami Aesthetics." },
};
export function applySeoBlogUpdates(post: BlogPost): BlogPost {
  const slug = post.slug as keyof typeof updates;
  if (!(slug in updates)) return post;
  return { ...post, modifiedDate: "2026-12-02", author: { name: "Valeriia Polshkova", url: "https://kamiaesthetics.com/team/valeriia-polshkova" }, reviewer: { name: "Dr. Paul M. Goldberg, MD", url: "https://kamiaesthetics.com/team/paul-goldberg" }, faq: briefContent[slug].faq.map(({q,a})=>({question:q,answer:a})), seo: { ...post.seo, ...updates[slug] } };
}
