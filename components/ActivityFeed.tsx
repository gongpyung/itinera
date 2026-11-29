"use client";

import { useEffect, useRef, useState } from "react";
import type { AgentStep } from "@/lib/types";

export type ActivityFeedProps = {
  steps: AgentStep[];
  streaming?: boolean;
};

function stepStatusLabel(status: AgentStep["status"]): string {
  if (status === "done") return "✓";
  if (status === "skipped") return "건너뜀";
  return "진행 중";
}

export function ActivityFeed({ steps, streaming = false }: ActivityFeedProps) {
  const hasRunning = streaming || steps.some((step) => step.status === "running");
  const [expanded, setExpanded] = useState(hasRunning);
  const prevRunningRef = useRef(hasRunning);

  useEffect(() => {
    if (prevRunningRef.current !== hasRunning) {
      setExpanded(hasRunning);
      prevRunningRef.current = hasRunning;
    }
  }, [hasRunning]);

  if (steps.length === 0) return null;

  const summaryLabel = hasRunning
    ? `조사 진행 중 (${steps.length}단계)`
    : `조사 ${steps.length}단계 완료`;

  return (
    <div className="activity-feed">
      <button
        type="button"
        className="activity-feed__toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
      >
        <span>{summaryLabel}</span>
        <span aria-hidden="true">{expanded ? "▴" : "▾"}</span>
      </button>
      {expanded ? (
        <div className="activity-feed__list">
          {steps.map((step) => (
            <div key={step.id} className={`activity-step is-${step.status}`}>
              <span className="activity-step__dot" aria-hidden="true" />
              <span style={{ flex: 1, minWidth: 0 }}>{step.label}</span>
              <span className="activity-step__status">{stepStatusLabel(step.status)}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
