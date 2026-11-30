"use client";

import { useEffect, useState } from "react";
import { relativeTime } from "@/lib/format";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { ShareListSkeleton } from "./PageSkeleton";

export type ShareLinkItem = {
  token: string;
  createdAt: string;
  revokedAt: string | null;
};

export type ShareModalProps = {
  open: boolean;
  tripId: string;
  tripTitle: string;
  onClose: () => void;
};

export function ShareModal({ open, tripId, tripTitle, onClose }: ShareModalProps) {
  const [links, setLinks] = useState<ShareLinkItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [revokingToken, setRevokingToken] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !tripId) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    setCopiedToken(null);

    fetch(`/api/trips/${encodeURIComponent(tripId)}/share`)
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as
          | { links?: ShareLinkItem[]; error?: string }
          | null;
        if (!res.ok) {
          throw new Error(data?.error || "공유 링크 목록을 불러오지 못했습니다.");
        }
        return data?.links ?? [];
      })
      .then((items) => {
        if (!cancelled) setLinks(items);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "공유 링크 목록을 불러오지 못했습니다.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, tripId]);

  async function handleCreate() {
    setError("");
    setCreating(true);
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}/share`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => null)) as
        | { link?: { token: string; createdAt: string }; error?: string }
        | null;
      if (!res.ok || !data?.link) {
        throw new Error(data?.error || "공유 링크를 생성하지 못했습니다.");
      }
      const created: ShareLinkItem = {
        token: data.link.token,
        createdAt: data.link.createdAt,
        revokedAt: null,
      };
      setLinks((prev) => [created, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "공유 링크를 생성하지 못했습니다.");
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(token: string) {
    setError("");
    setRevokingToken(token);
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}/share`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        throw new Error(data?.error || "공유 링크를 폐기하지 못했습니다.");
      }
      const revokedAt = new Date().toISOString();
      setLinks((prev) =>
        prev.map((item) => (item.token === token ? { ...item, revokedAt } : item)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "공유 링크를 폐기하지 못했습니다.");
    } finally {
      setRevokingToken(null);
    }
  }

  async function handleCopy(token: string) {
    const sharePath = `/share/${token}`;
    const fullUrl =
      typeof window !== "undefined" ? `${window.location.origin}${sharePath}` : sharePath;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(fullUrl);
      setCopiedToken(token);
      window.setTimeout(() => {
        setCopiedToken((prev) => (prev === token ? null : prev));
      }, 2000);
    } catch {
      setError("클립보드에 복사하지 못했습니다. 링크를 직접 선택해 복사해 주세요.");
    }
  }

  return (
    <Modal
      open={open}
      title={`${tripTitle} · 공유 링크`}
      onClose={onClose}
      footer={
        <div className="modal-footer__end">
          <button type="button" className="btn" onClick={onClose}>
            닫기
          </button>
        </div>
      }
    >
      <div className="share-create-row">
        <p className="form-hint">
          링크가 있는 사람은 비밀번호 없이 이 여행을 읽기 전용으로 볼 수 있습니다.
        </p>
        <button
          type="button"
          className="btn btn--primary"
          disabled={creating}
          onClick={handleCreate}
        >
          <Icon name="plus" size={14} />
          {creating ? "생성 중..." : "새 공유 링크 만들기"}
        </button>
      </div>

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <ShareListSkeleton />
      ) : links.length === 0 ? (
        <p className="empty-state">아직 생성된 공유 링크가 없습니다.</p>
      ) : (
        <div className="share-list">
          {links.map((link) => {
            const isRevoked = Boolean(link.revokedAt);
            const sharePath = `/share/${link.token}`;
            const isCopied = copiedToken === link.token;
            return (
              <div
                key={link.token}
                className={`share-item${isRevoked ? " is-revoked" : ""}`}
              >
                <div className="share-item__info">
                  <span className="share-item__url" title={sharePath}>
                    {sharePath}
                  </span>
                  <div className="share-item__meta">
                    <span className={`share-badge ${isRevoked ? "is-revoked" : "is-active"}`}>
                      {isRevoked ? "폐기됨" : "활성"}
                    </span>
                    <span>{relativeTime(link.createdAt) || link.createdAt}</span>
                  </div>
                </div>
                <div className="share-item__actions">
                  {!isRevoked ? (
                    <>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => handleCopy(link.token)}
                      >
                        <Icon name={isCopied ? "check" : "copy"} size={14} />
                        {isCopied ? "복사됨" : "복사"}
                      </button>
                      <button
                        type="button"
                        className="btn btn--danger"
                        disabled={revokingToken === link.token}
                        onClick={() => handleRevoke(link.token)}
                      >
                        {revokingToken === link.token ? "처리 중..." : "폐기"}
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
