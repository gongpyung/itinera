import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  checkUnlockRateLimit,
  clearUnlockFailures,
  getClientIp,
  isAuthConfigured,
  recordUnlockFailure,
  signSessionToken,
  verifyPasscode,
} from "@/lib/auth";

export async function POST(request: Request) {
  if (!isAuthConfigured()) {
    return NextResponse.json(
      { error: "서버에 APP_PASSCODE 또는 SESSION_SECRET이 설정되지 않았습니다." },
      { status: 503 },
    );
  }

  const ip = getClientIp(request);
  const limit = checkUnlockRateLimit(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `비밀번호 입력 시도가 너무 많습니다. ${limit.retryAfterSec}초 뒤 다시 시도해 주세요.` },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }

  const passcode = typeof (body as { passcode?: unknown }).passcode === "string"
    ? (body as { passcode: string }).passcode
    : "";
  if (!verifyPasscode(passcode)) {
    recordUnlockFailure(ip);
    return NextResponse.json({ error: "편집 비밀번호가 맞지 않습니다." }, { status: 401 });
  }

  clearUnlockFailures(ip);
  const token = signSessionToken();
  const response = NextResponse.json({ isEditor: true });
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });
  return response;
}
