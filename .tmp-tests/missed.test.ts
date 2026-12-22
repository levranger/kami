import { describe, it, expect, vi } from "vitest";
vi.mock("@/lib/db", () => ({ sql: () => Promise.resolve([]) }));
vi.mock("@/lib/alerts", () => ({ alertLev: vi.fn() }));
vi.mock("@/lib/ghl/client", () => ({ createTask: vi.fn(), getMessages: vi.fn(), listRecentConversations: vi.fn() }));
vi.mock("@/lib/mangomint/staffApi", () => ({ findClientByPhone: vi.fn(), hasRecentAppointment: vi.fn() }));
import { findPhoneAfterTimeOffer } from "@/lib/missedBookings";

const now = Date.parse("2026-12-15T14:30:00Z");
const at = (iso: string) => new Date(Date.parse(iso)).toISOString();
describe("missed booking detector", () => {
  it("catches Angie (phone and last name in separate messages after a time offer)", () => {
    const msgs = [
      { direction: "inbound", body: "I'd like to book my Botox session.", dateAdded: at("2026-12-15T03:56:00Z") },
      { direction: "outbound", body: "I have Thursday, Dec 17 at 1:30 PM, or Sunday, Dec 20 at 10:00 AM or 12:00 PM", dateAdded: at("2026-12-15T03:56:30Z") },
      { direction: "inbound", body: "Sunday at 12 PM would be perfect", dateAdded: at("2026-12-15T13:39:00Z") },
      { direction: "inbound", body: "+13057967533", dateAdded: at("2026-12-15T13:40:00Z") },
      { direction: "inbound", body: "Casanova", dateAdded: at("2026-12-15T13:41:00Z") },
    ] as any;
    expect(findPhoneAfterTimeOffer(msgs, now)).toBe("3057967533");
  });
  it("catches Ursula style (phone with dashes)", () => {
    const msgs = [
      { direction: "outbound", body: "I have Thursday, Dec 17 at 5:00 PM", dateAdded: at("2026-12-15T13:00:00Z") },
      { direction: "inbound", body: "Please call me this FRI - 714-235-4545 Full body is $149???", dateAdded: at("2026-12-15T13:05:00Z") },
    ] as any;
    expect(findPhoneAfterTimeOffer(msgs, now)).toBe("7142354545");
  });
  it("waits a grace period so Mia can finish", () => {
    const msgs = [
      { direction: "outbound", body: "at 12:00 PM", dateAdded: at("2026-12-15T14:20:00Z") },
      { direction: "inbound", body: "soraya noble 954-817-1777", dateAdded: at("2026-12-15T14:25:00Z") },
    ] as any;
    expect(findPhoneAfterTimeOffer(msgs, now)).toBeNull();
  });
  it("ignores phones with no time offered", () => {
    const msgs = [{ direction: "inbound", body: "call me 305 555 1234", dateAdded: at("2026-12-15T10:00:00Z") }] as any;
    expect(findPhoneAfterTimeOffer(msgs, now)).toBeNull();
  });
  it("ignores our own messages containing a phone", () => {
    const msgs = [
      { direction: "outbound", body: "Call us at (954) 469-7153, open 10 AM", dateAdded: at("2026-12-15T10:00:00Z") },
    ] as any;
    expect(findPhoneAfterTimeOffer(msgs, now)).toBeNull();
  });
  it("ignores old threads", () => {
    const msgs = [
      { direction: "outbound", body: "at 12:00 PM", dateAdded: at("2026-12-10T10:00:00Z") },
      { direction: "inbound", body: "3055551234", dateAdded: at("2026-12-10T10:05:00Z") },
    ] as any;
    expect(findPhoneAfterTimeOffer(msgs, now)).toBeNull();
  });
});
