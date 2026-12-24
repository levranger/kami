import { describe, it, expect } from "vitest";
import { buildEvent } from "@/lib/meta/capi";

describe("Meta CAPI payload", () => {
  const base = { eventId: "sale-1", eventTime: new Date("2026-12-23T20:00:00Z"), igSid: "1234567890123456", igAccountId: "17841400000000000" };
  it("Purchase carries only ids, time and amount", () => {
    const e = buildEvent({ ...base, eventName: "Purchase", value: 399 });
    expect(e).toEqual({
      event_name: "Purchase", event_time: 1798056000, event_id: "sale-1",
      action_source: "business_messaging", messaging_channel: "instagram",
      user_data: { ig_account_id: base.igAccountId, ig_sid: base.igSid },
      custom_data: { currency: "USD", value: 399 },
    });
  });
  it("LeadSubmitted has no custom data at all", () => {
    const e = buildEvent({ ...base, eventId: "sched-9", eventName: "LeadSubmitted", value: 500 });
    expect(e.custom_data).toBeUndefined();
    expect(JSON.stringify(e)).not.toMatch(/botox|filler|laser|service|treatment/i);
  });
});
