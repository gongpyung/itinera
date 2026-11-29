import { addDays, isIsoDate, monthDay, safeHeroUrl } from "./format";
import { newId } from "./ids";
import { isThemeId } from "./themes";
import {
  TRAVEL_MODES,
  type Day,
  type DayPatch,
  type HotelPatch,
  type Op,
  type Stop,
  type StopPatch,
  type TravelMode,
  type Trip,
  type TripMetaPatch,
} from "./types";

export type ApplyResult = {
  trip: Trip;
  applied: number;
  warnings: string[];
  touchedDayIds: string[];
  touchedStopIds: string[];
};

const LIMITS = {
  ops: 40,
  name: 120,
  category: 30,
  note: 600,
  query: 200,
  time: 24,
  tags: 10,
  tag: 30,
  stopsPerDay: 24,
  daysPerTrip: 60,
};

function requiredText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
}

function clearableText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  return value.trim().slice(0, max);
}

function stringList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value
    .map((item) => requiredText(item, LIMITS.tag))
    .filter((item): item is string => Boolean(item))
    .slice(0, LIMITS.tags);
}

function bool(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function coordinate(value: unknown, limit: number): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  if (Math.abs(value) > limit) return undefined;
  return value;
}

function travelMode(value: unknown): TravelMode | undefined {
  return TRAVEL_MODES.find((m) => m === value);
}

function ordinal(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return Math.trunc(value);
}

function stopFrom(raw: unknown): Stop | null {
  if (!raw || typeof raw !== "object") return null;
  const source = raw as Record<string, unknown>;
  const name = requiredText(source.name, LIMITS.name);
  if (!name) return null;

  const stop: Stop = {
    id: newId("stop"),
    time: clearableText(source.time, LIMITS.time) ?? "",
    name,
    category: requiredText(source.category, LIMITS.category) ?? "일정",
    query: requiredText(source.query, LIMITS.query) ?? name,
    note: clearableText(source.note, LIMITS.note) ?? "",
    tags: stringList(source.tags) ?? [],
  };

  const lat = coordinate(source.lat, 90);
  const lng = coordinate(source.lng, 180);
  if (lat !== undefined) stop.lat = lat;
  if (lng !== undefined) stop.lng = lng;
  if (bool(source.booked) === true) stop.booked = true;
  if (bool(source.free) === true) stop.free = true;
  return stop;
}

function stopPatchFrom(raw: unknown): StopPatch {
  const patch: StopPatch = {};
  if (!raw || typeof raw !== "object") return patch;
  const s = raw as Record<string, unknown>;

  const name = requiredText(s.name, LIMITS.name);
  const time = clearableText(s.time, LIMITS.time);
  const category = requiredText(s.category, LIMITS.category);
  const query = requiredText(s.query, LIMITS.query);
  const note = clearableText(s.note, LIMITS.note);
  const tags = stringList(s.tags);
  const lat = coordinate(s.lat, 90);
  const lng = coordinate(s.lng, 180);
  const booked = bool(s.booked);
  const free = bool(s.free);

  if (name !== undefined) patch.name = name;
  if (time !== undefined) patch.time = time;
  if (category !== undefined) patch.category = category;
  if (query !== undefined) patch.query = query;
  if (note !== undefined) patch.note = note;
  if (tags !== undefined) patch.tags = tags;
  if (lat !== undefined) patch.lat = lat;
  if (lng !== undefined) patch.lng = lng;
  if (booked !== undefined) patch.booked = booked;
  if (free !== undefined) patch.free = free;
  return patch;
}

function dayPatchFrom(raw: unknown): DayPatch {
  const patch: DayPatch = {};
  if (!raw || typeof raw !== "object") return patch;
  const s = raw as Record<string, unknown>;
  if (isIsoDate(s.date)) patch.date = s.date;
  const title = requiredText(s.title, LIMITS.name);
  const summary = clearableText(s.summary, LIMITS.note);
  const mode = travelMode(s.travelMode);
  if (title !== undefined) patch.title = title;
  if (summary !== undefined) patch.summary = summary;
  if (mode !== undefined) patch.travelMode = mode;
  return patch;
}

function hotelPatchFrom(raw: unknown): HotelPatch {
  const patch: HotelPatch = {};
  if (!raw || typeof raw !== "object") return patch;
  const s = raw as Record<string, unknown>;
  const name = requiredText(s.name, LIMITS.name);
  const displayName = requiredText(s.displayName, LIMITS.name);
  const query = requiredText(s.query, LIMITS.query);
  const address = clearableText(s.address, LIMITS.query);
  const note = clearableText(s.note, LIMITS.note);
  const lat = coordinate(s.lat, 90);
  const lng = coordinate(s.lng, 180);
  if (name !== undefined) patch.name = name;
  if (displayName !== undefined) patch.displayName = displayName;
  if (query !== undefined) patch.query = query;
  if (address !== undefined) patch.address = address;
  if (note !== undefined) patch.note = note;
  if (lat !== undefined) patch.lat = lat;
  if (lng !== undefined) patch.lng = lng;
  return patch;
}

function tripPatchFrom(raw: unknown): TripMetaPatch {
  const patch: TripMetaPatch = {};
  if (!raw || typeof raw !== "object") return patch;
  const s = raw as Record<string, unknown>;
  const title = requiredText(s.title, LIMITS.name);
  const destination = clearableText(s.destination, LIMITS.name);
  const eyebrow = clearableText(s.eyebrow, LIMITS.name);
  if (title !== undefined) patch.title = title;
  if (destination !== undefined) patch.destination = destination;
  if (eyebrow !== undefined) patch.eyebrow = eyebrow;
  if (typeof s.heroImage === "string") {
    if (s.heroImage.trim() === "") patch.heroImage = "";
    else {
      const safe = safeHeroUrl(s.heroImage);
      if (safe) patch.heroImage = safe;
    }
  }
  if (isIsoDate(s.startDate)) patch.startDate = s.startDate;
  if (isIsoDate(s.endDate)) patch.endDate = s.endDate;
  return patch;
}

function nextDayDate(trip: Trip): string {
  if (trip.days.length === 0) {
    return trip.startDate && isIsoDate(trip.startDate) ? trip.startDate : new Date().toISOString().slice(0, 10);
  }
  const last = trip.days[trip.days.length - 1].date;
  return isIsoDate(last) ? addDays(last, 1) : new Date().toISOString().slice(0, 10);
}

/** Validates untrusted AI/client operations against an evolving virtual trip state. */
export function normalizeOps(raw: unknown, trip: Trip): { ops: Op[]; dropped: string[] } {
  const ops: Op[] = [];
  const dropped: string[] = [];

  if (!Array.isArray(raw)) {
    return { ops, dropped: ["변경 목록을 읽지 못했습니다."] };
  }

  let virtual = trip;

  for (const entry of raw.slice(0, LIMITS.ops)) {
    if (!entry || typeof entry !== "object") {
      dropped.push("형식이 맞지 않는 변경 1건을 건너뛰었습니다.");
      continue;
    }
    const source = entry as Record<string, unknown>;
    const kind = typeof source.op === "string" ? source.op : "";
    const dayId = typeof source.dayId === "string" ? source.dayId : "";
    const stopId = typeof source.stopId === "string" ? source.stopId : "";
    const day = virtual.days.find((d) => d.id === dayId);
    const stop = day?.stops.find((s) => s.id === stopId);

    let accepted: Op | null = null;

    switch (kind) {
      case "add_stop": {
        if (!day) {
          dropped.push(`없는 날짜(${dayId || "?"})에 장소를 추가하려 해 건너뛰었습니다.`);
          break;
        }
        if (day.stops.length >= LIMITS.stopsPerDay) {
          dropped.push(`${day.title} 일정이 너무 많아 장소를 더 넣지 못했습니다.`);
          break;
        }
        const stopValue = stopFrom(source.stop);
        if (!stopValue) {
          dropped.push("이름 없는 장소 추가를 건너뛰었습니다.");
          break;
        }
        accepted = { op: "add_stop", dayId, stop: stopValue, index: ordinal(source.index) };
        break;
      }
      case "update_stop": {
        if (!day || !stop) {
          dropped.push("없는 장소를 수정하려 해 건너뛰었습니다.");
          break;
        }
        const patch = stopPatchFrom(source.stop ?? source.patch);
        if (Object.keys(patch).length === 0) {
          dropped.push("바꿀 내용이 없는 장소 수정을 건너뛰었습니다.");
          break;
        }
        accepted = { op: "update_stop", dayId, stopId, patch };
        break;
      }
      case "delete_stop": {
        if (!day || !stop) {
          dropped.push("없는 장소를 삭제하려 해 건너뛰었습니다.");
          break;
        }
        accepted = { op: "delete_stop", dayId, stopId };
        break;
      }
      case "move_stop": {
        if (!day || !stop) {
          dropped.push("없는 장소를 옮기려 해 건너뛰었습니다.");
          break;
        }
        const toIndex = ordinal(source.toIndex ?? source.index);
        if (toIndex === undefined) {
          dropped.push("이동 위치가 없어 순서 변경을 건너뛰었습니다.");
          break;
        }
        accepted = { op: "move_stop", dayId, stopId, toIndex };
        break;
      }
      case "add_day": {
        if (virtual.days.length >= LIMITS.daysPerTrip) {
          dropped.push("여행 일수가 너무 많아 날짜를 더 추가하지 못했습니다.");
          break;
        }
        const sourceDay =
          source.day && typeof source.day === "object" ? (source.day as Record<string, unknown>) : {};
        const date = isIsoDate(sourceDay.date) ? sourceDay.date : nextDayDate(virtual);
        const stops = Array.isArray(sourceDay.stops)
          ? sourceDay.stops
              .slice(0, LIMITS.stopsPerDay)
              .map((item) => stopFrom(item))
              .filter((item): item is Stop => item !== null)
          : [];
        accepted = {
          op: "add_day",
          index: ordinal(source.index),
          day: {
            id: newId("day"),
            date,
            title: requiredText(sourceDay.title, LIMITS.name) ?? `${monthDay(date)} 일정`,
            summary: clearableText(sourceDay.summary, LIMITS.note) ?? "",
            travelMode: travelMode(sourceDay.travelMode) ?? "walking",
            stops,
          },
        };
        break;
      }
      case "update_day": {
        if (!day) {
          dropped.push("없는 날짜를 수정하려 해 건너뛰었습니다.");
          break;
        }
        const patch = dayPatchFrom(source.day ?? source.patch);
        if (Object.keys(patch).length === 0) {
          dropped.push("바꿀 내용이 없는 날짜 수정을 건너뛰었습니다.");
          break;
        }
        accepted = { op: "update_day", dayId, patch };
        break;
      }
      case "delete_day": {
        if (!day) {
          dropped.push("없는 날짜를 삭제하려 해 건너뛰었습니다.");
          break;
        }
        if (virtual.days.length <= 1) {
          dropped.push("마지막 남은 날짜는 삭제하지 않았습니다.");
          break;
        }
        accepted = { op: "delete_day", dayId };
        break;
      }
      case "set_travel_mode": {
        if (!day) {
          dropped.push("없는 날짜의 이동 수단을 바꾸려 해 건너뛰었습니다.");
          break;
        }
        const mode = travelMode(source.travelMode ?? source.patch);
        if (!mode) {
          dropped.push("이동 수단 값이 올바르지 않아 건너뛰었습니다.");
          break;
        }
        accepted = { op: "set_travel_mode", dayId, travelMode: mode };
        break;
      }
      case "set_theme": {
        if (!isThemeId(source.theme)) {
          dropped.push("없는 테마 이름이라 테마 변경을 건너뛰었습니다.");
          break;
        }
        accepted = { op: "set_theme", theme: source.theme };
        break;
      }
      case "set_hotel": {
        const patch = hotelPatchFrom(source.hotel ?? source.patch);
        if (Object.keys(patch).length === 0) {
          dropped.push("바꿀 내용이 없는 숙소 수정을 건너뛰었습니다.");
          break;
        }
        accepted = { op: "set_hotel", patch };
        break;
      }
      case "set_trip": {
        const patch = tripPatchFrom(source.trip ?? source.patch);
        if (Object.keys(patch).length === 0) {
          dropped.push("바꿀 내용이 없는 여행 정보 수정을 건너뛰었습니다.");
          break;
        }
        accepted = { op: "set_trip", patch };
        break;
      }
      default:
        dropped.push(`알 수 없는 변경(${kind || "?"})을 건너뛰었습니다.`);
    }

    if (accepted) {
      ops.push(accepted);
      virtual = applyOps(virtual, [accepted]).trip;
    }
  }

  return { ops, dropped };
}

export function applyOps(trip: Trip, ops: Op[]): ApplyResult {
  let working = trip;
  let applied = 0;
  const warnings: string[] = [];
  const touchedDayIds = new Set<string>();
  const touchedStopIds = new Set<string>();

  for (const op of ops) {
    const dayIndex = "dayId" in op ? working.days.findIndex((d) => d.id === op.dayId) : -1;

    switch (op.op) {
      case "add_stop": {
        if (dayIndex < 0) break;
        const day = working.days[dayIndex];
        const stops = [...day.stops];
        const index = op.index === undefined ? stops.length : Math.min(Math.max(op.index, 0), stops.length);
        stops.splice(index, 0, op.stop);
        const days = [...working.days];
        days[dayIndex] = { ...day, stops };
        working = { ...working, days };
        touchedDayIds.add(day.id);
        touchedStopIds.add(op.stop.id);
        applied += 1;
        break;
      }
      case "update_stop": {
        if (dayIndex < 0) break;
        const day = working.days[dayIndex];
        if (!day.stops.some((s) => s.id === op.stopId)) break;
        const days = [...working.days];
        days[dayIndex] = {
          ...day,
          stops: day.stops.map((s) => (s.id === op.stopId ? { ...s, ...op.patch } : s)),
        };
        working = { ...working, days };
        touchedDayIds.add(day.id);
        touchedStopIds.add(op.stopId);
        applied += 1;
        break;
      }
      case "delete_stop": {
        if (dayIndex < 0) break;
        const day = working.days[dayIndex];
        if (!day.stops.some((s) => s.id === op.stopId)) break;
        const days = [...working.days];
        days[dayIndex] = { ...day, stops: day.stops.filter((s) => s.id !== op.stopId) };
        working = { ...working, days };
        touchedDayIds.add(day.id);
        touchedStopIds.add(op.stopId);
        applied += 1;
        break;
      }
      case "move_stop": {
        if (dayIndex < 0) break;
        const day = working.days[dayIndex];
        const from = day.stops.findIndex((s) => s.id === op.stopId);
        if (from < 0) break;
        const stops = [...day.stops];
        const [moved] = stops.splice(from, 1);
        const to = Math.min(Math.max(op.toIndex, 0), stops.length);
        stops.splice(to, 0, moved);
        const days = [...working.days];
        days[dayIndex] = { ...day, stops };
        working = { ...working, days };
        touchedDayIds.add(day.id);
        touchedStopIds.add(op.stopId);
        applied += 1;
        break;
      }
      case "add_day": {
        const days = [...working.days];
        const index = op.index === undefined ? days.length : Math.min(Math.max(op.index, 0), days.length);
        days.splice(index, 0, op.day);
        working = { ...working, days };
        touchedDayIds.add(op.day.id);
        applied += 1;
        break;
      }
      case "update_day": {
        if (dayIndex < 0) break;
        const days = [...working.days];
        days[dayIndex] = { ...working.days[dayIndex], ...op.patch };
        working = { ...working, days };
        touchedDayIds.add(op.dayId);
        applied += 1;
        break;
      }
      case "delete_day": {
        if (dayIndex < 0) break;
        if (working.days.length <= 1) {
          warnings.push("마지막 남은 날짜는 삭제하지 않았습니다.");
          break;
        }
        working = { ...working, days: working.days.filter((d) => d.id !== op.dayId) };
        touchedDayIds.add(op.dayId);
        applied += 1;
        break;
      }
      case "set_travel_mode": {
        if (dayIndex < 0) break;
        const days = [...working.days];
        days[dayIndex] = { ...working.days[dayIndex], travelMode: op.travelMode };
        working = { ...working, days };
        touchedDayIds.add(op.dayId);
        applied += 1;
        break;
      }
      case "set_theme": {
        working = { ...working, theme: op.theme };
        applied += 1;
        break;
      }
      case "set_hotel": {
        working = { ...working, hotel: { ...working.hotel, ...op.patch } };
        applied += 1;
        break;
      }
      case "set_trip": {
        working = { ...working, ...op.patch };
        applied += 1;
        break;
      }
    }
  }

  if (applied > 0) {
    working = { ...working, updatedAt: new Date().toISOString() };
  }

  return {
    trip: working,
    applied,
    warnings,
    touchedDayIds: [...touchedDayIds],
    touchedStopIds: [...touchedStopIds],
  };
}

export function coerceTrip(raw: unknown): Trip | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Record<string, unknown>;
  const rawDays = Array.isArray(s.days) ? s.days.slice(0, LIMITS.daysPerTrip) : [];
  const days: Day[] = [];
  rawDays.forEach((d, dayIndex) => {
    if (!d || typeof d !== "object") return;
    const ds = d as Record<string, unknown>;
    if (!isIsoDate(ds.date)) return;
    const rawStops = Array.isArray(ds.stops) ? ds.stops.slice(0, LIMITS.stopsPerDay) : [];
    const stops: Stop[] = [];
    rawStops.forEach((st, stopIndex) => {
      if (!st || typeof st !== "object") return;
      const ss = st as Record<string, unknown>;
      const name = requiredText(ss.name, LIMITS.name);
      if (!name) return;
      const stop: Stop = {
        id: requiredText(ss.id, 80) ?? `stop-${dayIndex + 1}-${stopIndex + 1}`,
        time: clearableText(ss.time, LIMITS.time) ?? "",
        name,
        category: requiredText(ss.category, LIMITS.category) ?? "일정",
        query: requiredText(ss.query, LIMITS.query) ?? name,
        note: clearableText(ss.note, LIMITS.note) ?? "",
        tags: stringList(ss.tags) ?? [],
      };
      const lat = coordinate(ss.lat, 90);
      const lng = coordinate(ss.lng, 180);
      if (lat !== undefined) stop.lat = lat;
      if (lng !== undefined) stop.lng = lng;
      if (ss.booked === true) stop.booked = true;
      if (ss.free === true) stop.free = true;
      stops.push(stop);
    });
    days.push({
      id: requiredText(ds.id, 80) ?? `day-${dayIndex + 1}`,
      date: ds.date,
      title: requiredText(ds.title, LIMITS.name) ?? `${monthDay(ds.date)} 일정`,
      summary: clearableText(ds.summary, LIMITS.note) ?? "",
      travelMode: travelMode(ds.travelMode) ?? "walking",
      stops,
    });
  });

  if (days.length === 0) return null;

  const h = (s.hotel && typeof s.hotel === "object" ? s.hotel : {}) as Record<string, unknown>;
  const hotelName = requiredText(h.name, LIMITS.name) ?? "숙소";
  const now = new Date().toISOString();

  return {
    id: requiredText(s.id, 80) ?? newId("trip"),
    title: requiredText(s.title, LIMITS.name) ?? "새 여행",
    destination: clearableText(s.destination, LIMITS.name) ?? "",
    eyebrow: clearableText(s.eyebrow, LIMITS.name) ?? "",
    startDate: isIsoDate(s.startDate) ? s.startDate : days[0].date,
    endDate: isIsoDate(s.endDate) ? s.endDate : days[days.length - 1].date,
    heroImage: safeHeroUrl(s.heroImage),
    theme: isThemeId(s.theme) ? s.theme : "airbnb",
    hotel: {
      name: hotelName,
      displayName: requiredText(h.displayName, LIMITS.name) ?? hotelName,
      query: requiredText(h.query, LIMITS.query) ?? hotelName,
      address: clearableText(h.address, LIMITS.query) || undefined,
      note: clearableText(h.note, LIMITS.note) || undefined,
      lat: coordinate(h.lat, 90),
      lng: coordinate(h.lng, 180),
    },
    days,
    visited: Array.isArray(s.visited) ? s.visited.filter((v): v is string => typeof v === "string") : [],
    version: typeof s.version === "number" && Number.isInteger(s.version) && s.version > 0 ? s.version : 1,
    createdAt: requiredText(s.createdAt, 40) ?? now,
    updatedAt: requiredText(s.updatedAt, 40) ?? now,
  };
}
