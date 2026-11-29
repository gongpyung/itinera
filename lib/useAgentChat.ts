"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { newId } from "@/lib/ids";
import type {
  AgentStep,
  ChatMessage,
  ClarificationRequest,
  PatchProposal,
  PlaceCard,
  SourceRef,
} from "@/lib/types";

export type SseEvent = {
  event: string;
  data: unknown;
};

/** Parses buffered SSE frames, returning complete events and any trailing incomplete text. */
export function parseSseBuffer(buffer: string): { events: SseEvent[]; rest: string } {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const blocks = normalized.split("\n\n");
  const rest = blocks.pop() ?? "";
  const events: SseEvent[] = [];

  for (const block of blocks) {
    if (!block.trim()) continue;
    let event = "message";
    const dataLines: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith(":")) continue;
      if (line.startsWith("event:")) {
        event = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) continue;
    const rawData = dataLines.join("\n");
    let parsed: unknown = rawData;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      // Leave non-JSON payload as raw string.
    }
    events.push({ event, data: parsed });
  }

  return { events, rest };
}

export function upsertStep(steps: AgentStep[] | undefined, incoming: AgentStep): AgentStep[] {
  const base =
    incoming.id !== "client-analyze" && steps
      ? steps.filter((s) => s.id !== "client-analyze")
      : steps
        ? [...steps]
        : [];
  const idx = base.findIndex((s) => s.id === incoming.id);
  if (idx >= 0) {
    base[idx] = incoming;
  } else {
    base.push(incoming);
  }
  return base;
}

function hasAssistantContent(msg: ChatMessage): boolean {
  return Boolean(
    msg.content ||
      msg.steps?.length ||
      msg.sources?.length ||
      msg.places?.length ||
      msg.clarification ||
      msg.proposal ||
      msg.warnings?.length,
  );
}

/** Error thrown when a chat mutation receives HTTP 401 after notifying onUnauthorized. */
export class ChatUnauthorizedError extends Error {}

/** Marks any running steps on assistantId as skipped and drops empty assistant placeholders. */
export function finalizePendingSteps(messages: ChatMessage[], assistantId: string): ChatMessage[] {
  return messages
    .map((m) => {
      if (m.id !== assistantId || !m.steps?.some((s) => s.status === "running")) {
        return m;
      }
      return {
        ...m,
        steps: m.steps.map((s) =>
          s.status === "running" ? { ...s, status: "skipped" as const } : s,
        ),
      };
    })
    .filter((m) => m.id !== assistantId || hasAssistantContent(m));
}

async function readChatActionError(
  res: Response,
  fallback: string,
  onUnauthorized?: () => void,
): Promise<Error> {
  const data = (await res.json().catch(() => null)) as { error?: string } | null;
  const message = data?.error || fallback;
  if (res.status === 401) {
    onUnauthorized?.();
    return new ChatUnauthorizedError(message);
  }
  return new Error(message);
}

export function useAgentChat({
  tripId,
  isEditor,
  onUnauthorized,
}: {
  tripId: string;
  isEditor: boolean;
  onUnauthorized?: () => void;
}) {
  const [messagesByTrip, setMessagesByTrip] = useState<Record<string, ChatMessage[]>>({});
  const [loadingByTrip, setLoadingByTrip] = useState<Record<string, boolean>>({});
  const [streamingMsgIdByTrip, setStreamingMsgIdByTrip] = useState<Record<string, string | null>>({});
  const [errorByTrip, setErrorByTrip] = useState<Record<string, string>>({});

  const loadedTripsRef = useRef<Set<string>>(new Set());
  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const streamingRef = useRef<Record<string, string | null>>({});
  streamingRef.current = streamingMsgIdByTrip;
  const onUnauthorizedRef = useRef(onUnauthorized);
  onUnauthorizedRef.current = onUnauthorized;

  useEffect(() => {
    if (isEditor) return;
    for (const controller of controllersRef.current.values()) {
      controller.abort();
    }
    controllersRef.current.clear();
    loadedTripsRef.current.clear();
    setMessagesByTrip({});
    setLoadingByTrip({});
    setStreamingMsgIdByTrip({});
    setErrorByTrip({});
  }, [isEditor]);

  useEffect(() => {
    if (!isEditor || !tripId) return;
    if (loadedTripsRef.current.has(tripId)) return;

    let cancelled = false;
    const targetTripId = tripId;
    setLoadingByTrip((prev) => ({ ...prev, [targetTripId]: true }));

    fetch(`/api/trips/${encodeURIComponent(targetTripId)}/chat`, { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as
          | { messages?: ChatMessage[]; error?: string }
          | null;
        if (!res.ok) {
          if (res.status === 401) {
            onUnauthorizedRef.current?.();
          }
          throw new Error(data?.error || "대화 내역을 불러오지 못했습니다.");
        }
        return data?.messages ?? [];
      })
      .then((loaded) => {
        if (cancelled) return;
        loadedTripsRef.current.add(targetTripId);
        // Never overwrite an active or already-updated local conversation for this trip.
        if (streamingRef.current[targetTripId]) return;
        setMessagesByTrip((prev) =>
          prev[targetTripId] !== undefined ? prev : { ...prev, [targetTripId]: loaded },
        );
        setErrorByTrip((prev) => ({ ...prev, [targetTripId]: "" }));
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorByTrip((prev) => ({
          ...prev,
          [targetTripId]:
            err instanceof Error ? err.message : "대화 내역을 불러오지 못했습니다.",
        }));
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingByTrip((prev) => ({ ...prev, [targetTripId]: false }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isEditor, tripId]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!isEditor || !tripId || !text) return;
      if (streamingRef.current[tripId]) return;

      const targetTripId = tripId;
      const now = new Date().toISOString();
      const userMsg: ChatMessage = {
        id: newId("msg"),
        role: "user",
        content: text,
        createdAt: now,
      };
      let assistantId = newId("msg");
      const assistantPlaceholder: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        steps: [
          {
            id: "client-analyze",
            tool: "analyze",
            label: "질문을 분석하고 있어요",
            status: "running",
          },
        ],
        createdAt: now,
      };

      const controller = new AbortController();
      controllersRef.current.set(targetTripId, controller);

      setErrorByTrip((prev) => ({ ...prev, [targetTripId]: "" }));
      setStreamingMsgIdByTrip((prev) => ({ ...prev, [targetTripId]: assistantId }));
      setMessagesByTrip((prev) => ({
        ...prev,
        [targetTripId]: [...(prev[targetTripId] ?? []), userMsg, assistantPlaceholder],
      }));

      const patchAssistant = (updater: (msg: ChatMessage) => ChatMessage) => {
        setMessagesByTrip((prev) => {
          const list = prev[targetTripId];
          if (!list) return prev;
          return {
            ...prev,
            [targetTripId]: list.map((m) => (m.id === assistantId ? updater(m) : m)),
          };
        });
      };

      const finalizeAssistantMessage = () => {
        setMessagesByTrip((prev) => {
          const list = prev[targetTripId];
          if (!list) return prev;
          return {
            ...prev,
            [targetTripId]: finalizePendingSteps(list, assistantId),
          };
        });
      };

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tripId: targetTripId, message: text }),
          signal: controller.signal,
        });

        if (!res.ok) {
          throw await readChatActionError(
            res,
            "AI 에이전트 요청을 처리하지 못했습니다.",
            onUnauthorizedRef.current,
          );
        }

        if (!res.body) {
          throw new Error("스트리밍 응답을 받지 못했습니다.");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";
        let doneReceived = false;

        const handleSseEvent = ({ event, data }: SseEvent) => {
          if (!data || typeof data !== "object") return;
          const payload = data as Record<string, unknown>;

          switch (event) {
            case "step": {
              const step = payload as unknown as AgentStep;
              if (step.id && step.label) {
                patchAssistant((m) => ({ ...m, steps: upsertStep(m.steps, step) }));
              }
              break;
            }
            case "delta": {
              if (typeof payload.text === "string" && payload.text) {
                const delta = payload.text;
                patchAssistant((m) => ({
                  ...m,
                  steps: m.steps?.map((s) =>
                    s.id === "client-analyze" && s.status === "running"
                      ? { ...s, label: "질문 분석 완료", status: "done" as const }
                      : s,
                  ),
                  content: `${m.content}${delta}`,
                }));
              }
              break;
            }
            case "sources": {
              if (Array.isArray(payload.sources)) {
                const sources = payload.sources as SourceRef[];
                patchAssistant((m) => ({ ...m, sources }));
              }
              break;
            }
            case "places": {
              if (Array.isArray(payload.places)) {
                const places = payload.places as PlaceCard[];
                patchAssistant((m) => ({ ...m, places }));
              }
              break;
            }
            case "clarification": {
              const clarification = payload.clarification as ClarificationRequest | undefined;
              const nextId =
                typeof payload.messageId === "string" && payload.messageId
                  ? payload.messageId
                  : assistantId;
              const prevId = assistantId;
              assistantId = nextId;
              setMessagesByTrip((prev) => ({
                ...prev,
                [targetTripId]: (prev[targetTripId] ?? []).map((m) =>
                  m.id === prevId
                    ? { ...m, id: nextId, clarification }
                    : m,
                ),
              }));
              setStreamingMsgIdByTrip((prev) => ({ ...prev, [targetTripId]: nextId }));
              break;
            }
            case "proposal": {
              const proposal = payload.proposal as PatchProposal | undefined;
              const warnings = Array.isArray(payload.warnings)
                ? (payload.warnings as string[])
                : undefined;
              const nextId =
                typeof payload.messageId === "string" && payload.messageId
                  ? payload.messageId
                  : assistantId;
              const prevId = assistantId;
              assistantId = nextId;
              setMessagesByTrip((prev) => ({
                ...prev,
                [targetTripId]: (prev[targetTripId] ?? []).map((m) =>
                  m.id === prevId
                    ? { ...m, id: nextId, proposal, warnings }
                    : m,
                ),
              }));
              setStreamingMsgIdByTrip((prev) => ({ ...prev, [targetTripId]: nextId }));
              break;
            }
            case "done": {
              doneReceived = true;
              patchAssistant((m) =>
                m.steps?.some((s) => s.id === "client-analyze" && s.status === "running")
                  ? {
                      ...m,
                      steps: m.steps.map((s) =>
                        s.id === "client-analyze" && s.status === "running"
                          ? { ...s, label: "질문 분석 완료", status: "done" as const }
                          : s,
                      ),
                    }
                  : m,
              );
              const finalId =
                typeof payload.messageId === "string" && payload.messageId
                  ? payload.messageId
                  : assistantId;
              if (finalId !== assistantId) {
                const prevId = assistantId;
                assistantId = finalId;
                setMessagesByTrip((prev) => ({
                  ...prev,
                  [targetTripId]: (prev[targetTripId] ?? []).map((m) =>
                    m.id === prevId ? { ...m, id: finalId } : m,
                  ),
                }));
              }
              loadedTripsRef.current.add(targetTripId);
              break;
            }
            case "error": {
              const message =
                typeof payload.message === "string" && payload.message
                  ? payload.message
                  : "AI 에이전트 요청 중 오류가 발생했습니다.";
              setErrorByTrip((prev) => ({ ...prev, [targetTripId]: message }));
              finalizeAssistantMessage();
              break;
            }
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parsed = parseSseBuffer(buffer);
          buffer = parsed.rest;
          for (const evt of parsed.events) {
            handleSseEvent(evt);
          }
        }

        buffer += decoder.decode();
        if (buffer.trim()) {
          const parsed = parseSseBuffer(`${buffer}\n\n`);
          for (const evt of parsed.events) {
            handleSseEvent(evt);
          }
        }

        if (!doneReceived) {
          finalizeAssistantMessage();
        }

        // Fill fallback summary if backend ended without text delta (matches server fallback).
        setMessagesByTrip((prev) => ({
          ...prev,
          [targetTripId]: (prev[targetTripId] ?? []).map((m) => {
            if (m.id !== assistantId || m.content) return m;
            if (m.clarification?.question) return { ...m, content: m.clarification.question };
            if (m.proposal?.summary) return { ...m, content: m.proposal.summary };
            if (doneReceived && hasAssistantContent(m)) {
              return { ...m, content: "조사를 마쳤습니다. 아래 내용을 확인해 주세요." };
            }
            return m;
          }),
        }));
      } catch (err) {
        finalizeAssistantMessage();
        if ((err as { name?: string })?.name === "AbortError") {
          return;
        }
        setErrorByTrip((prev) => ({
          ...prev,
          [targetTripId]:
            err instanceof Error ? err.message : "AI 에이전트 요청 중 오류가 발생했습니다.",
        }));
      } finally {
        if (controllersRef.current.get(targetTripId) === controller) {
          controllersRef.current.delete(targetTripId);
        }
        setStreamingMsgIdByTrip((prev) => ({ ...prev, [targetTripId]: null }));
      }
    },
    [isEditor, tripId],
  );

  const dismissProposal = useCallback(
    async (messageId: string) => {
      if (!isEditor || !tripId) return;
      const targetTripId = tripId;
      try {
        const res = await fetch(`/api/trips/${encodeURIComponent(targetTripId)}/chat`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messageId, status: "dismissed" }),
        });
        if (!res.ok) {
          throw await readChatActionError(
            res,
            "제안 상태를 변경하지 못했습니다.",
            onUnauthorizedRef.current,
          );
        }
        setMessagesByTrip((prev) => ({
          ...prev,
          [targetTripId]: (prev[targetTripId] ?? []).map((m) =>
            m.id === messageId && m.proposal
              ? { ...m, proposal: { ...m.proposal, status: "dismissed" } }
              : m,
          ),
        }));
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "제안 상태를 변경하지 못했습니다.";
        setErrorByTrip((prev) => ({ ...prev, [targetTripId]: message }));
        throw err instanceof Error ? err : new Error(message);
      }
    },
    [isEditor, tripId],
  );

  const markProposalApplied = useCallback((targetTripId: string, messageId: string) => {
    setMessagesByTrip((prev) => ({
      ...prev,
      [targetTripId]: (prev[targetTripId] ?? []).map((m) =>
        m.id === messageId && m.proposal
          ? { ...m, proposal: { ...m.proposal, status: "applied" } }
          : m,
      ),
    }));
  }, []);

  const clear = useCallback(async () => {
    if (!isEditor || !tripId) return;
    const targetTripId = tripId;
    controllersRef.current.get(targetTripId)?.abort();
    controllersRef.current.delete(targetTripId);
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(targetTripId)}/chat`, {
        method: "DELETE",
      });
      if (!res.ok) {
        throw await readChatActionError(
          res,
          "대화 내역을 비우지 못했습니다.",
          onUnauthorizedRef.current,
        );
      }
      setMessagesByTrip((prev) => ({ ...prev, [targetTripId]: [] }));
      setErrorByTrip((prev) => ({ ...prev, [targetTripId]: "" }));
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "대화 내역을 비우지 못했습니다.";
      setErrorByTrip((prev) => ({ ...prev, [targetTripId]: message }));
      throw err instanceof Error ? err : new Error(message);
    }
  }, [isEditor, tripId]);

  const stopStreaming = useCallback(() => {
    if (!tripId) return;
    controllersRef.current.get(tripId)?.abort();
  }, [tripId]);

  const messages = tripId ? (messagesByTrip[tripId] ?? []) : [];
  const loading = tripId ? Boolean(loadingByTrip[tripId]) : false;
  const streamingMessageId = tripId ? (streamingMsgIdByTrip[tripId] ?? null) : null;
  const streaming = Boolean(streamingMessageId);
  const error = tripId ? (errorByTrip[tripId] ?? "") : "";

  return {
    messages,
    loading,
    streaming,
    streamingMessageId,
    error,
    sendMessage,
    stopStreaming,
    dismissProposal,
    markProposalApplied,
    clear,
  };
}
