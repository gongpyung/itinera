import { NextResponse } from "next/server";
import { repoErrorResponse } from "@/lib/api";
import { defaultTripsRepo } from "@/lib/db/trips";

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  try {
    const trip = await defaultTripsRepo().getTripByShareToken(token);
    if (!trip) {
      return NextResponse.json({ error: "유효하지 않거나 만료된 공유 링크입니다." }, { status: 404 });
    }
    return NextResponse.json({ trip });
  } catch (error) {
    return repoErrorResponse(error, "공유 일정을 불러오지 못했습니다.");
  }
}
