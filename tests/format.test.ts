import { describe, expect, it } from "vitest";
import { addDays, dateRange, daysInRange, isIsoDate, safeHeroUrl } from "@/lib/format";
import { googleRouteUrl, googleSearchUrl } from "@/lib/maps";

describe("format utilities", () => {
  it("rejects impossible calendar dates that JS Date rolls over", () => {
    expect(isIsoDate("2026-02-28")).toBe(true);
    expect(isIsoDate("2026-02-31")).toBe(false);
    expect(isIsoDate("2026-04-31")).toBe(false);
    expect(isIsoDate("2024-02-29")).toBe(true);
    expect(isIsoDate("2025-02-29")).toBe(false);
    expect(isIsoDate("not-a-date")).toBe(false);
  });

  it("computes inclusive date ranges across month boundaries", () => {
    expect(addDays("2026-04-30", 1)).toBe("2026-05-01");
    expect(daysInRange("2026-04-30", "2026-05-02")).toEqual([
      "2026-04-30",
      "2026-05-01",
      "2026-05-02",
    ]);
    expect(dateRange("2026-12-17", "2026-12-20")).toBe("12월 17일 - 20일");
    expect(dateRange("2026-04-30", "2026-05-05")).toBe("4월 30일 - 5월 5일");
  });

  it("accepts only http/https heroImage URLs without CSS injection characters", () => {
    expect(safeHeroUrl("https://images.unsplash.com/photo-1?w=800")).toBe(
      "https://images.unsplash.com/photo-1?w=800",
    );
    expect(safeHeroUrl("javascript:alert(1)")).toBe("");
    expect(safeHeroUrl("data:image/svg+xml,<svg></svg>")).toBe("");
    expect(safeHeroUrl('https://example.com/a.jpg")}')).toBe("");
    expect(safeHeroUrl("https://example.com/a\nb.jpg")).toBe("");
  });

  it("builds Google Maps search and multi-stop route URLs", () => {
    expect(googleSearchUrl("Otaru Canal")).toContain("query=Otaru+Canal");
    const route = googleRouteUrl(
      [{ query: "Sapporo Station" }, { query: "Odori Park" }, { query: "Susukino" }],
      "transit",
    );
    expect(route).toContain("origin=Sapporo+Station");
    expect(route).toContain("destination=Susukino");
    expect(route).toContain("waypoints=Odori+Park");
    expect(route).toContain("travelmode=transit");
  });
});
