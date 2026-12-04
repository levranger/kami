// Turns a raw Mangomint webhook into one plain event kind, since Mangomint
// has no separate "rescheduled" or "no-show" webhooks:
// - "Appointment updated" carries before/after: a changed date/time = rescheduled.
// - "Appointment deleted" carries a cancellation type (Normal, Late, NoShow, UserDelete).

export type KamiEventKind =
  | "booked"
  | "rescheduled"
  | "updated"
  | "canceled"
  | "late_canceled"
  | "no_show"
  | "deleted_by_staff"
  | "sale_completed"
  | "other";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);
const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : null);

function when(appt: Obj | null): string | null {
  if (!appt) return null;
  const direct = str(appt.dateTime);
  if (direct) return direct;
  const lines = Array.isArray(appt.services) ? (appt.services as unknown[]) : [];
  return str(obj(lines[0])?.dateTime);
}

function staffKey(appt: Obj | null): string {
  const lines = Array.isArray(appt?.services) ? (appt!.services as unknown[]) : [];
  return lines
    .map((l) => JSON.stringify((obj(l)?.staff as unknown) ?? null))
    .join("|");
}

export function classifyMangomintEvent(payload: unknown): {
  kind: KamiEventKind;
  cancellationType: string | null;
  oldDateTime: string | null;
  newDateTime: string | null;
} {
  const root = obj(payload) ?? {};
  const type = (str(root.webhookType) ?? str(root.eventType) ?? "").toLowerCase();
  const cur = obj(root.appointment);
  const prev = obj(root.prevAppointment);
  const cancellationType = str(root.cancellationType);
  const base = { cancellationType, oldDateTime: when(prev), newDateTime: when(cur) };

  if (type.includes("create")) return { ...base, kind: "booked" };
  if (type.includes("update")) {
    const moved = base.oldDateTime !== base.newDateTime || staffKey(prev) !== staffKey(cur);
    return { ...base, kind: moved ? "rescheduled" : "updated" };
  }
  if (type.includes("delete")) {
    const ct = (cancellationType ?? "").toLowerCase().replace(/[^a-z]/g, "");
    const kind: KamiEventKind = ct.includes("noshow")
      ? "no_show"
      : ct.includes("late")
        ? "late_canceled"
        : ct.includes("userdelete") || ct === "delete" || ct.includes("justdelete")
          ? "deleted_by_staff"
          : "canceled";
    return { ...base, kind };
  }
  if (type.includes("salecompleted") || type.includes("sale")) return { ...base, kind: "sale_completed" };
  return { ...base, kind: "other" };
}
