import type { Metadata } from "next";
import { Badge, buttonStyles, Card, CardHeader, EmptyState, ErrorBanner, PageHeader, PhaseNotice } from "@/components/ui";
import { agent, AgentApiError, type Overview } from "@/lib/agent";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "WhatsApp" };

const QUALITY_TONE = { GREEN: "green", YELLOW: "amber", RED: "red" } as const;

export default async function WhatsAppPage() {
  const user = await requireUser();
  let overview: Overview;
  try {
    overview = await agent.overview(user.agentRef);
  } catch (err) {
    return (
      <>
        <PageHeader title="WhatsApp" />
        <ErrorBanner title="Could not load your WhatsApp connection" message={err instanceof AgentApiError ? err.message : "Unexpected error"} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="WhatsApp"
        description="The business number your customers message, and its health."
        actions={
          <button type="button" disabled className={buttonStyles.primary} title="Embedded Signup arrives in phase 2">
            Connect a number
          </button>
        }
      />
      <Card>
        <CardHeader title="Connected numbers" />
        {overview.whatsapp_numbers.length ? (
          <ul className="divide-y divide-slate-100">
            {overview.whatsapp_numbers.map((n) => (
              <li key={n.display_phone_number} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div>
                  <p className="font-medium text-slate-900">{n.display_phone_number}</p>
                  <p className="text-sm text-slate-500">WhatsApp Business · Cloud API</p>
                </div>
                <div className="flex gap-1.5">
                  <Badge tone={n.status === "active" ? "green" : "red"}>
                    {n.status === "active" ? "Connected" : "Disconnected"}
                  </Badge>
                  <Badge tone={QUALITY_TONE[n.quality_rating as keyof typeof QUALITY_TONE] ?? "slate"}>
                    Quality: {(n.quality_rating ?? "unknown").toLowerCase()}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No number connected">
            Connecting your own WhatsApp Business number with Meta&apos;s Embedded Signup arrives in phase 2.
          </EmptyState>
        )}
      </Card>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <PhaseNotice
          phase={2}
          title="Connect and reconnect your number"
          items={["Link your own WhatsApp Business number in a Meta pop-up", "See token expiry and disconnections early"]}
        />
        <PhaseNotice
          phase={4}
          title="Message templates"
          items={[
            "Approval status of order, payment and shipping templates (English, Tamil, Hindi)",
            "Reasons for rejected templates and one-click resubmission",
          ]}
        />
      </div>
    </>
  );
}
