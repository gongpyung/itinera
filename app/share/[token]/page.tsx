import { SharedTripClient } from "@/components/SharedTripClient";
import { defaultTripsRepo } from "@/lib/db/trips";
import type { Trip } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function SharedTripPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  let initialTrip: Trip | null = null;
  let initialError = "";

  if (!token) {
    initialError = "유효하지 않은 공유 링크입니다.";
  } else {
    try {
      initialTrip = await defaultTripsRepo().getTripByShareToken(token);
      if (!initialTrip) {
        initialError = "유효하지 않거나 만료된 공유 링크입니다.";
      }
    } catch (err) {
      console.error("[SharedTripPage] Failed to load shared trip:", err);
      initialError = "공유 일정을 불러오지 못했습니다.";
    }
  }

  return <SharedTripClient initialTrip={initialTrip} initialError={initialError} />;
}
