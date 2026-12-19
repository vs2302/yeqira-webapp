import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader, PhaseNotice } from "@/components/ui";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Stock & orders" };

export default async function OrdersPage() {
  const user = await requireUser();
  // Website clients manage stock and orders in their own store.
  if (user.hasWebsite) notFound();
  return (
    <>
      <PageHeader title="Stock & orders" description="Products, prices and orders the agent takes on WhatsApp." />
      <PhaseNotice
        phase={3}
        title="Your catalogue and orders"
        items={[
          "Products, prices and stock the agent quotes (never invented by the model)",
          "Orders placed in chat, after the customer confirms a summary",
          "Move orders through confirmed, shipped and delivered; the customer is told each time",
          "Cash on delivery or a Razorpay payment link, with payment status",
        ]}
      />
    </>
  );
}
