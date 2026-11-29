"use client";

import { useState } from "react";
import { googleSearchUrl } from "@/lib/maps";
import type { PlaceCard, SourceRef } from "@/lib/types";
import { Icon } from "./Icon";

export type PlaceCardViewProps = {
  places?: PlaceCard[];
  sources?: SourceRef[];
};

const PROVIDER_LABELS: Record<SourceRef["provider"], string> = {
  naver: "Naver",
  google: "Google",
  places: "Places",
};

const WEEKDAYS_KO = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];
const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function safeExternalUrl(raw?: string): string {
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

function sourceHostname(raw: string): string {
  try {
    return new URL(raw).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function summarizeHours(hours?: string[]): string {
  if (!hours || hours.length === 0) return "";
  const day = new Date().getDay();
  const ko = WEEKDAYS_KO[day];
  const en = WEEKDAYS_EN[day];
  const todayLine = hours.find((line) => line.startsWith(ko) || line.startsWith(en));
  return todayLine ?? hours[0];
}

export function PlaceCardView({ places = [], sources = [] }: PlaceCardViewProps) {
  const [expanded, setExpanded] = useState(false);

  const uniquePlaces: PlaceCard[] = [];
  const seenPlaces = new Set<string>();
  for (const place of places) {
    const key = place.placeId || place.name.trim().toLowerCase();
    if (!key || seenPlaces.has(key)) continue;
    seenPlaces.add(key);
    uniquePlaces.push(place);
  }

  const validSources: Array<SourceRef & { safeUrl: string }> = [];
  const seenUrls = new Set<string>();
  for (const source of sources) {
    const safeUrl = safeExternalUrl(source.url);
    if (!safeUrl || seenUrls.has(safeUrl)) continue;
    seenUrls.add(safeUrl);
    validSources.push({ ...source, safeUrl });
  }

  if (uniquePlaces.length === 0 && validSources.length === 0) return null;

  const summaryParts: string[] = [];
  if (uniquePlaces.length > 0) summaryParts.push(`검증된 장소 ${uniquePlaces.length}곳`);
  if (validSources.length > 0) summaryParts.push(`출처 ${validSources.length}건`);
  const summaryLabel = summaryParts.join(" · ");

  return (
    <div className="refs-drawer">
      <button
        type="button"
        className="refs-drawer__toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
      >
        <span className="refs-drawer__toggle-left">
          <Icon name={uniquePlaces.length > 0 ? "mapPin" : "search"} size={14} />
          <span>{summaryLabel}</span>
        </span>
        <Icon name={expanded ? "chevronUp" : "chevronDown"} size={14} />
      </button>

      {expanded ? (
        <div className="refs-drawer__body">
          {uniquePlaces.length > 0 ? (
            <div className="place-list">
              {uniquePlaces.map((place, index) => {
                const mapsUrl =
                  safeExternalUrl(place.googleMapsUri) ||
                  googleSearchUrl(place.address ? `${place.name} ${place.address}` : place.name);
                const hoursSummary = summarizeHours(place.hours);

                return (
                  <div key={place.placeId || `${place.name}-${index}`} className="place-card">
                    <div className="place-card__header">
                      <div className="place-card__title-group">
                        <h4 className="place-card__title">{place.name}</h4>
                        {typeof place.rating === "number" ? (
                          <span className="place-card__rating">
                            ★ {place.rating.toFixed(1)}
                            {typeof place.userRatingCount === "number"
                              ? ` (${place.userRatingCount.toLocaleString("ko-KR")})`
                              : ""}
                          </span>
                        ) : null}
                      </div>
                      <a
                        className="place-card__map-link"
                        href={mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`${place.name} Google Maps에서 보기`}
                      >
                        <Icon name="externalLink" size={13} />
                        <span>지도</span>
                      </a>
                    </div>

                    {place.address ? (
                      <p className="place-card__meta">{place.address}</p>
                    ) : null}

                    {hoursSummary ? (
                      <p
                        className="place-card__meta place-card__hours"
                        title={place.hours?.join("\n")}
                      >
                        {hoursSummary}
                      </p>
                    ) : null}

                    {place.businessStatus && place.businessStatus !== "OPERATIONAL" ? (
                      <p className="place-card__meta">영업 상태: {place.businessStatus}</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}

          {validSources.length > 0 ? (
            <div className="source-strip" aria-label="참고 출처">
              {validSources.map((source, index) => {
                const host = sourceHostname(source.safeUrl);
                return (
                  <a
                    key={`${source.safeUrl}-${index}`}
                    className="source-card"
                    href={source.safeUrl}
                    target="_blank"
                    rel="noreferrer"
                    title={source.snippet || source.title}
                  >
                    <span className="source-card__provider">
                      <span className={`source-card__dot is-${source.provider}`} aria-hidden="true" />
                      <span>{PROVIDER_LABELS[source.provider]}</span>
                      {host ? <span className="source-card__host">· {host}</span> : null}
                    </span>
                    <span className="source-card__title">{source.title || host || source.safeUrl}</span>
                  </a>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
