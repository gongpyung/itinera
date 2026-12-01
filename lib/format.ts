const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function toDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

export function toIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  const date = toDate(value);
  return !Number.isNaN(date.getTime()) && toIso(date) === value;
}

export function monthDay(iso: string): string {
  if (!isIsoDate(iso)) return iso;
  const date = toDate(iso);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

export function weekday(iso: string): string {
  if (!isIsoDate(iso)) return "";
  return WEEKDAYS[toDate(iso).getDay()];
}

export function dateRange(start: string, end: string): string {
  if (!isIsoDate(start) || !isIsoDate(end)) return "";
  const a = toDate(start);
  const b = toDate(end);
  const sameYear = a.getFullYear() === b.getFullYear();
  if (sameYear) {
    return `${a.getFullYear()}년 ${a.getMonth() + 1}월 ${a.getDate()}일 - ${b.getMonth() + 1}월 ${b.getDate()}일`;
  }
  return `${a.getFullYear()}년 ${a.getMonth() + 1}월 ${a.getDate()}일 - ${b.getFullYear()}년 ${b.getMonth() + 1}월 ${b.getDate()}일`;
}

export function tripDisplayTitle(trip: { id: string; title: string }): string {
  if (
    trip.id === "trip-sapporo" &&
    (trip.title === "삿포로 겨울 여행 ❄️" || trip.title === "🇯🇵 삿포로 26.12.17 - 26.12.20")
  ) {
    return "🇯🇵 삿포로";
  }
  if (trip.id === "trip-sydney" && trip.title === "콩부부 시드니 여행") {
    return "🇦🇺 시드니";
  }
  return trip.title;
}

export function tripEyebrowDates(trip: {
  eyebrow?: string;
  startDate?: string;
  endDate?: string;
}): string {
  const fallback = trip.startDate && trip.endDate ? dateRange(trip.startDate, trip.endDate) : "";
  const raw = trip.eyebrow || fallback;
  if (!raw) return "";
  if (!/\d{4}년/.test(raw) && /^\d{1,2}월\s*\d{1,2}일/.test(raw) && isIsoDate(trip.startDate)) {
    return `${trip.startDate.slice(0, 4)}년 ${raw}`;
  }
  return raw;
}

export function addDays(iso: string, days: number): string {
  const date = toDate(iso);
  date.setDate(date.getDate() + days);
  return toIso(date);
}

const kstDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function todayKstIso(now: Date = new Date()): string {
  const parts = kstDateFormatter.formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  return `${year}-${month}-${day}`;
}

export function tripEndDateIso(trip: {
  endDate?: string;
  startDate?: string;
  days?: Array<{ date?: string }>;
}): string {
  if (isIsoDate(trip.endDate)) return trip.endDate;
  let maxDay = "";
  for (const day of trip.days ?? []) {
    if (isIsoDate(day.date) && day.date > maxDay) {
      maxDay = day.date;
    }
  }
  if (maxDay) return maxDay;
  if (isIsoDate(trip.startDate)) return trip.startDate;
  return "";
}

export function isPastTrip(
  trip: {
    endDate?: string;
    startDate?: string;
    days?: Array<{ date?: string }>;
  },
  todayIso: string = todayKstIso(),
): boolean {
  const end = tripEndDateIso(trip);
  return Boolean(end && isIsoDate(todayIso) && end < todayIso);
}

export function daysInRange(start: string, end: string): string[] {
  if (!isIsoDate(start) || !isIsoDate(end) || end < start) return [];
  const out: string[] = [];
  let cursor = start;
  let guard = 0;
  while (cursor <= end && guard < 120) {
    out.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return out;
}

export function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const minutes = Math.round((Date.now() - then) / 60000);
  if (minutes < 1) return "방금";
  if (minutes < 60) return `${minutes}분 전`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}시간 전`;
  return `${Math.round(hours / 24)}일 전`;
}

export function safeHeroUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim().slice(0, 600);
  if (!trimmed || /["'()\\\r\n]/.test(trimmed)) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

export function parseLocationHash(rawHash: string): {
  tripId?: string;
  dayId?: string;
  stopId?: string;
} {
  try {
    const cleaned = rawHash.replace(/^#\/?/, "");
    if (!cleaned) return {};
    const parts = cleaned.split("/").map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    });
    const [tripId, dayId, stopId] = parts;
    return {
      tripId: tripId || undefined,
      dayId: dayId || undefined,
      stopId: stopId || undefined,
    };
  } catch {
    return {};
  }
}
