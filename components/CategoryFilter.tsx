"use client";

import { LABELS } from "@/lib/labels";
import type { Day } from "@/lib/types";

export type DayChipsProps = {
  days: Day[];
  activeDay: string;
  onSelectDay: (dayId: string) => void;
};

export function DayChips({ days, activeDay, onSelectDay }: DayChipsProps) {
  if (days.length === 0) return null;

  return (
    <div className="category-filter" role="group" aria-label="일자 바로가기">
      {days.map((day, index) => {
        const isActive = activeDay === day.id;
        return (
          <button
            key={day.id}
            type="button"
            className={`category-filter__chip${isActive ? " is-active" : ""}`}
            data-day-chip={day.id}
            aria-pressed={isActive}
            onClick={() => onSelectDay(isActive ? "all" : day.id)}
          >
            {index + 1}
            {LABELS.daySuffix}
          </button>
        );
      })}
    </div>
  );
}
