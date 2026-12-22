import { describe, it, expect, vi } from "vitest";
vi.mock("@/lib/db", () => ({ sql: vi.fn() }));
import { minutesUntilLocal, expressDeadlineMins, priceFromNotes } from "@/lib/mangomint/staffApi";
import { saidYes } from "@/lib/mangomint/expressPending";

describe("deadline = visit time", () => {
  const now = new Date("2026-12-20T22:00:00Z"); // 5:00 PM EST
  it("minutes until a Miami time (EST)", () => expect(minutesUntilLocal("2026-12-21T17:00", now)).toBe(24 * 60));
  it("Takia Jan 2 14:35 is ~12.9 days", () => expect(minutesUntilLocal("2027-01-02T14:35", now)).toBe(12 * 1440 + 21 * 60 + 35));
  it("summer EDT offset", () => expect(minutesUntilLocal("2027-06-01T12:00", new Date("2027-06-01T15:00:00Z"))).toBe(60));
  it("clamped to 1h minimum", () => expect(expressDeadlineMins("2026-12-20T17:20", now)).toBe(60));
  it("clamped to 30 days max", () => expect(expressDeadlineMins("2027-03-01T10:00", now)).toBe(30 * 1440));
  it("normal case equals time to visit", () => expect(expressDeadlineMins("2026-12-23T10:00", now)).toBe(minutesUntilLocal("2026-12-23T10:00", now)));
});

describe("saidYes", () => {
  const since = "2026-12-21T15:00:00Z";
  const m = (body: string, at = "2026-12-21T16:00:00Z", direction = "inbound") => ({ body, dateAdded: at, direction });
  it("yes", () => expect(saidYes([m("Yes!")], since)).toBe(true));
  it("spanish sí", () => expect(saidYes([m("Sí, ahí estaré")], since)).toBe(true));
  it("russian да", () => expect(saidYes([m("Да, буду")], since)).toBe(true));
  it("see you", () => expect(saidYes([m("ok see you then")], since)).toBe(true));
  it("before the ask doesn't count", () => expect(saidYes([m("yes", "2026-12-20T16:00:00Z")], since)).toBe(false));
  it("our own outbound doesn't count", () => expect(saidYes([m("YES", undefined, "outbound")], since)).toBe(false));
  it("question is not yes", () => expect(saidYes([m("can I move it to 3pm?")], since)).toBe(false));
  it("yesterday word isn't yes", () => expect(saidYes([m("yesterday I couldn't")], since)).toBe(false));
});

describe("per unit price ignored", () => {
  it("botox", () => expect(priceFromNotes("Botox $11 per unit, treatment area not specified")).toBeNull());
  it("half syringe", () => expect(priceFromNotes("Half syringe lip filler 0.5 mL $399")).toBe("399"));
});
