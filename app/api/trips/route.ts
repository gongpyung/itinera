import { NextResponse } from "next/server";
import { readJsonObject, repoErrorResponse, requireEditor } from "@/lib/api";
import { defaultTripsRepo } from "@/lib/db/trips";
import { isIsoDate } from "@/lib/format";
import { isThemeId } from "@/lib/themes";

export async function GET() {
  try {
    const trips = await defaultTripsRepo().listTrips();
    return NextResponse.json({ trips });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "여행 목록을 불러오지 못했습니다." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const denied = await requireEditor();
  if (denied) return denied;

  const body = await readJsonObject(request);
  if (!body) {
    return NextResponse.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }

  const repo = defaultTripsRepo();

  if (Array.isArray(body.importTrips)) {
    try {
      const added = await repo.importTrips(body.importTrips);
      if (added.length === 0) {
        return NextResponse.json({ error: "가져올 수 있는 여행 데이터가 없습니다." }, { status: 400 });
      }
      return NextResponse.json({ trips: added }, { status: 201 });
    } catch (error) {
      return repoErrorResponse(error, "여행 데이터를 가져오지 못했습니다.");
    }
  }

  const startDate = isIsoDate(body.startDate) ? body.startDate : "";
  const endDate = isIsoDate(body.endDate) ? body.endDate : startDate;
  if (!startDate) {
    return NextResponse.json({ error: "출발일을 YYYY-MM-DD 형식으로 입력해 주세요." }, { status: 400 });
  }

  try {
    const trip = await repo.createTrip({
      title: typeof body.title === "string" ? body.title : "새 여행",
      destination: typeof body.destination === "string" ? body.destination : "",
      startDate,
      endDate,
      hotelName: typeof body.hotelName === "string" ? body.hotelName : "",
      theme: isThemeId(body.theme) ? body.theme : "airbnb",
      heroImage: typeof body.heroImage === "string" ? body.heroImage : "",
    });
    return NextResponse.json({ trip }, { status: 201 });
  } catch (error) {
    return repoErrorResponse(error, "여행을 생성하지 못했습니다.");
  }
}
