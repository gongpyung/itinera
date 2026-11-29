"use client";

import { useEffect, type CSSProperties } from "react";
import { dateRange, safeHeroUrl } from "@/lib/format";
import { LABELS } from "@/lib/labels";
import type { Trip } from "@/lib/types";

export type TripHeaderProps = {
  trip: Trip;
};

export function TripHeader({ trip }: TripHeaderProps) {
  useEffect(() => {
    document.documentElement.dataset.theme = trip.theme || "airbnb";
    document.title = `${trip.title} — itinera`;
  }, [trip.theme, trip.title]);

  const heroUrl = safeHeroUrl(trip.heroImage);
  const totalStops = trip.days.reduce((sum, day) => sum + day.stops.length, 0);
  const fallbackEyebrow =
    trip.startDate && trip.endDate ? dateRange(trip.startDate, trip.endDate) : "";
  const eyebrowDates = trip.eyebrow || fallbackEyebrow;
  const eyebrowText =
    trip.destination && eyebrowDates
      ? `${trip.destination} · ${eyebrowDates}`
      : trip.destination || eyebrowDates;
  const hotelLabel = trip.hotel.displayName || trip.hotel.name;
  const summaryChips = [
    `${trip.days.length}일`,
    `${totalStops}장소`,
    LABELS.openInGoogleMaps,
  ];

  return (
    <header className="trip-header" aria-label="여행 개요">
      <div className="trip-header__content">
        <div className="trip-overview">
          {eyebrowText ? <p className="eyebrow">{eyebrowText}</p> : null}
          <h1>{trip.title}</h1>
          {hotelLabel ? (
            <p className="hotel">{`${LABELS.hotelPrefix}: ${hotelLabel}`}</p>
          ) : null}
          <div className="trip-search" role="group" aria-label="여행 요약">
            <span className="trip-search__mark" aria-hidden="true" />
            <div className="trip-summary">
              {summaryChips.map((chip) => (
                <span key={chip} className="trip-summary__chip">
                  {chip}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="hero-photo" aria-hidden="true">
          <div
            className="hero-media"
            style={
              {
                "--hero-image": heroUrl ? `url("${heroUrl}")` : "none",
              } as CSSProperties
            }
          />
        </div>
      </div>
    </header>
  );
}
