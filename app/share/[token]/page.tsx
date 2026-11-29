"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CategoryFilter, uniqueCategories } from "@/components/CategoryFilter";
import { DayNav } from "@/components/DayNav";
import { ItineraryList } from "@/components/ItineraryList";
import { MapPanel } from "@/components/MapPanel";
import { TripHeader } from "@/components/TripHeader";
import { LABELS } from "@/lib/labels";
import type { Trip } from "@/lib/types";
import {
  readLocalVisited,
  visitedStopKey,
  writeLocalVisited,
} from "@/lib/useTrips";

export default function SharedTripPage() {
  const params = useParams<{ token: string }>();
  const token = typeof params?.token === "string" ? params.token : "";

  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeDay, setActiveDay] = useState("all");
  const [activeCategories, setActiveCategories] = useState<Set<string>>(() => new Set());
  const [selectedStop, setSelectedStop] = useState<{ dayId: string; stopId: string } | null>(
    null,
  );
  const [inlineMapStop, setInlineMapStop] = useState<{ dayId: string; stopId: string } | null>(
    null,
  );
  const [visited, setVisited] = useState<string[]>([]);

  useEffect(() => {
    if (!token) {
      setError("유효하지 않은 공유 링크입니다.");
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError("");

    fetch(`/api/share/${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as
          | { trip?: Trip; error?: string }
          | null;
        if (!res.ok || !data?.trip) {
          throw new Error(data?.error || "유효하지 않거나 만료된 공유 링크입니다.");
        }
        return data.trip;
      })
      .then((loaded) => {
        if (cancelled) return;
        setTrip(loaded);
        setVisited(readLocalVisited(loaded.id) ?? loaded.visited);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "공유 일정을 불러오지 못했습니다.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    document.documentElement.dataset.theme = trip?.theme || "airbnb";
  }, [trip?.theme]);

  const effectiveActiveDay = useMemo(() => {
    if (!trip) return "all";
    if (activeDay !== "all" && trip.days.some((d) => d.id === activeDay)) {
      return activeDay;
    }
    return "all";
  }, [trip, activeDay]);

  const allCategories = useMemo(
    () => (trip ? uniqueCategories(trip.days) : []),
    [trip],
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
    () => trip?.days.find((d) => d.id === selectedStop?.dayId) ?? null,
    [trip, selectedStop],
  );

  const resolvedStop = useMemo(
    () => resolvedDay?.stops.find((s) => s.id === selectedStop?.stopId) ?? null,
    [resolvedDay, selectedStop],
  );

  function handleToggleCategory(category: string) {
    setActiveCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  }

  function handleToggleVisited(dayId: string, stopId: string) {
    if (!trip) return;
    const key = visitedStopKey(dayId, stopId);
    setVisited((prev) => {
      const next = prev.includes(key)
        ? prev.filter((item) => item !== key)
        : [...prev, key];
      writeLocalVisited(trip.id, next);
      return next;
    });
  }

  if (loading) {
    return (
      <div className="app-shell">
        <p className="empty-state">공유된 여행 일정을 불러오는 중...</p>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="app-shell">
        <div className="empty-state" style={{ paddingTop: "64px" }}>
          <h1 style={{ fontSize: "1.5rem", maxWidth: "none", margin: "0 auto 12px" }}>
            공유 일정을 찾을 수 없습니다
          </h1>
          <p>{error || "만료되었거나 취소된 공유 링크일 수 있습니다."}</p>
          <Link href="/" className="btn btn--primary" style={{ marginTop: "12px" }}>
            내 여행으로 돌아가기
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <TripHeader trip={trip} />

      <main className="planner">
        <DayNav
          days={trip.days}
          activeDay={effectiveActiveDay}
          onSelectDay={(dayId) => {
            setActiveDay(dayId);
            if (dayId !== "all" && resolvedDay && resolvedDay.id !== dayId) {
              setSelectedStop(null);
            }
            setInlineMapStop(null);
          }}
        />

        <section className="itinerary" aria-label="공유 세부 일정">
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
            days={trip.days}
            hotel={trip.hotel}
            activeDay={effectiveActiveDay}
            activeCategories={effectiveCategories}
            selectedStop={
              resolvedDay && resolvedStop
                ? { dayId: resolvedDay.id, stopId: resolvedStop.id }
                : null
            }
            inlineMapStop={inlineMapStop}
            visited={visited}
            isEditor={false}
            onSelectStop={(dayId, stopId) => {
              setSelectedStop({ dayId, stopId });
              setInlineMapStop({ dayId, stopId });
            }}
            onCloseInlineMap={() => setInlineMapStop(null)}
            onToggleVisited={handleToggleVisited}
          />
        </section>

        <MapPanel hotel={trip.hotel} day={resolvedDay} stop={resolvedStop} />
      </main>
    </div>
  );
}
