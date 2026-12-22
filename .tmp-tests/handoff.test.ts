import { test, expect } from "vitest";
import { isHandoff } from "@/lib/handoffs";
const out = (body: string) => ({ direction: "outbound" as const, body });
test("detects Mia handoff lines in 3 languages, ignores normal replies", () => {
  for (const b of [
    "Perfect, one moment Salta! Our team will message you right here shortly to take care of this 🤍",
    "I couldn't lock it in automatically, Ana, so a team member will text you shortly to finish your booking 🤍",
    "Отлично, одну минутку! Наша команда напишет вам здесь в ближайшее время 🤍",
    "Секунду, Ольга! Наша команда свяжется с вами здесь 🤍",
    "¡Perfecto, un momento! Nuestro equipo te escribirá aquí en breve 🤍",
    "NOT done yet. Our team will confirm it right here shortly",
  ]) expect(isHandoff(out(b)), b).toBe(true);
  for (const b of [
    "Your spot is saved, Soraya 🤍 Wednesday, Dec 23 at 4:00 PM",
    "Our Nurse Practitioner will look at your facial movement at your free consultation ✨",
    "Здравствуйте, Анна! Лазер подмышек $60 🤍",
  ]) expect(isHandoff(out(b)), b).toBe(false);
  expect(isHandoff({ direction: "inbound", body: "will your team message me?" })).toBe(false);
});
