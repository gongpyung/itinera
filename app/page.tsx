"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CategoryFilter, uniqueCategories } from "@/components/CategoryFilter";
import { ChatPanel } from "@/components/ChatPanel";
import { DayNav } from "@/components/DayNav";
import { ItineraryList } from "@/components/ItineraryList";
import { MapPanel } from "@/components/MapPanel";
import { Modal } from "@/components/Modal";
import { PasscodeModal } from "@/components/PasscodeModal";
import { ShareModal } from "@/components/ShareModal";
import { StopDialog, type StopFormValues } from "@/components/StopDialog";
import { TopUtilityBar } from "@/components/TopUtilityBar";
import { TripDialog, type TripFormValues } from "@/components/TripDialog";
import { TripHeader } from "@/components/TripHeader";
import { addDays, isIsoDate, monthDay, parseLocationHash, toIso } from "@/lib/format";
import { newId } from "@/lib/ids";
import { LABELS } from "@/lib/labels";
import type { PatchProposal, Stop, TravelMode, Trip } from "@/lib/types";
import { ChatUnauthorizedError, useAgentChat } from "@/lib/useAgentChat";
import { useTrips } from "@/lib/useTrips";

type StopDialogState =
  | { open: false }
  | { open: true; mode: "add"; dayId: string }
  | {
      open: true;
      mode: "edit";
      dayId: string;
      stop: Stop;
      stopIndex: number;
      totalStops: number;
    };

type ConfirmDialogState = {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => Promise<void> | void;
} | null;

type ToastState = {
  id: number;
  message: string;
  canUndo?: boolean;
} | null;

export default function HomePage() {
  const {
    trips,
    activeTripId,
    activeTrip,
    setActiveTripId,
    isEditor,
    loading,
    busy,
    error: tripsError,
    clearError,
    canUndo,
    refreshTrips,
    unlock,
    lock,
    markUnauthorized,
    createTrip,
    updateTripMeta,
    duplicateTrip,
    deleteTrip,
    importTrips,
    applyOps,
    undo,
    getVisited,
    toggleVisited,
  } = useTrips();

  const [activeDay, setActiveDay] = useState("all");
  const [activeCategories, setActiveCategories] = useState<Set<string>>(() => new Set());
  const [selectedStop, setSelectedStop] = useState<{ dayId: string; stopId: string } | null>(
    null,
  );
  const [inlineMapStop, setInlineMapStop] = useState<{ dayId: string; stopId: string } | null>(
    null,
  );
  const [flashingStopIds, setFlashingStopIds] = useState<string[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [passcodeOpen, setPasscodeOpen] = useState(false);
  const [pendingUnlockAction, setPendingUnlockAction] = useState<"openChat" | null>(null);
  const [tripDialog, setTripDialog] = useState<{
    open: boolean;
    mode: "create" | "edit";
  }>({ open: false, mode: "create" });
  const [stopDialog, setStopDialog] = useState<StopDialogState>({ open: false });
  const [shareOpen, setShareOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmDialogState>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [applyingProposalId, setApplyingProposalId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState>(null);
  const [hashReady, setHashReady] = useState(false);

  const hashInitializedRef = useRef(false);
  const flashTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, options?: { canUndo?: boolean }) => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      const id = Date.now();
      setToast({ id, message, canUndo: options?.canUndo });
      toastTimerRef.current = window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 4500);
    },
    [],
  );

  const handleChatUnauthorized = useCallback(() => {
    markUnauthorized();
    showToast("편집 세션이 만료되었습니다. 다시 잠금 해제해 주세요.");
  }, [markUnauthorized, showToast]);

  const chat = useAgentChat({
    tripId: activeTrip?.id ?? "",
    isEditor,
    onUnauthorized: handleChatUnauthorized,
  });

  const effectiveChatOpen = chatOpen && isEditor;

  useEffect(() => {
    if (!isEditor) {
      setChatOpen(false);
    }
  }, [isEditor]);

  const flashStops = useCallback((stopIds: string[]) => {
    if (stopIds.length === 0) return;
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    setFlashingStopIds(stopIds);
    flashTimerRef.current = window.setTimeout(() => {
      setFlashingStopIds([]);
    }, 1800);
  }, []);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = activeTrip?.theme || "airbnb";
  }, [activeTrip?.theme]);

  useEffect(() => {
    if (tripsError) {
      showToast(tripsError);
    }
  }, [tripsError, showToast]);

  const effectiveActiveDay = useMemo(() => {
    if (!activeTrip) return "all";
    if (activeDay !== "all" && activeTrip.days.some((day) => day.id === activeDay)) {
      return activeDay;
    }
    return "all";
  }, [activeTrip, activeDay]);

  const allCategories = useMemo(
    () => (activeTrip ? uniqueCategories(activeTrip.days) : []),
    [activeTrip],
  );

  const effectiveCategories = useMemo(() => {
    const valid = new Set(allCategories);
    const next = new Set<string>();
    for (const cat of activeCategories) {
      if (valid.has(cat)) next.add(cat);
    }
    return next;
  }, [allCategories, activeCategories]);

  const resolvedDay = useMemo(
    () => activeTrip?.days.find((day) => day.id === selectedStop?.dayId) ?? null,
    [activeTrip, selectedStop],
  );

  const resolvedStop = useMemo(
    () => resolvedDay?.stops.find((stop) => stop.id === selectedStop?.stopId) ?? null,
    [resolvedDay, selectedStop],
  );

  const resolvedInlineStop = useMemo(() => {
    if (!activeTrip || !inlineMapStop) return null;
    const day = activeTrip.days.find((d) => d.id === inlineMapStop.dayId);
    if (!day || !day.stops.some((s) => s.id === inlineMapStop.stopId)) return null;
    return inlineMapStop;
  }, [activeTrip, inlineMapStop]);

  const applyHash = useCallback(
    (rawHash: string, availableTrips: Trip[]) => {
      const parsed = parseLocationHash(rawHash);
      if (!parsed.tripId) return;
      const matchedTrip = availableTrips.find((t) => t.id === parsed.tripId);
      if (!matchedTrip) return;

      setActiveTripId(matchedTrip.id);
      if (parsed.dayId === "all" || !parsed.dayId) {
        setActiveDay("all");
        setSelectedStop(null);
        return;
      }

      const matchedDay = matchedTrip.days.find((d) => d.id === parsed.dayId);
      if (!matchedDay) {
        setActiveDay("all");
        setSelectedStop(null);
        return;
      }

      setActiveDay(matchedDay.id);
      if (parsed.stopId && matchedDay.stops.some((s) => s.id === parsed.stopId)) {
        setSelectedStop({ dayId: matchedDay.id, stopId: parsed.stopId });
      } else {
        setSelectedStop(null);
      }
    },
    [setActiveTripId],
  );

  useEffect(() => {
    if (loading || trips.length === 0 || hashInitializedRef.current) return;
    hashInitializedRef.current = true;
    applyHash(window.location.hash, trips);
    setHashReady(true);
  }, [loading, trips, applyHash]);

  useEffect(() => {
    if (!hashReady) return;
    const handleHashChange = () => {
      applyHash(window.location.hash, trips);
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, [hashReady, trips, applyHash]);

  useEffect(() => {
    if (!hashReady || !activeTrip) return;
    try {
      let nextHash = `#/${encodeURIComponent(activeTrip.id)}`;
      if (resolvedDay && resolvedStop) {
        nextHash += `/${encodeURIComponent(resolvedDay.id)}/${encodeURIComponent(resolvedStop.id)}`;
      } else if (effectiveActiveDay !== "all") {
        nextHash += `/${encodeURIComponent(effectiveActiveDay)}`;
      }
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, "", nextHash);
      }
    } catch {
      // Ignore history restrictions in embedded/sandboxed contexts.
    }
  }, [hashReady, activeTrip, effectiveActiveDay, resolvedDay, resolvedStop]);

  function handleSelectTrip(tripId: string) {
    setActiveTripId(tripId);
    setActiveDay("all");
    setActiveCategories(new Set());
    setSelectedStop(null);
    setInlineMapStop(null);
    setToast(null);
  }

  function handleSelectDay(dayId: string) {
    setActiveDay(dayId);
    if (dayId !== "all" && resolvedDay && resolvedDay.id !== dayId) {
      setSelectedStop(null);
    }
    setInlineMapStop(null);
  }

  function handleToggleCategory(category: string) {
    setActiveCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  }

  function handleSelectStop(dayId: string, stopId: string) {
    setSelectedStop({ dayId, stopId });
    setInlineMapStop({ dayId, stopId });
  }

  async function handleUnlock(passcode: string) {
    const result = await unlock(passcode);
    if (result.ok) {
      if (pendingUnlockAction === "openChat") {
        setChatOpen(true);
      }
      setPendingUnlockAction(null);
      showToast("편집 모드가 잠금 해제되었습니다.");
    }
    return result;
  }

  async function handleLock() {
    await lock();
    setChatOpen(false);
    showToast("읽기 전용 모드로 잠갔습니다.");
  }

  function handleToggleChat() {
    if (!isEditor) {
      setPendingUnlockAction("openChat");
      setPasscodeOpen(true);
      return;
    }
    setChatOpen((prev) => !prev);
  }

  function handleOpenChatFromFab() {
    if (!isEditor) {
      setPendingUnlockAction("openChat");
      setPasscodeOpen(true);
      return;
    }
    setChatOpen(true);
  }

  async function handleUndo() {
    if (!activeTrip) return;
    try {
      const result = await undo(activeTrip.id);
      flashStops(result.touchedStopIds);
      showToast(`‘${result.label}’ 작업을 되돌렸습니다.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "되돌릴 변경 이력이 없습니다.");
    }
  }

  async function handleCreateTrip(values: TripFormValues) {
    const created = await createTrip(values);
    setActiveDay("all");
    setActiveCategories(new Set());
    setSelectedStop(null);
    setInlineMapStop(null);
    showToast(`‘${created.title}’ 여행을 만들었습니다.`);
  }

  async function handleUpdateTrip(values: TripFormValues) {
    if (!activeTrip) return;
    await updateTripMeta(activeTrip.id, values);
    showToast("여행 정보를 저장했습니다.", { canUndo: true });
  }

  async function handleDuplicateTrip() {
    if (!activeTrip) return;
    try {
      const created = await duplicateTrip(activeTrip.id);
      setActiveDay("all");
      setActiveCategories(new Set());
      setSelectedStop(null);
      setInlineMapStop(null);
      showToast(`‘${created.title}’ 여행으로 복제했습니다.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "여행을 복제하지 못했습니다.");
    }
  }

  function requestDeleteTrip() {
    if (!activeTrip || trips.length <= 1) return;
    const targetTrip = activeTrip;
    setTripDialog((prev) => ({ ...prev, open: false }));
    setConfirmState({
      title: "여행 삭제",
      message: `‘${targetTrip.title}’ 여행을 삭제할까요? 일정과 AI 대화 내역이 함께 삭제됩니다.`,
      confirmLabel: "삭제",
      onConfirm: async () => {
        await deleteTrip(targetTrip.id);
        setActiveDay("all");
        setActiveCategories(new Set());
        setSelectedStop(null);
        setInlineMapStop(null);
        showToast(`‘${targetTrip.title}’ 여행을 삭제했습니다.`);
      },
    });
  }

  function handleExportTrips() {
    const payload = JSON.stringify(
      { exportedAt: new Date().toISOString(), trips },
      null,
      2,
    );
    const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `itinera-trips-${toIso(new Date())}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    showToast("여행 데이터를 JSON으로 내보냈습니다.");
  }

  async function handleImportTrips(file: File) {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const rawList = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === "object" && Array.isArray((parsed as { trips?: unknown[] }).trips)
          ? (parsed as { trips: unknown[] }).trips
          : parsed && typeof parsed === "object"
            ? [parsed]
            : [];
      if (rawList.length === 0) {
        showToast("가져올 수 있는 여행 데이터가 없습니다.");
        return;
      }
      const added = await importTrips(rawList);
      setActiveDay("all");
      setActiveCategories(new Set());
      setSelectedStop(null);
      setInlineMapStop(null);
      showToast(`${added.length}개 여행을 불러왔습니다.`);
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "JSON 파일을 읽지 못했습니다. 형식을 확인해 주세요.",
      );
    }
  }

  async function handleAddDay() {
    if (!activeTrip) return;
    const lastDate = activeTrip.days[activeTrip.days.length - 1]?.date;
    const nextDate =
      lastDate && isIsoDate(lastDate) ? addDays(lastDate, 1) : toIso(new Date());
    try {
      const result = await applyOps(
        activeTrip.id,
        [
          {
            op: "add_day",
            day: {
              id: newId("day"),
              date: nextDate,
              title: `${monthDay(nextDate)} 일정`,
              summary: "",
              travelMode: "walking",
              stops: [],
            },
          },
        ],
        { label: "일자 추가" },
      );
      const createdDay = result.trip.days[result.trip.days.length - 1];
      if (createdDay) setActiveDay(createdDay.id);
      showToast(`${monthDay(nextDate)} 일차를 추가했습니다.`, { canUndo: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "일차를 추가하지 못했습니다.");
    }
  }

  function requestDeleteDay(dayId: string) {
    if (!activeTrip) return;
    if (activeTrip.days.length <= 1) {
      showToast("마지막 남은 날짜는 삭제할 수 없습니다.");
      return;
    }
    const dayIndex = activeTrip.days.findIndex((d) => d.id === dayId);
    const day = activeTrip.days[dayIndex];
    if (!day) return;

    setConfirmState({
      title: "일자 삭제",
      message: `${dayIndex + 1}일 (${monthDay(day.date)} ${day.title})을 삭제할까요? 포함된 장소 ${day.stops.length}개도 함께 삭제됩니다.`,
      confirmLabel: "삭제",
      onConfirm: async () => {
        await applyOps(activeTrip.id, [{ op: "delete_day", dayId }], {
          label: `${dayIndex + 1}일 삭제`,
        });
        showToast(`${dayIndex + 1}일 일정을 삭제했습니다.`, { canUndo: true });
      },
    });
  }

  async function handleChangeTravelMode(dayId: string, travelMode: TravelMode) {
    if (!activeTrip) return;
    try {
      await applyOps(
        activeTrip.id,
        [{ op: "set_travel_mode", dayId, travelMode }],
        { label: "이동 수단 변경" },
      );
      showToast("이동 수단을 변경했습니다.", { canUndo: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "이동 수단을 변경하지 못했습니다.");
    }
  }

  async function handleSaveStop(values: StopFormValues) {
    if (!activeTrip || !stopDialog.open) return;

    if (stopDialog.mode === "add") {
      const result = await applyOps(
        activeTrip.id,
        [
          {
            op: "add_stop",
            dayId: stopDialog.dayId,
            stop: { id: newId("stop"), ...values },
          },
        ],
        { label: `${values.name} 추가` },
      );
      flashStops(result.touchedStopIds);
      showToast(`‘${values.name}’ 장소를 추가했습니다.`, { canUndo: true });
      return;
    }

    const result = await applyOps(
      activeTrip.id,
      [
        {
          op: "update_stop",
          dayId: stopDialog.dayId,
          stopId: stopDialog.stop.id,
          patch: values,
        },
      ],
      { label: `${values.name} 수정` },
    );
    flashStops(result.touchedStopIds);
    showToast(`‘${values.name}’ 장소를 수정했습니다.`, { canUndo: true });
  }

  function requestDeleteStop() {
    if (!activeTrip || !stopDialog.open || stopDialog.mode !== "edit") return;
    const { dayId, stop } = stopDialog;
    setStopDialog({ open: false });
    setConfirmState({
      title: "장소 삭제",
      message: `‘${stop.name}’ 장소를 일정에서 삭제할까요?`,
      confirmLabel: "삭제",
      onConfirm: async () => {
        await applyOps(
          activeTrip.id,
          [{ op: "delete_stop", dayId, stopId: stop.id }],
          { label: `${stop.name} 삭제` },
        );
        showToast(`‘${stop.name}’ 장소를 삭제했습니다.`, { canUndo: true });
      },
    });
  }

  async function handleMoveStop(direction: "up" | "down") {
    if (!activeTrip || !stopDialog.open || stopDialog.mode !== "edit") return;
    const { dayId, stop, stopIndex } = stopDialog;
    const toIndex = direction === "up" ? stopIndex - 1 : stopIndex + 1;
    const result = await applyOps(
      activeTrip.id,
      [{ op: "move_stop", dayId, stopId: stop.id, toIndex }],
      { label: `${stop.name} 순서 이동` },
    );
    flashStops(result.touchedStopIds);
    showToast(`‘${stop.name}’ 순서를 옮겼습니다.`, { canUndo: true });
  }

  async function handleApplyProposal(messageId: string, proposal: PatchProposal) {
    if (!activeTrip) return;
    setApplyingProposalId(proposal.id);
    try {
      const result = await applyOps(activeTrip.id, proposal.ops, {
        label: proposal.summary,
        proposalMessageId: messageId,
      });
      chat.markProposalApplied(activeTrip.id, messageId);
      flashStops(result.touchedStopIds);
      const notice =
        result.warnings.length > 0
          ? `일정에 반영했습니다 (${result.warnings[0]})`
          : "AI 제안을 일정에 반영했습니다.";
      showToast(notice, { canUndo: result.applied > 0 });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "일정에 반영하지 못했습니다.");
    } finally {
      setApplyingProposalId(null);
    }
  }

  async function handleClearChat() {
    try {
      await chat.clear();
    } catch (err) {
      if (!(err instanceof ChatUnauthorizedError)) {
        showToast(err instanceof Error ? err.message : "대화 내역을 비우지 못했습니다.");
      }
    }
  }

  async function handleDismissProposal(messageId: string) {
    try {
      await chat.dismissProposal(messageId);
      showToast("제안을 건너뛰었습니다.");
    } catch (err) {
      if (!(err instanceof ChatUnauthorizedError)) {
        showToast(err instanceof Error ? err.message : "제안 상태를 변경하지 못했습니다.");
      }
    }
  }

  async function handleToggleVisited(dayId: string, stopId: string) {
    if (!activeTrip) return;
    try {
      await toggleVisited(activeTrip.id, dayId, stopId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "방문 체크를 저장하지 못했습니다.");
    }
  }

  async function handleConfirmSubmit() {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.onConfirm();
      setConfirmState(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "요청을 처리하지 못했습니다.");
    } finally {
      setConfirmBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="app-shell">
        <p className="empty-state">여행 일정을 불러오는 중...</p>
      </div>
    );
  }

  if (!activeTrip) {
    return (
      <div className="app-shell">
        <div className="empty-state">
          <p>{tripsError || "표시할 여행 일정이 없습니다."}</p>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              clearError();
              void refreshTrips();
            }}
          >
            다시 불러오기
          </button>
        </div>
      </div>
    );
  }

  const visitedList = getVisited(activeTrip);
  const stopDialogDayTitle =
    stopDialog.open
      ? activeTrip.days.find((d) => d.id === stopDialog.dayId)?.title
      : undefined;

  return (
    <>
      <div className={`app-shell${effectiveChatOpen ? " chat-open" : ""}`}>
        <TopUtilityBar
          trips={trips}
          activeTripId={activeTrip.id}
          isEditor={isEditor}
          chatOpen={effectiveChatOpen}
          canDelete={trips.length > 1}
          busy={busy}
          onSelectTrip={handleSelectTrip}
          onNewTrip={() => setTripDialog({ open: true, mode: "create" })}
          onEditTrip={() => setTripDialog({ open: true, mode: "edit" })}
          onDuplicateTrip={() => void handleDuplicateTrip()}
          onDeleteTrip={requestDeleteTrip}
          onShareTrip={() => setShareOpen(true)}
          onExportTrips={handleExportTrips}
          onImportTrips={(file) => void handleImportTrips(file)}
          onUndo={() => void handleUndo()}
          onUnlockClick={() => {
            setPendingUnlockAction(null);
            setPasscodeOpen(true);
          }}
          onLockClick={() => void handleLock()}
          onToggleChat={handleToggleChat}
        />

        <TripHeader trip={activeTrip} />

        <main className="planner">
          <DayNav
            days={activeTrip.days}
            activeDay={effectiveActiveDay}
            onSelectDay={handleSelectDay}
            isEditor={isEditor}
            onAddDay={() => void handleAddDay()}
          />

          <section className="itinerary" aria-label="세부 일정">
            <div className="section-heading">
              <div>
                <p className="eyebrow">{LABELS.itineraryEyebrow}</p>
                <h2>{LABELS.itineraryHeading}</h2>
              </div>
              <div className="section-heading__actions">
                {effectiveActiveDay !== "all" || effectiveCategories.size > 0 ? (
                  <button
                    type="button"
                    className="compact-link"
                    onClick={() => {
                      setActiveDay("all");
                      setActiveCategories(new Set());
                    }}
                  >
                    전체 보기
                  </button>
                ) : null}
                <button
                  type="button"
                  className="compact-link"
                  onClick={() => window.print()}
                >
                  인쇄
                </button>
              </div>
            </div>

            <CategoryFilter
              categories={allCategories}
              activeCategories={effectiveCategories}
              hidden={effectiveActiveDay !== "all"}
              onToggleCategory={handleToggleCategory}
            />

            <ItineraryList
              days={activeTrip.days}
              hotel={activeTrip.hotel}
              activeDay={effectiveActiveDay}
              activeCategories={effectiveCategories}
              selectedStop={
                resolvedDay && resolvedStop
                  ? { dayId: resolvedDay.id, stopId: resolvedStop.id }
                  : null
              }
              inlineMapStop={resolvedInlineStop}
              visited={visitedList}
              flashingStopIds={flashingStopIds}
              isEditor={isEditor}
              onSelectStop={handleSelectStop}
              onCloseInlineMap={() => setInlineMapStop(null)}
              onToggleVisited={(dayId, stopId) => void handleToggleVisited(dayId, stopId)}
              onAddStop={(dayId) => setStopDialog({ open: true, mode: "add", dayId })}
              onEditStop={(dayId, stop, stopIndex, totalStops) =>
                setStopDialog({
                  open: true,
                  mode: "edit",
                  dayId,
                  stop,
                  stopIndex,
                  totalStops,
                })
              }
              onChangeTravelMode={(dayId, mode) => void handleChangeTravelMode(dayId, mode)}
              onDeleteDay={requestDeleteDay}
            />
          </section>

          <MapPanel
            hotel={activeTrip.hotel}
            day={resolvedDay}
            stop={resolvedStop}
          />
        </main>
      </div>

      <ChatPanel
        open={effectiveChatOpen}
        trip={activeTrip}
        messages={chat.messages}
        loading={chat.loading}
        streaming={chat.streaming}
        streamingMessageId={chat.streamingMessageId}
        applyingProposalId={applyingProposalId}
        error={chat.error}
        onOpen={handleOpenChatFromFab}
        onClose={() => setChatOpen(false)}
        onSend={chat.sendMessage}
        onStop={chat.stopStreaming}
        onClear={handleClearChat}
        onApplyProposal={handleApplyProposal}
        onDismissProposal={handleDismissProposal}
        onUndo={canUndo ? handleUndo : undefined}
      />

      <PasscodeModal
        open={passcodeOpen}
        onClose={() => {
          setPasscodeOpen(false);
          setPendingUnlockAction(null);
        }}
        onUnlock={handleUnlock}
      />

      <TripDialog
        open={tripDialog.open}
        mode={tripDialog.mode}
        trip={tripDialog.mode === "edit" ? activeTrip : null}
        canDelete={trips.length > 1}
        busy={busy}
        onClose={() => setTripDialog((prev) => ({ ...prev, open: false }))}
        onCreate={handleCreateTrip}
        onUpdate={handleUpdateTrip}
        onDelete={requestDeleteTrip}
      />

      <StopDialog
        open={stopDialog.open}
        mode={stopDialog.open ? stopDialog.mode : "add"}
        dayTitle={stopDialogDayTitle}
        stop={stopDialog.open && stopDialog.mode === "edit" ? stopDialog.stop : null}
        stopIndex={stopDialog.open && stopDialog.mode === "edit" ? stopDialog.stopIndex : undefined}
        totalStops={stopDialog.open && stopDialog.mode === "edit" ? stopDialog.totalStops : undefined}
        busy={busy}
        onClose={() => setStopDialog({ open: false })}
        onSave={handleSaveStop}
        onDelete={stopDialog.open && stopDialog.mode === "edit" ? requestDeleteStop : undefined}
        onMove={stopDialog.open && stopDialog.mode === "edit" ? handleMoveStop : undefined}
      />

      <ShareModal
        open={shareOpen}
        tripId={activeTrip.id}
        tripTitle={activeTrip.title}
        onClose={() => setShareOpen(false)}
      />

      <Modal
        open={Boolean(confirmState)}
        title={confirmState?.title || "확인"}
        size="sm"
        onClose={() => {
          if (!confirmBusy) setConfirmState(null);
        }}
        footer={
          <div className="modal-footer__end">
            <button
              type="button"
              className="btn btn--ghost"
              disabled={confirmBusy}
              onClick={() => setConfirmState(null)}
            >
              취소
            </button>
            <button
              type="button"
              className="btn btn--danger"
              disabled={confirmBusy}
              onClick={() => void handleConfirmSubmit()}
            >
              {confirmBusy ? "처리 중..." : confirmState?.confirmLabel || "확인"}
            </button>
          </div>
        }
      >
        <p style={{ margin: 0 }}>{confirmState?.message}</p>
      </Modal>

      {toast ? (
        <div className="toast" role="status" aria-live="polite">
          <span>{toast.message}</span>
          {toast.canUndo && isEditor && canUndo ? (
            <button
              type="button"
              className="toast__action"
              onClick={() => {
                setToast(null);
                void handleUndo();
              }}
            >
              되돌리기
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
