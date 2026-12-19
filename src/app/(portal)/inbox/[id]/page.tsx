import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, CardHeader, cn, ErrorBanner } from "@/components/ui";
import { agent, AgentApiError, type ConversationDetail, type Message } from "@/lib/agent";
import { formatPhone, formatTime, handoffReason, windowHoursLeft } from "@/lib/format";
import { canReply, requireUser } from "@/lib/session";
import { ReplyForm, ReturnToBotButton } from "./conversation-actions";

export const metadata: Metadata = { title: "Conversation" };

const SENDER_LABEL: Record<Message["sender"], string> = {
  customer: "Customer",
  bot: "Agent",
  owner: "You",
  system: "System",
};

function Bubble({ m, timeZone }: { m: Message; timeZone: string }) {
  const outbound = m.direction === "outbound";
  return (
    <li className={cn("flex", outbound ? "justify-end" : "justify-start")}>
      <div className="max-w-[80%]">
        <div
          className={cn(
            "whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm shadow-sm",
            !outbound && "rounded-bl-sm bg-white text-slate-900 ring-1 ring-slate-200",
            m.sender === "bot" && "rounded-br-sm bg-teal-50 text-slate-900 ring-1 ring-teal-100",
            m.sender === "owner" && "rounded-br-sm bg-teal-700 text-white",
            m.sender === "system" && "rounded-br-sm bg-amber-50 text-amber-950 ring-1 ring-amber-200",
          )}
        >
          {m.body ?? <span className="italic opacity-70">[{m.type} message]</span>}
        </div>
        <p className={cn("mt-1 px-1 text-xs text-slate-500", outbound && "text-right")}>
          {SENDER_LABEL[m.sender]} · {formatTime(m.created_at, timeZone)}
          {outbound && m.status === "failed" && <span className="ml-1 font-medium text-red-700">· not delivered</span>}
          {outbound && m.status === "pending" && <span className="ml-1">· sending</span>}
        </p>
        {outbound && m.status === "failed" && m.error && (
          <p className={cn("px-1 text-xs text-red-700", outbound && "text-right")}>{m.error}</p>
        )}
      </div>
    </li>
  );
}

export default async function ConversationPage({ params }: PageProps<"/inbox/[id]">) {
  const user = await requireUser();
  const { id } = await params;

  let c: ConversationDetail;
  let timeZone = "Asia/Kolkata";
  try {
    const [conversation, overview] = await Promise.all([
      agent.conversation(user.agentRef, id),
      agent.overview(user.agentRef),
    ]);
    c = conversation;
    timeZone = overview.tenant.timezone;
  } catch (err) {
    if (err instanceof AgentApiError && err.status === 404) notFound();
    return (
      <ErrorBanner
        title="Could not load this conversation"
        message={err instanceof AgentApiError ? err.message : "Unexpected error"}
      />
    );
  }

  const name = c.customer.name ?? formatPhone(c.customer.phone_e164);
  const hoursLeft = windowHoursLeft(c.last_inbound_at);
  const mayAct = canReply(user);

  return (
    <>
      <Link href="/inbox" className="text-sm font-medium text-teal-700 hover:text-teal-800">
        ← Handoff inbox
      </Link>
      <div className="mt-3 mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{name}</h1>
        {c.state === "human" && <Badge tone="amber">Needs you</Badge>}
        {c.state === "bot" && <Badge tone="teal">Agent handling</Badge>}
        {c.state === "closed" && <Badge>Closed</Badge>}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="flex flex-col lg:col-span-2">
          <CardHeader title="Conversation" />
          <ol className="flex-1 space-y-4 bg-slate-50/60 px-5 py-5" aria-label="Messages">
            {c.messages.map((m) => (
              <Bubble key={m.id} m={m} timeZone={timeZone} />
            ))}
          </ol>
          <div className="border-t border-slate-100 px-5 py-4">
            {c.state === "closed" ? (
              <p className="text-sm text-slate-500">This conversation is closed.</p>
            ) : mayAct ? (
              <ReplyForm conversationId={c.id} windowOpen={c.window_open} />
            ) : (
              <p className="text-sm text-slate-500">Your role can view conversations but not reply.</p>
            )}
          </div>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Customer" />
            <dl className="space-y-3 px-5 py-4 text-sm">
              <div>
                <dt className="text-slate-500">Name</dt>
                <dd className="font-medium text-slate-900">{c.customer.name ?? "Not shared"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">WhatsApp</dt>
                <dd className="font-medium text-slate-900">{formatPhone(c.customer.phone_e164)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Reply window</dt>
                <dd className="font-medium text-slate-900">
                  {hoursLeft !== null ? (
                    <>Open · closes in {hoursLeft < 1 ? "under an hour" : `${Math.floor(hoursLeft)} h`}</>
                  ) : (
                    <span className="text-red-700">Closed (templates only)</span>
                  )}
                </dd>
              </div>
            </dl>
          </Card>

          {c.open_handoff && (
            <Card className="border-amber-300">
              <CardHeader title="Handed to you" />
              <div className="space-y-4 px-5 py-4 text-sm">
                <p>
                  <span className="text-slate-500">Reason: </span>
                  <span className="font-medium text-slate-900">{handoffReason(c.open_handoff.reason)}</span>
                </p>
                <p className="text-slate-500">Since {formatTime(c.open_handoff.opened_at, timeZone)}</p>
                {mayAct && (
                  <>
                    <ReturnToBotButton conversationId={c.id} />
                    <p className="text-xs text-slate-500">
                      The agent picks up again with the full conversation as context.
                    </p>
                  </>
                )}
              </div>
            </Card>
          )}

          {!c.open_handoff && c.state === "human" && mayAct && (
            <Card>
              <CardHeader title="You are handling this chat" />
              <div className="space-y-3 px-5 py-4 text-sm">
                <p className="text-slate-500">The agent stays silent until you hand it back.</p>
                <ReturnToBotButton conversationId={c.id} />
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
