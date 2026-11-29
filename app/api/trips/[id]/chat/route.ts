import { NextResponse } from "next/server";
import { readJsonObject, repoErrorResponse, requireEditor } from "@/lib/api";
import { defaultChatRepo } from "@/lib/db/chat";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireEditor();
  if (denied) return denied;

  const { id } = await params;
  try {
    const messages = await defaultChatRepo().listMessages(id);
    return NextResponse.json({ messages });
  } catch (error) {
    return repoErrorResponse(error, "대화 내역을 불러오지 못했습니다.");
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireEditor();
  if (denied) return denied;

  const { id } = await params;
  const body = await readJsonObject(request);
  if (!body || typeof body.messageId !== "string" || !body.messageId.trim() || body.status !== "dismissed") {
    return NextResponse.json({ error: "messageId와 status가 필요합니다." }, { status: 400 });
  }

  try {
    await defaultChatRepo().updateProposalStatus(id, body.messageId, "dismissed");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return repoErrorResponse(error, "제안 상태를 변경하지 못했습니다.");
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireEditor();
  if (denied) return denied;

  const { id } = await params;
  try {
    await defaultChatRepo().clearMessages(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return repoErrorResponse(error, "대화 내역을 비우지 못했습니다.");
  }
}
