"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { ChatMessage, PatchProposal, Trip } from "@/lib/types";
import { ActivityFeed } from "./ActivityFeed";
import { ClarificationCard } from "./ClarificationCard";
import { Icon } from "./Icon";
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
  onClear,
  onApplyProposal,
  onDismissProposal,
  onUndo,
}: ChatPanelProps) {
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const wasOpenRef = useRef(open);

  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = open;
    if (!open || wasOpen) return;

    if (inputRef.current && !inputRef.current.disabled) {
      inputRef.current.focus();
    } else {
      panelRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [open, messages, streaming]);

  async function submitText(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed || streaming) return;
    setInput("");
    await onSend(trimmed);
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
          onClick={onClose}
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
            onClose();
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
              onClick={onClose}
            >
              패널 접기
            </button>
          </div>
        </div>

        <div className="chat-panel__messages">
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
                    onClick={() => void onSend(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => {
              const isStreamingThis = streaming && message.id === streamingMessageId;
              const showBubble = Boolean(message.content) || isStreamingThis;

              return (
                <div key={message.id} className={`chat-msg chat-msg--${message.role}`}>
                  {message.role === "assistant" && message.steps?.length ? (
                    <ActivityFeed steps={message.steps} streaming={isStreamingThis} />
                  ) : null}

                  {showBubble ? (
                    <div className="chat-msg__bubble">
                      {message.content || "조사하고 있어요..."}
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
                      onSelectOption={(answer) => void onSend(answer)}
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
          <button
            type="submit"
            className="btn btn--primary"
            disabled={streaming || !trip || !input.trim()}
            aria-label="전송"
          >
            <Icon name="send" size={16} />
          </button>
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
