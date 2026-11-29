"use client";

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

export function PlaceCardView({ places = [], sources = [] }: PlaceCardViewProps) {
  const validSources = sources
    .map((source) => ({
      ...source,
      safeUrl: safeExternalUrl(source.url),
    }))
    .filter((source) => Boolean(source.safeUrl));

  if (places.length === 0 && validSources.length === 0) return null;

  return (
    <>
      {places.map((place, index) => {
        const mapsUrl =
          safeExternalUrl(place.googleMapsUri) ||
          googleSearchUrl(place.address ? `${place.name} ${place.address}` : place.name);

        return (
          <div key={place.placeId || `${place.name}-${index}`} className="place-card">
            <div className="place-card__header">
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

            {place.address ? <p className="place-card__meta">{place.address}</p> : null}

            {place.hours && place.hours.length > 0 ? (
              <p className="place-card__meta">{place.hours.join(" · ")}</p>
            ) : null}

            {place.businessStatus && place.businessStatus !== "OPERATIONAL" ? (
              <p className="place-card__meta">영업 상태: {place.businessStatus}</p>
            ) : null}

            <div className="source-chips">
              <a
                className="source-chip"
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
              >
                <Icon name="externalLink" size={13} />
                <span>Google Maps</span>
              </a>
            </div>
          </div>
        );
      })}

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
    </>
  );
}
