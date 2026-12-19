"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { buttonStyles } from "@/components/ui";
import { returnToBot, sendReply } from "./actions";

export function ReplyForm({ conversationId, windowOpen }: { conversationId: string; windowOpen: boolean }) {
  const [state, action, pending] = useActionState(sendReply.bind(null, conversationId), undefined);
  const [baseKey] = useState(() => crypto.randomUUID());
  // A new key after every successful send; retries of the same submission reuse it.
  const key = `${baseKey}-${state?.sentAt ?? 0}`;
  const formRef = useRef<HTMLFormElement>(null);

  // After a successful send, clear the box.
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state?.ok, state?.sentAt]);

  if (!windowOpen) {
    return (
      <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
        The 24-hour window is closed, so WhatsApp only allows approved templates (coming in phase 4).
        You can reply here again as soon as the customer writes.
      </p>
    );
  }

  return (
    <form ref={formRef} action={action} className="space-y-2">
      <input type="hidden" name="idempotencyKey" value={key} />
      <label htmlFor="reply" className="sr-only">
        Reply to customer
      </label>
      <textarea
        id="reply"
        name="text"
        rows={3}
        required
        maxLength={4096}
        placeholder="Write a reply. It goes out on WhatsApp from your business number."
        className="block w-full resize-y rounded-lg border-0 px-3 py-2 text-sm text-slate-900 shadow-sm ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-teal-600"
      />
      <div className="flex items-center justify-between gap-3">
        <p role="status" className="text-sm">
          {state?.error && <span className="text-red-700">{state.error}</span>}
          {state?.ok && !pending && <span className="text-teal-700">Sent.</span>}
        </p>
        <button type="submit" disabled={pending} className={`${buttonStyles.primary} shrink-0 whitespace-nowrap`}>
          {pending ? "Sending…" : "Send reply"}
        </button>
      </div>
    </form>
  );
}

export function ReturnToBotButton({ conversationId }: { conversationId: string }) {
  const [state, action, pending] = useActionState(returnToBot.bind(null, conversationId), undefined);
  return (
    <form action={action} className="space-y-2">
      <button type="submit" disabled={pending} className={`${buttonStyles.secondary} w-full`}>
        {pending ? "Returning…" : "Return to agent"}
      </button>
      {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
    </form>
  );
}
