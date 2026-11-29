import { NextResponse } from "next/server";
import { readJsonObject, repoErrorResponse, requireEditor } from "@/lib/api";
import { defaultTripsRepo } from "@/lib/db/trips";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireEditor();
  if (denied) return denied;

  const { id } = await params;
  const body = await readJsonObject(request);
  if (!body || !Array.isArray(body.visited)) {
    return NextResponse.json({ error: "visited 배열이 필요합니다." }, { status: 400 });
  }

  try {
    const trip = await defaultTripsRepo().updateVisited(id, body.visited as string[]);
    return NextResponse.json({ trip });
  } catch (error) {
    return repoErrorResponse(error, "방문 체크를 저장하지 못했습니다.");
  }
}
