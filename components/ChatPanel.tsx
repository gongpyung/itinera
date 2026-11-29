"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { ChatMessage, PatchProposal, Trip } from "@/lib/types";
import { ActivityFeed } from "./ActivityFeed";
import { ClarificationCard } from "./ClarificationCard";
import { Icon } from "./Icon";
import { MarkdownContent } from "./MarkdownContent";
import { PlaceCardView } from "./PlaceCardView";
import { ProposalCard } from "./ProposalCard";

export type ChatPanelProps = {
  open: boolean;
  trip: Trip | null;
  messages: ChatMessage[];
  loading?: boolean;
  streaming?: boolean;
  streamingMessageId?: string | null;
  applyingProposalId?: string | null;
  error?: string;
  onOpen: () => void;
  onClose: () => void;
  onSend: (text: string) => Promise<void> | void;
  onStop?: () => void;
  onClear: () => Promise<void> | void;
  onApplyProposal: (messageId: string, proposal: PatchProposal) => Promise<void> | void;
  onDismissProposal: (messageId: string) => Promise<void> | void;
  onUndo?: () => Promise<void> | void;
};

const SUGGESTIONS = [
  "숙소 주변 현지인 맛집 찾아줘",
  "오늘 동선 효율적으로 다듬어줘",
  "비 오는 날 실내 대안 일정 추천해줘",
  "영업시간 확인해서 겹치는 일정 점검해줘",
];

export function ChatPanel({
  open,
  trip,
  messages,
  loading = false,
  streaming = false,
  streamingMessageId = null,
  applyingProposalId = null,
  error = "",
  onOpen,
  onClose,
  onSend,
  onStop,
  onClear,
  onApplyProposal,
  onDismissProposal,
  onUndo,
}: ChatPanelProps) {
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const wasOpenRef = useRef(open);
  const shouldAutoScrollRef = useRef(true);

  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = open;
    if (!open || wasOpen) return;

    shouldAutoScrollRef.current = true;
    const isCoarse =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(pointer: coarse)").matches);
    if (!isCoarse && inputRef.current && !inputRef.current.disabled) {
      inputRef.current.focus();
    } else {
      panelRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const mql = window.matchMedia?.("(max-width: 1279px)");
    const isDrawer = mql ? mql.matches : window.innerWidth < 1280;
    if (!isDrawer) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleMediaChange = (event: MediaQueryListEvent) => {
      if (!event.matches) {
        document.body.style.overflow = previousOverflow;
      } else {
        document.body.style.overflow = "hidden";
      }
    };

    mql?.addEventListener?.("change", handleMediaChange);
    return () => {
      mql?.removeEventListener?.("change", handleMediaChange);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input, open]);

  useEffect(() => {
    if (!open || !shouldAutoScrollRef.current) return;
    endRef.current?.scrollIntoView({ behavior: streaming ? "auto" : "smooth", block: "end" });
  }, [open, messages, streaming]);

  function handleMessagesScroll() {
    const el = messagesRef.current;
    if (!el) return;
    shouldAutoScrollRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 96;
  }

  function handleClose() {
    const active = document.activeElement;
    if (active instanceof HTMLElement && panelRef.current?.contains(active)) {
      active.blur();
    }
    onClose();
  }

  async function sendAndFollow(text: string) {
    shouldAutoScrollRef.current = true;
    await onSend(text);
  }

  async function submitText(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed || streaming) return;
    setInput("");
    await sendAndFollow(trimmed);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void submitText(input);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submitText(input);
    }
  }

  return (
    <>
      {open ? (
        <div
          className="chat-backdrop"
          aria-hidden="true"
          onClick={handleClose}
        />
      ) : null}

      <aside
        ref={panelRef}
        tabIndex={-1}
        className={`chat-panel${open ? " is-open" : ""}`}
        aria-label="AI 여행 어시스턴트"
        aria-hidden={!open}
        inert={!open}
        onKeyDown={(event) => {
          if (open && event.key === "Escape" && !event.nativeEvent.isComposing) {
            handleClose();
          }
        }}
      >
        <div className="chat-panel__header">
          <div>
            <h2 className="chat-panel__title">AI 어시스턴트</h2>
            <div className="chat-panel__caps" aria-label="연동 도구">
              <span className="chat-panel__cap">Naver</span>
              <span className="chat-panel__cap">Google</span>
              <span className="chat-panel__cap">Places</span>
            </div>
          </div>
          <div className="chat-panel__header-actions">
            <button
              type="button"
              className="chat-panel__icon-btn"
              disabled={streaming || messages.length === 0}
              onClick={() => void onClear()}
            >
              대화 지우기
            </button>
            <button
              type="button"
              className="chat-panel__icon-btn"
              onClick={handleClose}
            >
              패널 접기
            </button>
          </div>
        </div>

        <div
          ref={messagesRef}
          className="chat-panel__messages"
          onScroll={handleMessagesScroll}
        >
          {loading && messages.length === 0 ? (
            <p className="empty-state">대화 내역을 불러오는 중...</p>
          ) : messages.length === 0 ? (
            <div className="chat-panel__empty">
              <p style={{ margin: 0 }}>
                {trip ? `${trip.title}` : "현재 여행"} 일정을 기준으로 장소 조사와
                수정 제안을 만들어 드려요. 제안은 확인 후 버튼으로 직접 반영합니다.
              </p>
              <div className="chat-panel__suggestions">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    className="chat-suggestion"
                    disabled={streaming}
                    onClick={() => void sendAndFollow(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => {
              const isStreamingThis = streaming && message.id === streamingMessageId;
              const hasActiveStep = Boolean(
                message.steps?.some((step) => step.status === "running"),
              );
              const showTyping =
                message.role === "assistant" &&
                isStreamingThis &&
                !message.content &&
                !hasActiveStep;

              return (
                <div key={message.id} className={`chat-msg chat-msg--${message.role}`}>
                  {message.role === "assistant" && message.steps?.length ? (
                    <ActivityFeed
                      steps={message.steps}
                      streaming={isStreamingThis}
                      sourceCount={message.sources?.length ?? 0}
                    />
                  ) : null}

                  {showTyping ? (
                    <div className="chat-typing" role="status" aria-live="polite">
                      <span className="chat-typing__dots" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </span>
                      <span className="activity-feed__title is-shimmer">
                        답변을 정리하고 있어요
                      </span>
                    </div>
                  ) : null}

                  {message.content ? (
                    <div className="chat-msg__bubble">
                      {message.role === "assistant" ? (
                        <MarkdownContent content={message.content} streaming={isStreamingThis} />
                      ) : (
                        message.content
                      )}
                    </div>
                  ) : null}

                  {message.role === "assistant" &&
                  (message.places?.length || message.sources?.length) ? (
                    <PlaceCardView places={message.places} sources={message.sources} />
                  ) : null}

                  {message.role === "assistant" && message.clarification ? (
                    <ClarificationCard
                      clarification={message.clarification}
                      disabled={streaming}
                      onSelectOption={(answer) => void sendAndFollow(answer)}
                    />
                  ) : null}

                  {message.role === "assistant" && message.proposal ? (
                    <ProposalCard
                      proposal={message.proposal}
                      warnings={message.warnings}
                      trip={trip}
                      busy={applyingProposalId === message.proposal.id}
                      onApply={() => void onApplyProposal(message.id, message.proposal!)}
                      onDismiss={() => void onDismissProposal(message.id)}
                      onUndo={onUndo}
                    />
                  ) : message.role === "assistant" && message.warnings?.length ? (
                    message.warnings.map((warning, idx) => (
                      <p key={idx} className="form-hint">
                        ⚠ {warning}
                      </p>
                    ))
                  ) : null}
                </div>
              );
            })
          )}

          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}

          <div ref={endRef} />
        </div>

        <form className="chat-panel__form" onSubmit={handleSubmit}>
          <textarea
            ref={inputRef}
            className="chat-panel__input"
            rows={1}
            placeholder="장소 조사나 일정 수정을 요청해 보세요..."
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            disabled={streaming || !trip}
            aria-label="AI 채팅 메시지 입력"
          />
          {streaming && onStop ? (
            <button
              type="button"
              className="btn chat-stop-btn"
              onClick={onStop}
              aria-label="생성 중단"
              title="생성 중단"
            >
              <Icon name="stop" size={14} />
            </button>
          ) : (
            <button
              type="submit"
              className="btn btn--primary"
              disabled={!trip || !input.trim()}
              aria-label="전송"
            >
              <Icon name="send" size={16} />
            </button>
          )}
        </form>
      </aside>

      {!open ? (
        <button
          type="button"
          className="chat-fab"
          onClick={onOpen}
          aria-label="AI 채팅 열기"
        >
          <Icon name="sparkles" size={16} />
          <span>AI 채팅</span>
        </button>
      ) : null}
    </>
  );
}
