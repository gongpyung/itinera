import { NextResponse } from "next/server";
import { repoErrorResponse, requireEditor } from "@/lib/api";
import { defaultTripsRepo } from "@/lib/db/trips";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireEditor();
  if (denied) return denied;

  const { id } = await params;
  try {
    const result = await defaultTripsRepo().undoTrip(id);
    return NextResponse.json(result);
  } catch (error) {
    return repoErrorResponse(error, "되돌리기에 실패했습니다.");
  }
}
