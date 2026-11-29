"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { Modal } from "./Modal";

export type PasscodeModalProps = {
  open: boolean;
  onClose: () => void;
  onUnlock: (passcode: string) => Promise<{ ok: boolean; error?: string } | void>;
};

export function PasscodeModal({ open, onClose, onUnlock }: PasscodeModalProps) {
  const formId = useId();
  const [passcode, setPasscode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setPasscode("");
    setError("");
    setSubmitting(false);
  }, [open]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!passcode) {
      setError("비밀번호를 입력해 주세요.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const result = await onUnlock(passcode);
      if (result && typeof result === "object" && "ok" in result && !result.ok) {
        setError(result.error || "편집 비밀번호가 맞지 않습니다.");
        return;
      }
      setPasscode("");
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "잠금 해제 중 오류가 발생했습니다.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      title="편집 모드 잠금 해제"
      size="sm"
      onClose={onClose}
      footer={
        <div className="modal-footer__end">
          <button
            type="button"
            className="btn btn--ghost"
            disabled={submitting}
            onClick={onClose}
          >
            취소
          </button>
          <button
            type="submit"
            form={formId}
            className="btn btn--primary"
            disabled={submitting}
          >
            {submitting ? "확인 중..." : "잠금 해제"}
          </button>
        </div>
      }
    >
      <form id={formId} className="form-grid" onSubmit={handleSubmit}>
        <p className="form-hint">
          일정 편집, 여행 생성·삭제, 공유 링크 관리 및 AI 채팅을 사용하려면 편집
          비밀번호를 입력해 주세요.
        </p>
        <div className="form-field">
          <label htmlFor={`${formId}-passcode`}>편집 비밀번호</label>
          <input
            id={`${formId}-passcode`}
            data-autofocus
            type="password"
            autoComplete="current-password"
            placeholder="비밀번호 입력"
            value={passcode}
            onChange={(event) => setPasscode(event.target.value)}
            disabled={submitting}
          />
        </div>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
