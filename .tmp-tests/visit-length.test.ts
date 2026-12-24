import { describe, it, expect } from "vitest";
import { visitLength } from "@/lib/mangomint/visitLength";
describe("visit length", () => {
  it("fixed lengths ignore what Mia sends", () => {
    expect(visitLength(42, 30)).toBe(45); expect(visitLength(46, 45)).toBe(60);
    expect(visitLength(58, 60)).toBe(30); expect(visitLength(53, 90)).toBe(45);
  });
  it("IPL at least 45", () => { expect(visitLength(50, 25)).toBe(45); expect(visitLength(49, 105)).toBe(105); expect(visitLength(47)).toBe(45); });
});
