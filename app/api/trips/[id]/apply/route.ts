import { NextResponse } from "next/server";
import { readJsonObject, repoErrorResponse, requireEditor } from "@/lib/api";
import { defaultChatRepo } from "@/lib/db/chat";
import { ConflictError, defaultTripsRepo, ReadOnlyTripError } from "@/lib/db/trips";
import { isPastTrip } from "@/lib/format";
import { normalizeOps } from "@/lib/ops";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireEditor();
  if (denied) return denied;

  const { id } = await params;
  const body = await readJsonObject(request);
  if (!body || typeof body.expectedVersion !== "number" || !Number.isInteger(body.expectedVersion)) {
    return NextResponse.json({ error: "expectedVersion과 ops가 필요합니다." }, { status: 400 });
  }

  try {
    const repo = defaultTripsRepo();
    const current = await repo.getTrip(id);
    if (!current) {
      return NextResponse.json({ error: "여행을 찾을 수 없습니다." }, { status: 404 });
    }
    if (isPastTrip(current)) {
      throw new ReadOnlyTripError();
    }
    if (current.version !== body.expectedVersion) {
      throw new ConflictError();
    }

    const { ops, dropped } = normalizeOps(body.ops, current);
    if (ops.length === 0) {
      return NextResponse.json({ error: dropped[0] || "적용할 변경이 없습니다." }, { status: 400 });
    }

    const label = typeof body.label === "string" && body.label.trim() ? body.label.trim() : "일정 변경";
    const result = await repo.applyTripOps(id, body.expectedVersion, ops, label);
    const warnings = [...dropped, ...result.warnings];
    if (typeof body.proposalMessageId === "string" && body.proposalMessageId) {
      try {
        await defaultChatRepo().updateProposalStatus(id, body.proposalMessageId, "applied");
      } catch {
        warnings.push("제안 카드 상태를 업데이트하지 못했습니다.");
      }
    }
    return NextResponse.json({
      trip: result.trip,
      applied: result.applied,
      warnings,
    });
  } catch (error) {
    return repoErrorResponse(error, "일정을 반영하지 못했습니다.");
  }
}
