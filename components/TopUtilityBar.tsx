"use client";

import { useRef } from "react";
import type { Trip } from "@/lib/types";
import { Icon } from "./Icon";

export type TopUtilityBarProps = {
  trips: Trip[];
  activeTripId: string;
  isEditor: boolean;
  chatOpen: boolean;
  canDelete?: boolean;
  busy?: boolean;
  onSelectTrip: (tripId: string) => void;
  onNewTrip: () => void;
  onEditTrip: () => void;
  onDuplicateTrip: () => void;
  onDeleteTrip: () => void;
  onShareTrip: () => void;
  onExportTrips: () => void;
  onImportTrips: (file: File) => void;
  onUndo: () => void;
  onUnlockClick: () => void;
  onLockClick: () => void;
  onToggleChat: () => void;
};

export function TopUtilityBar({
  trips,
  activeTripId,
  isEditor,
  chatOpen,
  canDelete,
  busy = false,
  onSelectTrip,
  onNewTrip,
  onEditTrip,
  onDuplicateTrip,
  onDeleteTrip,
  onShareTrip,
  onExportTrips,
  onImportTrips,
  onUndo,
  onUnlockClick,
  onLockClick,
  onToggleChat,
}: TopUtilityBarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const deleteAllowed = canDelete ?? trips.length > 1;

  return (
    <div className="utility-bar">
      <div className="utility-bar__inner">
        <div className="utility-bar__left">
          <nav className="utility-bar__trips" aria-label="여행 전환">
            {trips.map((trip) => {
              const isActive = trip.id === activeTripId;
              return (
                <button
                  key={trip.id}
                  type="button"
                  className={`trip-pill${isActive ? " is-active" : ""}`}
                  aria-pressed={isActive}
                  onClick={() => onSelectTrip(trip.id)}
                >
                  {trip.title}
                </button>
              );
            })}
            {isEditor ? (
              <button
                type="button"
                className="trip-pill trip-pill--add"
                disabled={busy}
                onClick={onNewTrip}
              >
                + 새 여행
              </button>
            ) : null}
          </nav>
        </div>

        <div className="utility-bar__right">
          {isEditor ? (
            <div className="utility-bar__tools" role="group" aria-label="여행 도구">
              <button type="button" className="tool-button" disabled={busy} onClick={onEditTrip}>
                편집
              </button>
              <button type="button" className="tool-button" disabled={busy} onClick={onDuplicateTrip}>
                복제
              </button>
              <button
                type="button"
                className="tool-button is-danger"
                disabled={busy || !deleteAllowed}
                title={deleteAllowed ? "현재 여행 삭제" : "마지막 여행은 삭제할 수 없습니다"}
                onClick={onDeleteTrip}
              >
                삭제
              </button>
              <button type="button" className="tool-button" disabled={busy} onClick={onShareTrip}>
                공유
              </button>
              <button type="button" className="tool-button" disabled={busy} onClick={onExportTrips}>
                내보내기
              </button>
              <button
                type="button"
                className="tool-button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
              >
                불러오기
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                hidden
                aria-hidden="true"
                tabIndex={-1}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) onImportTrips(file);
                }}
              />
              <button type="button" className="tool-button" disabled={busy} onClick={onUndo}>
                되돌리기
              </button>
            </div>
          ) : null}

          <div className="utility-bar__auth">
            {isEditor ? (
              <button
                type="button"
                className="tool-button is-active"
                disabled={busy}
                onClick={onLockClick}
                title="클릭하면 읽기 전용으로 잠급니다"
              >
                <span aria-hidden="true">🔓</span> 편집 중
              </button>
            ) : (
              <button
                type="button"
                className="tool-button"
                disabled={busy}
                onClick={onUnlockClick}
              >
                <span aria-hidden="true">🔒</span> 편집 모드
              </button>
            )}
            <button
              type="button"
              className={`tool-button${chatOpen ? " is-primary" : ""}`}
              aria-pressed={chatOpen}
              onClick={onToggleChat}
            >
              <Icon name="sparkles" size={15} />
              AI 채팅
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
