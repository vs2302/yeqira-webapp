import type { Metadata } from "next";
import Link from "next/link";
import { ConversationRow } from "@/components/conversation-row";
import { Card, cn, EmptyState, ErrorBanner, PageHeader } from "@/components/ui";
import { agent, AgentApiError, type ConversationSummary } from "@/lib/agent";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Handoff inbox" };

const VIEWS = [
  { id: "needs", label: "Needs you" },
  { id: "all", label: "All conversations" },
] as const;

export default async function InboxPage({ searchParams }: PageProps<"/inbox">) {
  const user = await requireUser();
  const { view: rawView } = await searchParams;
  const view = rawView === "all" ? "all" : "needs";

  let conversations: ConversationSummary[];
  try {
    conversations = await agent.conversations(user.agentRef, view === "needs" ? "human" : undefined);
  } catch (err) {
    return (
      <>
        <PageHeader title="Handoff inbox" />
        <ErrorBanner
          title="Could not load conversations"
          message={err instanceof AgentApiError ? err.message : "Unexpected error"}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Handoff inbox"
        description="Conversations the agent handed to you. Reply here, then return them to the agent."
      />
      <div className="mb-4 flex gap-1 rounded-lg bg-slate-100 p-1 text-sm sm:w-fit" role="tablist">
        {VIEWS.map((v) => (
          <Link
            key={v.id}
            href={v.id === "needs" ? "/inbox" : "/inbox?view=all"}
            role="tab"
            aria-selected={view === v.id}
            className={cn(
              "rounded-md px-3 py-1.5 font-medium",
              view === v.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900",
            )}
          >
            {v.label}
          </Link>
        ))}
      </div>
      <Card>
        {conversations.length ? (
          <ul className="divide-y divide-slate-100">
            {conversations.map((c) => (
              <ConversationRow key={c.id} c={c} />
            ))}
          </ul>
        ) : view === "needs" ? (
          <EmptyState title="Nothing needs you">
            When the agent hands a conversation over (the customer asks for a person, a complaint, or the
            agent is unsure), it appears here.
          </EmptyState>
        ) : (
          <EmptyState title="No conversations yet" />
        )}
      </Card>
    </>
  );
}
