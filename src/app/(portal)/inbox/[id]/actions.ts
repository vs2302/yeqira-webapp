"use server";

import { revalidatePath } from "next/cache";
import { agent, AgentApiError } from "@/lib/agent";
import { audit } from "@/lib/db";
import { canReply, requireUser } from "@/lib/session";

export type ActionState = { ok?: boolean; error?: string; sentAt?: number } | undefined;

export async function sendReply(conversationId: string, _state: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!canReply(user)) return { error: "Your role can view conversations but not reply." };
  const text = String(formData.get("text") ?? "").trim();
  const key = String(formData.get("idempotencyKey") ?? "");
  if (!text) return { error: "Write a message first." };
  if (text.length > 4096) return { error: "WhatsApp messages can be at most 4096 characters." };
  try {
    // The key comes from the form, so a double-submit or retry sends the message once.
    await agent.reply(user.agentRef, conversationId, text, user.id, `${user.id}:${key}`);
  } catch (err) {
    // The agent records failed sends too, so refresh the transcript to show it.
    revalidatePath(`/inbox/${conversationId}`);
    return { error: err instanceof AgentApiError ? err.message : "Could not send the message." };
  }
  await audit(user.tenantId, user.id, "conversation.reply", conversationId);
  revalidatePath(`/inbox/${conversationId}`);
  return { ok: true, sentAt: Date.now() };
}

export async function returnToBot(conversationId: string, _state: ActionState): Promise<ActionState> {
  const user = await requireUser();
  if (!canReply(user)) return { error: "Your role can view conversations but not change them." };
  try {
    await agent.returnToBot(user.agentRef, conversationId, user.id);
  } catch (err) {
    return { error: err instanceof AgentApiError ? err.message : "Could not return the conversation." };
  }
  await audit(user.tenantId, user.id, "conversation.return_to_bot", conversationId);
  revalidatePath(`/inbox/${conversationId}`);
  revalidatePath("/inbox");
  return { ok: true };
}
