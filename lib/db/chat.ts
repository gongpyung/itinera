import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChatMessage, PatchProposal } from "../types";
import { getSupabaseAdmin } from "./client";

type ChatRow = {
  id: string;
  trip_id: string;
  role: "user" | "assistant";
  content: string;
  steps: ChatMessage["steps"];
  sources: ChatMessage["sources"];
  places: ChatMessage["places"];
  clarification: ChatMessage["clarification"] | null;
  proposal: ChatMessage["proposal"] | null;
  warnings: string[];
  created_at: string;
};

function rowToMessage(row: ChatRow): ChatMessage {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    steps: row.steps?.length ? row.steps : undefined,
    sources: row.sources?.length ? row.sources : undefined,
    places: row.places?.length ? row.places : undefined,
    clarification: row.clarification ?? undefined,
    proposal: row.proposal ?? undefined,
    warnings: row.warnings?.length ? row.warnings : undefined,
    createdAt: row.created_at,
  };
}

export function createChatRepo(db: SupabaseClient) {
  return {
    async listMessages(tripId: string): Promise<ChatMessage[]> {
      const { data, error } = await db
        .from("chat_messages")
        .select("*")
        .eq("trip_id", tripId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return ((data ?? []) as ChatRow[]).slice(-80).map(rowToMessage);
    },

    async appendMessage(tripId: string, message: ChatMessage): Promise<void> {
      const { error } = await db.from("chat_messages").insert({
        id: message.id,
        trip_id: tripId,
        role: message.role,
        content: message.content,
        steps: message.steps ?? [],
        sources: message.sources ?? [],
        places: message.places ?? [],
        clarification: message.clarification ?? null,
        proposal: message.proposal ?? null,
        warnings: message.warnings ?? [],
        created_at: message.createdAt,
      });
      if (error) throw error;
    },

    async updateProposalStatus(
      tripId: string,
      messageId: string,
      status: PatchProposal["status"],
    ): Promise<void> {
      const { data, error } = await db
        .from("chat_messages")
        .select("proposal")
        .eq("id", messageId)
        .eq("trip_id", tripId)
        .maybeSingle();
      if (error) throw error;
      if (!data?.proposal) return;
      const nextProposal = { ...(data.proposal as PatchProposal), status };
      const { error: updateErr } = await db
        .from("chat_messages")
        .update({ proposal: nextProposal })
        .eq("id", messageId)
        .eq("trip_id", tripId);
      if (updateErr) throw updateErr;
    },

    async clearMessages(tripId: string): Promise<void> {
      const { error } = await db.from("chat_messages").delete().eq("trip_id", tripId);
      if (error) throw error;
    },
  };
}

export function defaultChatRepo() {
  return createChatRepo(getSupabaseAdmin());
}
