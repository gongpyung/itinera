import { describe, expect, it } from "vitest";
import { applyOps, coerceTrip, normalizeOps } from "@/lib/ops";
import type { Trip } from "@/lib/types";

const baseTrip: Trip = {
  id: "trip-1",
  title: "삿포로",
  destination: "삿포로",
  eyebrow: "12월 17일 - 18일",
  startDate: "2026-12-17",
  endDate: "2026-12-18",
  heroImage: "",
  theme: "airbnb",
  visited: [],
  version: 1,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
  hotel: { name: "Granbell", displayName: "그랑벨", query: "Granbell Sapporo" },
  days: [
    {
      id: "d1",
      date: "2026-12-17",
      title: "1일차",
      summary: "도착",
      travelMode: "transit",
      stops: [
        {
          id: "s1",
          time: "15:00",
          name: "호텔",
          category: "숙소",
          query: "Granbell",
          note: "체크인",
          tags: ["예약"],
        },
      ],
    },
    {
      id: "d2",
      date: "2026-12-18",
      title: "2일차",
      summary: "",
      travelMode: "walking",
      stops: [],
    },
  ],
};

describe("ops engine", () => {
  it("increments sequential dates when multiple add_day ops omit date and mints fresh IDs", () => {
    const { ops, dropped } = normalizeOps(
      [
        { op: "add_day", day: { id: "d1", title: "3일차" } },
        { op: "add_day", day: { id: "d2", title: "4일차" } },
      ],
      baseTrip,
    );
    expect(dropped).toEqual([]);
    expect(ops).toHaveLength(2);
    if (ops[0].op === "add_day" && ops[1].op === "add_day") {
      expect(ops[0].day.date).toBe("2026-12-19");
      expect(ops[1].day.date).toBe("2026-12-20");
      expect(ops[0].day.id).not.toBe("d1");
      expect(ops[1].day.id).not.toBe("d2");
    }
  });

  it("allows clearing optional text fields such as note and time with empty strings", () => {
    const { ops } = normalizeOps(
      [{ op: "update_stop", dayId: "d1", stopId: "s1", stop: { note: "", time: "" } }],
      baseTrip,
    );
    expect(ops).toHaveLength(1);
    const res = applyOps(baseTrip, ops);
    expect(res.trip.days[0].stops[0].note).toBe("");
    expect(res.trip.days[0].stops[0].time).toBe("");
  });

  it("enforces stopsPerDay cumulatively across multiple add_stop ops", () => {
    const raw = Array.from({ length: 26 }, (_, i) => ({
      op: "add_stop",
      dayId: "d2",
      stop: { name: `Place ${i}`, id: "s1" },
    }));
    const { ops, dropped } = normalizeOps(raw, baseTrip);
    expect(ops).toHaveLength(24);
    expect(dropped.length).toBe(2);
    const ids = new Set(ops.map((o) => (o.op === "add_stop" ? o.stop.id : "")));
    expect(ids.has("s1")).toBe(false);
    expect(ids.size).toBe(24);
  });

  it("refuses deleting the last remaining day and rejects unsafe heroImage", () => {
    const { ops, dropped } = normalizeOps(
      [
        { op: "delete_day", dayId: "d1" },
        { op: "delete_day", dayId: "d2" },
        { op: "set_trip", trip: { heroImage: "javascript:alert(1)" } },
      ],
      baseTrip,
    );
    expect(ops).toHaveLength(1);
    expect(dropped).toHaveLength(2);
  });

  it("coerces valid trips and rejects trips with empty days", () => {
    expect(coerceTrip({ title: "빈 여행", days: [] })).toBeNull();
    const valid = coerceTrip({
      title: "테스트",
      theme: "unknown",
      heroImage: "javascript:x",
      days: [{ date: "2026-12-17", stops: [{ name: "스팟" }] }],
    });
    expect(valid?.theme).toBe("airbnb");
    expect(valid?.heroImage).toBe("");
  });
});
