"use client";

import { useEffect, useRef } from "react";
import { LABELS } from "@/lib/labels";
import type { Day } from "@/lib/types";

export type DayNavProps = {
  days: Day[];
  activeDay: string;
  onSelectDay: (dayId: string) => void;
  isEditor?: boolean;
  onAddDay?: () => void;
};

export function DayNav({
  days,
  activeDay,
  onSelectDay,
  isEditor = false,
  onAddDay,
}: DayNavProps) {
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!window.matchMedia?.("(max-width: 720px)").matches) return;
    const activeBtn = navRef.current?.querySelector<HTMLElement>(".day-nav__button.is-active");
    if (!activeBtn) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    activeBtn.scrollIntoView?.({
      block: "nearest",
      inline: "center",
      behavior: reduced ? "auto" : "smooth",
    });
  }, [activeDay]);

  return (
    <aside ref={navRef} className="day-nav" aria-label="일자 선택">
      <button
        type="button"
        className={`day-nav__button${activeDay === "all" ? " is-active" : ""}`}
        data-day="all"
        aria-pressed={activeDay === "all"}
        onClick={() => onSelectDay("all")}
      >
        {LABELS.allDays}
      </button>
      {days.map((day, index) => {
        const isActive = activeDay === day.id;
        return (
          <button
            key={day.id}
            type="button"
            className={`day-nav__button${isActive ? " is-active" : ""}`}
            data-day={day.id}
            aria-pressed={isActive}
            onClick={() => onSelectDay(day.id)}
          >
            {index + 1}
            {LABELS.daySuffix}
          </button>
        );
      })}
      {isEditor && onAddDay ? (
        <button
          type="button"
          className="day-nav__button day-nav__add"
          aria-label="일자 추가"
          onClick={onAddDay}
        >
          + 일차
        </button>
      ) : null}
    </aside>
  );
}
