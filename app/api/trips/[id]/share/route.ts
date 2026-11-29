import { NextResponse } from "next/server";
import { readJsonObject, repoErrorResponse, requireEditor } from "@/lib/api";
import { defaultTripsRepo } from "@/lib/db/trips";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireEditor();
  if (denied) return denied;

  const { id } = await params;
  try {
    const links = await defaultTripsRepo().listShareLinks(id);
    return NextResponse.json({ links });
  } catch (error) {
    return repoErrorResponse(error, "공유 링크 목록을 불러오지 못했습니다.");
  }
}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireEditor();
  if (denied) return denied;

  const { id } = await params;
  try {
    const link = await defaultTripsRepo().createShareLink(id);
    return NextResponse.json({ link }, { status: 201 });
  } catch (error) {
    return repoErrorResponse(error, "공유 링크를 생성하지 못했습니다.");
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireEditor();
  if (denied) return denied;

  const { id } = await params;
  const body = await readJsonObject(request);
  if (!body || typeof body.token !== "string" || !body.token.trim()) {
    return NextResponse.json({ error: "token이 필요합니다." }, { status: 400 });
  }

  try {
    await defaultTripsRepo().revokeShareLink(id, body.token);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return repoErrorResponse(error, "공유 링크를 해지하지 못했습니다.");
  }
}
