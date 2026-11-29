"use client";

import type { Day } from "@/lib/types";

export function uniqueCategories(days: Day[]): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const day of days) {
    for (const stop of day.stops) {
      if (stop.category && !seen.has(stop.category)) {
        seen.add(stop.category);
        list.push(stop.category);
      }
    }
  }
  return list;
}

export type CategoryFilterProps = {
  categories: string[];
  activeCategories: Set<string> | string[];
  hidden?: boolean;
  onToggleCategory: (category: string) => void;
};

export function CategoryFilter({
  categories,
  activeCategories,
  hidden = false,
  onToggleCategory,
}: CategoryFilterProps) {
  const activeSet =
    activeCategories instanceof Set ? activeCategories : new Set(activeCategories);

  return (
    <div
      className={`category-filter${hidden ? " is-hidden-by-day" : ""}`}
      role="group"
      aria-label="카테고리 필터"
    >
      {categories.map((category) => {
        const isActive = activeSet.has(category);
        return (
          <button
            key={category}
            type="button"
            className={`category-filter__chip${isActive ? " is-active" : ""}`}
            data-category={category}
            aria-pressed={isActive}
            onClick={() => onToggleCategory(category)}
          >
            {category}
          </button>
        );
      })}
    </div>
  );
}
