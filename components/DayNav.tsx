"use client";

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
  return (
    <aside className="day-nav" aria-label="일자 선택">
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
