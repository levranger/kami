import { describe, it, expect, vi, beforeEach } from "vitest";

const calls: string[] = [];
let thread: { direction: string; body: string; dateAdded: string }[] = [];
const sqlRows: unknown[][] = [];

vi.mock("@/lib/db", () => ({
  sql: (strings: TemplateStringsArray) => {
    const q = strings.join("?");
    calls.push("sql:" + q.replace(/\s+/g, " ").slice(0, 60));
    if (/UPDATE express_pending SET status = 'confirmed'/.test(q) && /RETURNING/.test(q)) return Promise.resolve(sqlRows.shift() ?? []);
    return Promise.resolve([]);
  },
}));
vi.mock("@/lib/mangomint/staffApi", () => ({ resendFinalizeText: vi.fn() }));
vi.mock("@/lib/ghl/client", () => ({
  createTask: vi.fn(async () => { calls.push("task"); }),
  findContactConversation: vi.fn(async () => ({ id: "conv1", lastMessageType: "TYPE_INSTAGRAM" })),
  getMessages: vi.fn(async () => thread),
  sendDirectMessage: vi.fn(async () => { calls.push("DIRECT_API_SEND"); }),
  sendInstagramViaWorkflow: vi.fn(async (_c: string, text: string) => { calls.push("workflow:" + text); }),
}));

import { onMangomintWebhook, _test } from "@/lib/mangomint/expressPending";

const row = { appointment_id: "3001", contact_id: "abc123", first_name: "Mariya", service: "Must Have", appt_local: "2026-12-18T12:45", service_id: 1, staff_id: 8, rehold_count: 0 };
const created = { webhookType: "AppointmentCreated", appointment: { id: 3001 } };

beforeEach(() => { calls.length = 0; thread = []; sqlRows.length = 0; });

describe("confirmation DM", () => {
  it("sends once through the workflow, never the direct API", async () => {
    thread = [{ direction: "inbound", body: "Hi, I'd like to book the $149", dateAdded: new Date().toISOString() },
              { direction: "outbound", body: "Thanks, Mariya! Please open Kami's text and complete the confirmation", dateAdded: new Date().toISOString() }];
    sqlRows.push([row]);
    await onMangomintWebhook(created);
    const sent = calls.filter((c) => c.startsWith("workflow:"));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain("You're all set, Mariya!");
    expect(sent[0]).toContain("Friday, Dec 18 at 12:45 PM");
    expect(sent[0]).toContain("https://www.google.com/maps/search/");
    expect(calls).not.toContain("DIRECT_API_SEND");
  });
  it("does nothing when the webhook repeats (row already confirmed)", async () => {
    sqlRows.push([]);
    await onMangomintWebhook(created);
    expect(calls.filter((c) => c.startsWith("workflow:"))).toHaveLength(0);
  });
  it("skips when Mia already told them they're all set", async () => {
    thread = [{ direction: "outbound", body: "You're all set, Mariya! We'll be waiting for you at Kami Aesthetics: 2999 NE 191st St, Suite 906", dateAdded: new Date().toISOString() }];
    sqlRows.push([row]);
    await onMangomintWebhook(created);
    expect(calls.filter((c) => c.startsWith("workflow:"))).toHaveLength(0);
  });
  it("Spanish client gets Spanish", async () => {
    thread = [{ direction: "inbound", body: "Hola, quiero una cita", dateAdded: new Date().toISOString() }];
    sqlRows.push([{ ...row, first_name: "Ana" }]);
    await onMangomintWebhook(created);
    expect(calls.find((c) => c.startsWith("workflow:"))).toContain("¡Listo, Ana!");
  });
});

describe("duplicate detector", () => {
  const now = new Date().toISOString();
  it("ignores the hold message", () => {
    expect(_test.alreadyToldAllSet([{ direction: "outbound", body: "I'm holding Friday 12:45 for you. Please open Kami's text and confirm it", dateAdded: now }])).toBe(false);
  });
  it("ignores Mia saying all set before the card (Soraya case)", () => {
    expect(_test.alreadyToldAllSet([{ direction: "outbound", body: "Soraya, you're all set for your half syringe lip filler on Wednesday, Dec 23 at 4:00 PM. Kami will text you in a few minutes to confirm.", dateAdded: now }])).toBe(false);
  });
  it("ignores old messages", () => {
    expect(_test.alreadyToldAllSet([{ direction: "outbound", body: "See you at Suite 906!", dateAdded: "2026-11-01T10:00:00Z" }])).toBe(false);
  });
  it("ignores the client saying it", () => {
    expect(_test.alreadyToldAllSet([{ direction: "inbound", body: "all set!", dateAdded: now }])).toBe(false);
  });
});
