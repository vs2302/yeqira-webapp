import "server-only";

// Typed client for the yeqira-agent internal API (v1). Server-side only: the service token
// never reaches the browser. Shapes mirror yeqira/apps/internal_api/schemas.py.

export type ConversationState = "bot" | "human" | "closed";

export interface Tenant {
  id: string;
  external_tenant_id: string;
  name: string;
  status: string;
  has_website: boolean;
  commerce_mode: "native" | "shopify" | "woocommerce";
  plan_code: string | null;
  timezone: string;
  default_locale: string;
}

export interface WhatsAppNumber {
  display_phone_number: string;
  status: string;
  quality_rating: string | null;
}

export interface Overview {
  tenant: Tenant;
  whatsapp_numbers: WhatsAppNumber[];
  stats: {
    chats_today: number;
    messages_today: number;
    new_customers_today: number;
    returning_customers_today: number;
    open_handoffs: number;
  };
}

export interface ConversationSummary {
  id: string;
  state: ConversationState;
  customer: { id: string; name: string | null; phone_e164: string };
  last_inbound_at: string | null;
  window_open: boolean;
  open_handoff: { id: string; reason: string; opened_at: string } | null;
  last_message: { direction: string; sender: string; body: string | null; created_at: string } | null;
  updated_at: string;
}

export interface Message {
  id: string;
  direction: "inbound" | "outbound";
  sender: "customer" | "bot" | "owner" | "system";
  type: string;
  body: string | null;
  status: string;
  error: string | null;
  created_at: string;
}

export interface ConversationDetail extends ConversationSummary {
  messages: Message[];
}

export class AgentApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "AgentApiError";
  }
}

// Reads are quick. Sends wait for Meta, which the agent caps at 15 s, so allow longer than that.
const READ_TIMEOUT_MS = 10_000;
const SEND_TIMEOUT_MS = 30_000;

async function call<T>(path: string, init: RequestInit = {}, timeoutMs = READ_TIMEOUT_MS): Promise<T> {
  const base = process.env.AGENT_INTERNAL_API_URL;
  const token = process.env.AGENT_SERVICE_TOKEN;
  if (!base || !token) throw new AgentApiError("AGENT_INTERNAL_API_URL / AGENT_SERVICE_TOKEN not set", 500);
  let res: Response;
  try {
    res = await fetch(`${base}/v1${path}`, {
      ...init,
      cache: "no-store",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...init.headers },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      throw new AgentApiError(
        "This is taking longer than expected. The message may still go out; refresh in a moment to check.",
        504,
      );
    }
    throw new AgentApiError("The Yeqira agent backend is not reachable. Is it running?", 503);
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { detail?: unknown };
    const detail = typeof body.detail === "string" ? body.detail : `Agent API error ${res.status}`;
    throw new AgentApiError(detail, res.status);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

const t = (ref: string) => `/tenants/${encodeURIComponent(ref)}`;

export const agent = {
  overview: (ref: string) => call<Overview>(`${t(ref)}/overview`),
  conversations: (ref: string, state?: ConversationState) =>
    call<ConversationSummary[]>(`${t(ref)}/conversations${state ? `?state=${state}` : ""}`),
  conversation: (ref: string, id: string) =>
    call<ConversationDetail>(`${t(ref)}/conversations/${encodeURIComponent(id)}`),
  reply: (ref: string, id: string, text: string, userId: string, idempotencyKey: string) =>
    call<{ message_id: string; status: string }>(`${t(ref)}/conversations/${encodeURIComponent(id)}/reply`, {
      method: "POST",
      body: JSON.stringify({ text, user_id: userId }),
      headers: { "idempotency-key": idempotencyKey },
    }, SEND_TIMEOUT_MS),
  returnToBot: (ref: string, id: string, userId: string) =>
    call<void>(`${t(ref)}/conversations/${encodeURIComponent(id)}/return-to-bot`, {
      method: "POST",
      body: JSON.stringify({ user_id: userId }),
    }),
};
