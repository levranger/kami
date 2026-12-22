import { describe, it, expect, vi } from "vitest";
vi.mock("@/lib/db", () => ({ sql: vi.fn() }));
import { priceFromNotes } from "@/lib/mangomint/staffApi";
describe("priceFromNotes", () => {
  it("reads the offer price", () => expect(priceFromNotes("Half syringe lip filler 0.5 mL $399")).toBe("399"));
  it("full syringe promo", () => expect(priceFromNotes("Full syringe lip filler $570")).toBe("570"));
  it("none", () => expect(priceFromNotes("Botox 20 units")).toBeNull());
  it("ambiguous two prices -> null", () => expect(priceFromNotes("$570 promo, regular $599")).toBeNull());
  it("same price twice ok", () => expect(priceFromNotes("$149 package ($149)")).toBe("149"));
  it("empty", () => expect(priceFromNotes(undefined)).toBeNull());
});
describe("per unit is not a total", () => {
  it("botox per unit", () => expect(priceFromNotes("Botox $11 per unit, treatment area not specified")).toBeNull());
  it("units count", () => expect(priceFromNotes("Botox 20 units $220")).toBeNull());
  it("spanish", () => expect(priceFromNotes("Botox $11 por unidad")).toBeNull());
  it("half syringe still ok", () => expect(priceFromNotes("Half syringe lip filler 0.5 mL $399")).toBe("399"));
  it("$149 package ok", () => expect(priceFromNotes("$149 Must Have laser package")).toBe("149"));
});
