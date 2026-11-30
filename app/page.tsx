import { HomeClient } from "@/components/HomeClient";
import { isAuthConfigured, isEditorRequest } from "@/lib/auth";
import { defaultTripsRepo } from "@/lib/db/trips";
import type { Trip } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [tripsResult, isEditor] = await Promise.all([
    defaultTripsRepo()
      .listTrips()
      .then((trips) => ({ trips, error: "" }))
      .catch((err) => {
        console.error("[HomePage] Failed to load trips:", err);
        return { trips: [] as Trip[], error: "여행 목록을 불러오지 못했습니다." };
      }),
    isEditorRequest().catch(() => false),
  ]);

  return (
    <HomeClient
      initial={{
        trips: tripsResult.trips,
        isEditor,
        authConfigured: isAuthConfigured(),
        error: tripsResult.error || undefined,
      }}
    />
  );
}
