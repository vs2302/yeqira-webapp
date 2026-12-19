import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardHeader, PageHeader, PhaseNotice } from "@/components/ui";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Agent setup" };

export default async function AgentSetupPage() {
  await requireUser();
  return (
    <>
      <PageHeader title="Agent setup" description="Teach the agent about your business and how it should talk." />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <PhaseNotice
            phase={1}
            title="Your agent's knowledge and voice"
            items={[
              "FAQs and policies (delivery, returns, payment) the agent answers from",
              "Business hours and what to say outside them",
              "Tone and greeting, in English, Tamil, Hindi, Tanglish and Hinglish",
              "Escalation contact: who gets alerted when the agent hands over",
              "Test chat: try questions here before customers do",
            ]}
          />
        </div>
        <Card>
          <CardHeader title="What the agent does today" />
          <div className="space-y-3 px-5 py-4 text-sm text-slate-600">
            <p>Greets every customer, with a short privacy notice the first time they write.</p>
            <p>
              If it cannot reply, it sends a holding message and hands the chat to your{" "}
              <Link href="/inbox" className="font-medium text-teal-700">
                handoff inbox
              </Link>
              .
            </p>
            <p>Answering real questions from your FAQs starts in phase 1.</p>
          </div>
        </Card>
      </div>
    </>
  );
}
