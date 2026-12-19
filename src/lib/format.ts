export function formatTime(iso: string, timeZone: string): string {
  const date = new Date(iso);
  const sameDay = new Date().toLocaleDateString("en-IN", { timeZone }) === date.toLocaleDateString("en-IN", { timeZone });
  return date.toLocaleString("en-IN", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    ...(sameDay ? {} : { day: "numeric", month: "short" }),
  });
}

export function timeAgo(iso: string): string {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

/** Hours left in the 24-hour customer service window, or null when closed. */
export function windowHoursLeft(lastInboundAt: string | null): number | null {
  if (!lastInboundAt) return null;
  const left = 24 - (Date.now() - new Date(lastInboundAt).getTime()) / 3_600_000;
  return left > 0 ? left : null;
}

export function formatPhone(e164: string): string {
  // +919800000001 -> +91 98000 00001 (Indian numbers); others unchanged.
  const m = /^\+91(\d{5})(\d{5})$/.exec(e164);
  return m ? `+91 ${m[1]} ${m[2]}` : e164;
}

const REASONS: Record<string, string> = {
  customer_request: "Customer asked for a person",
  complaint: "Complaint",
  refund_or_dispute: "Refund or dispute",
  repeated_failure: "Agent could not help",
  tool_error: "System error",
  low_confidence: "Agent unsure",
  agent_error: "Agent could not reply",
};

export function handoffReason(reason: string): string {
  return REASONS[reason] ?? reason.replaceAll("_", " ");
}

export function initials(name: string | null, fallback: string): string {
  const source = (name ?? "").trim();
  if (!source) return fallback.slice(-2);
  return source
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}
