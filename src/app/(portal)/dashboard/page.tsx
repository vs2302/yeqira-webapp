import type { Metadata } from "next";
import Link from "next/link";
import { ConversationRow } from "@/components/conversation-row";
import { Badge, Card, CardHeader, EmptyState, ErrorBanner, PageHeader, StatCard } from "@/components/ui";
import { agent, AgentApiError } from "@/lib/agent";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireUser();
  let data;
  try {
    const [overview, needsYou, recent] = await Promise.all([
      agent.overview(user.agentRef),
      agent.conversations(user.agentRef, "human"),
      agent.conversations(user.agentRef),
    ]);
    data = { overview, needsYou, recent };
  } catch (err) {
    const message = err instanceof AgentApiError ? err.message : "Unexpected error";
    return (
      <>
        <PageHeader title="Dashboard" />
        <ErrorBanner title="Could not load your dashboard" message={message} />
      </>
    );
  }
  const { overview, needsYou, recent } = data;
  const s = overview.stats;
  const number = overview.whatsapp_numbers[0];

  return (
    <>
      <PageHeader
        title={`Good to see you, ${user.name.split(" ")[0]}`}
        description={`What Yeqira handled for ${overview.tenant.name} today.`}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Chats today" value={s.chats_today} hint={`${s.messages_today} messages in and out`} />
        <StatCard label="New customers" value={s.new_customers_today} hint="First message today" />
        <StatCard label="Returning customers" value={s.returning_customers_today} hint="Came back today" />
        <StatCard
          label="Waiting for you"
          value={s.open_handoffs}
          hint={s.open_handoffs ? "Open handoffs in your inbox" : "Nothing needs you right now"}
          tone={s.open_handoffs ? "attention" : undefined}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Needs your attention"
            action={
              <Link href="/inbox" className="text-sm font-medium text-teal-700 hover:text-teal-800">
                Open inbox →
              </Link>
            }
          />
          {needsYou.length ? (
            <ul className="divide-y divide-slate-100">
              {needsYou.slice(0, 5).map((c) => (
                <ConversationRow key={c.id} c={c} />
              ))}
            </ul>
          ) : (
            <EmptyState title="All clear">The agent is handling every conversation.</EmptyState>
          )}
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="WhatsApp number" />
            <div className="px-5 py-4">
              {number ? (
                <>
                  <p className="font-medium text-slate-900">{number.display_phone_number}</p>
                  <div className="mt-2 flex gap-1.5">
                    <Badge tone={number.status === "active" ? "green" : "red"}>
                      {number.status === "active" ? "Connected" : "Disconnected"}
                    </Badge>
                    {number.quality_rating && <Badge>Quality: {number.quality_rating.toLowerCase()}</Badge>}
                  </div>
                </>
              ) : (
                <p className="text-sm text-slate-500">
                  No number connected yet.{" "}
                  <Link href="/whatsapp" className="font-medium text-teal-700">
                    Connect one
                  </Link>
                </p>
              )}
            </div>
          </Card>
          <Card>
            <CardHeader title="Coming to this dashboard" />
            <ul className="space-y-1.5 px-5 py-4 text-sm text-slate-600">
              <li>Top questions customers ask (phase 1)</li>
              <li>Today&apos;s orders and sales (phase 3)</li>
              <li>Most-asked products (phase 3)</li>
            </ul>
          </Card>
        </div>
      </div>

      <Card className="mt-6">
        <CardHeader title="Recent conversations" />
        {recent.length ? (
          <ul className="divide-y divide-slate-100">
            {recent.slice(0, 8).map((c) => (
              <ConversationRow key={c.id} c={c} />
            ))}
          </ul>
        ) : (
          <EmptyState title="No conversations yet">
            Conversations appear here as soon as customers message your WhatsApp number.
          </EmptyState>
        )}
      </Card>
    </>
  );
}
