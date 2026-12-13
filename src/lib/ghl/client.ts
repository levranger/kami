// Minimal GoHighLevel API v2 client (private integration token).
// Docs: https://highlevel.stoplight.io/docs/integrations

const BASE = "https://services.leadconnectorhq.com";

export const GHL_LOCATION_ID = process.env.GHL_LOCATION_ID ?? "5GASVGwahS7rm3H7SZuC";

async function ghl<T>(path: string, init: RequestInit & { version?: string } = {}): Promise<T> {
  const token = process.env.GHL_API_TOKEN;
  if (!token) throw new Error("GHL_API_TOKEN is not set");
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Version: init.version ?? "2021-04-15",
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`GHL ${init.method ?? "GET"} ${path} -> ${res.status}: ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text) : {}) as T;
}

export type GhlConversation = {
  id: string;
  contactId: string;
  fullName?: string;
  contactName?: string;
  phone?: string;
  tags?: string[];
  type?: string;
  lastMessageType?: string;
  lastMessageDate?: number;
  lastMessageDirection?: string;
  lastMessageBody?: string;
  assignedTo?: string;
};

export type GhlMessage = {
  id: string;
  body?: string;
  direction?: "inbound" | "outbound";
  dateAdded?: string;
  messageType?: string;
  source?: string;
  type?: number;
};

/** Conversations sorted by most recent message, newest first. */
export async function listRecentConversations(sinceMs: number, max = 150): Promise<GhlConversation[]> {
  const out: GhlConversation[] = [];
  let startAfterDate: number | undefined;
  while (out.length < max) {
    const qs = new URLSearchParams({
      locationId: GHL_LOCATION_ID,
      limit: "100",
      sortBy: "last_message_date",
      sort: "desc",
    });
    if (startAfterDate) qs.set("startAfterDate", String(startAfterDate));
    const page = await ghl<{ conversations: GhlConversation[] }>(`/conversations/search?${qs}`);
    const convs = page.conversations ?? [];
    if (convs.length === 0) break;
    for (const c of convs) {
      if ((c.lastMessageDate ?? 0) < sinceMs) return out;
      out.push(c);
    }
    startAfterDate = convs[convs.length - 1].lastMessageDate;
    if (convs.length < 100) break;
  }
  return out;
}

export async function getMessages(conversationId: string, limit = 40): Promise<GhlMessage[]> {
  const data = await ghl<{ messages: { messages: GhlMessage[] } }>(
    `/conversations/${conversationId}/messages?limit=${limit}`,
  );
  const msgs = data.messages?.messages ?? [];
  // API returns newest first; return oldest first.
  return [...msgs].sort((a, b) => (a.dateAdded ?? "").localeCompare(b.dateAdded ?? ""));
}

export async function getContact(contactId: string) {
  const data = await ghl<{ contact: { id: string; firstName?: string; lastName?: string; phone?: string; tags?: string[] } }>(
    `/contacts/${contactId}`,
    { version: "2021-07-28" },
  );
  return data.contact;
}

export async function createTask(contactId: string, task: { title: string; body: string; dueDate: string; assignedTo?: string }) {
  return ghl<{ task: { id: string } }>(`/contacts/${contactId}/tasks`, {
    method: "POST",
    version: "2021-07-28",
    body: JSON.stringify({ ...task, completed: false }),
  });
}

export async function deleteTask(contactId: string, taskId: string) {
  return ghl<unknown>(`/contacts/${contactId}/tasks/${taskId}`, { method: "DELETE", version: "2021-07-28" });
}

/** The contact's most recent conversation (to know which channel to reply on). */
export async function findContactConversation(contactId: string): Promise<GhlConversation | null> {
  const qs = new URLSearchParams({ locationId: GHL_LOCATION_ID, contactId, limit: "1", sortBy: "last_message_date", sort: "desc" });
  const data = await ghl<{ conversations: GhlConversation[] }>(`/conversations/search?${qs}`);
  return data.conversations?.[0] ?? null;
}

/** Sends a DM/SMS to a contact on the given channel type ("IG", "FB", "SMS"). */
export async function sendDirectMessage(contactId: string, type: "IG" | "FB" | "SMS", message: string) {
  return ghl<{ messageId?: string }>(`/conversations/messages`, {
    method: "POST",
    body: JSON.stringify({ type, contactId, message }),
  });
}
