import Link from "next/link";
import { Badge } from "@/components/ui";
import type { ConversationSummary } from "@/lib/agent";
import { formatPhone, handoffReason, initials, timeAgo } from "@/lib/format";

const SENDER_PREFIX: Record<string, string> = { bot: "Agent: ", owner: "You: ", system: "System: " };

export function ConversationRow({ c }: { c: ConversationSummary }) {
  const name = c.customer.name ?? formatPhone(c.customer.phone_e164);
  const preview = c.last_message
    ? `${c.last_message.direction === "outbound" ? (SENDER_PREFIX[c.last_message.sender] ?? "") : ""}${c.last_message.body ?? `[${c.last_message.sender} message]`}`
    : "No messages yet";
  return (
    <li>
      <Link href={`/inbox/${c.id}`} className="flex items-start gap-3 px-5 py-4 hover:bg-slate-50">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-600">
          {initials(c.customer.name, c.customer.phone_e164)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="truncate text-sm font-medium text-slate-900">{name}</p>
            <time className="shrink-0 text-xs text-slate-500" dateTime={c.updated_at}>
              {timeAgo(c.last_message?.created_at ?? c.updated_at)}
            </time>
          </div>
          <p className="mt-0.5 truncate text-sm text-slate-500">{preview}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {c.state === "human" && <Badge tone="amber">Needs you</Badge>}
            {c.state === "bot" && <Badge tone="teal">Agent handling</Badge>}
            {c.state === "closed" && <Badge>Closed</Badge>}
            {c.open_handoff && <Badge tone="slate">{handoffReason(c.open_handoff.reason)}</Badge>}
            {!c.window_open && c.state !== "closed" && <Badge tone="red">24h window closed</Badge>}
          </div>
        </div>
      </Link>
    </li>
  );
}
