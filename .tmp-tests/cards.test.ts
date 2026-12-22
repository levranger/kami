import { describe, it, expect, vi, beforeEach } from "vitest";

const calls: { method: string; path: string; body?: any }[] = [];
let savedCards: any[] = [];
let existingClient: number | null = 1724;
vi.mock("@/lib/db", () => ({ sql: (strings: TemplateStringsArray) => Promise.resolve(strings.join("").includes("SELECT token_id") ? [{ token_id: "tok|app", cookie: "mtSession=x" }] : []) }));
vi.stubGlobal("fetch", vi.fn(async (url: string, init: any) => {
  const path = new URL(url).pathname;
  const body = init?.body ? JSON.parse(init.body) : undefined;
  calls.push({ method: init?.method ?? "GET", path, body });
  let data: any = {};
  if (path.endsWith("/appointments/client-search")) data = { clients: existingClient ? [{ id: existingClient, phone: "2232728896", firstName: "Mariya", lastName: "Khanina" }] : [] };
  else if (/\/clients\/\d+$/.test(path)) data = { savedCards };
  else if (path.endsWith("/clients")) data = { id: 9999 };
  else if (path.endsWith("/appointments")) data = { appointment: { id: 5000 } };
  return new Response(JSON.stringify(data), { status: 200 });
}));
process.env.MANGOMINT_BOT_EMAIL = "x"; process.env.MANGOMINT_BOT_PASSWORD = "y";

import * as staff from "@/lib/mangomint/staffApi";

const input = { firstName: "Mariya", lastName: "Khanina", phone: "2232728896", serviceId: 58, staffId: 8, startLocal: "2027-03-01T10:00", durationMins: 60 };
const apptCall = () => calls.find((c) => c.method === "PUT" && c.path.endsWith("/appointments"))!;

beforeEach(() => { calls.length = 0; savedCards = []; existingClient = 1724; });

describe("hasValidSavedCard", () => {
  const now = new Date("2026-12-17T12:00:00Z");
  it("valid through the end of the expiry month", () => {
    expect(staff.hasValidSavedCard([{ expMonth: 12, expYear: 2026 }], now)).toBe(true);
    expect(staff.hasValidSavedCard([{ expMonth: 11, expYear: 2026 }], now)).toBe(false);
  });
  it("two digit years and empty lists", () => {
    expect(staff.hasValidSavedCard([{ expMonth: 5, expYear: 28 }], now)).toBe(true);
    expect(staff.hasValidSavedCard([], now)).toBe(false);
    expect(staff.hasValidSavedCard(undefined, now)).toBe(false);
  });
  it("one valid card among expired ones is enough", () => {
    expect(staff.hasValidSavedCard([{ expMonth: 1, expYear: 2020 }, { expMonth: 1, expYear: 2029 }], now)).toBe(true);
  });
});

describe("createExpressBooking", () => {
  it("existing client with a valid card -> confirmed, no Express link", async () => {
    savedCards = [{ expMonth: 4, expYear: 2029 }];
    const r = await staff.createExpressBooking(input);
    expect(r.confirmed).toBe(true);
    expect(apptCall().body.requireFinalizationSettings).toBeUndefined();
    expect(apptCall().body.sendClientUpdateNotification).toBe(true);
  });
  it("existing client with only an expired card -> Express with card required", async () => {
    savedCards = [{ expMonth: 1, expYear: 2024 }];
    const r = await staff.createExpressBooking(input);
    expect(r.confirmed).toBe(false);
    expect(apptCall().body.requireFinalizationSettings.requireCardOnFile).toBe(true);
  });
  it("new client -> Express, and never checks a wallet", async () => {
    existingClient = null;
    const r = await staff.createExpressBooking(input);
    expect(r.confirmed).toBe(false);
    expect(apptCall().body.requireFinalizationSettings.requireCardOnFile).toBe(true);
    expect(calls.some((c) => /\/clients\/\d+$/.test(c.path))).toBe(false);
  });
});

describe("shared phone (family)", () => {
  const list = [{ id: 1397, firstName: "Lev", lastName: "Polshkov" }, { id: 597, firstName: "Yeva", lastName: "Pol" }];
  it("picks the person by first name", () => {
    expect(staff.pickClientByName(list, "Yeva", "Pol")?.id).toBe(597);
    expect(staff.pickClientByName(list, "lev", "polshkov")?.id).toBe(1397);
  });
  it("accents and case do not matter", () => {
    expect(staff.pickClientByName([{ id: 1, firstName: "Ingri", lastName: "Hernández" }], "INGRI", "Hernandez")?.id).toBe(1);
  });
  it("someone else on the same phone gets no existing profile", () => {
    expect(staff.pickClientByName(list, "Maria", "Lopez")).toBeNull();
  });
  it("daughter on mom's phone does NOT get mom's card -> new client + Express", async () => {
    savedCards = [{ expMonth: 4, expYear: 2029 }]; // the existing (mom's) profile has a card
    const r = await staff.createExpressBooking({ ...input, firstName: "Daria", lastName: "Smith" });
    expect(r.confirmed).toBe(false);
    expect(apptCall().body.requireFinalizationSettings.requireCardOnFile).toBe(true);
    const create = calls.find((c) => c.method === "PUT" && c.path.endsWith("/clients"));
    expect(create?.body.findClientMatch).toBe(false);
  });
});
