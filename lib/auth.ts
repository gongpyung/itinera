import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "itinera_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_FAILURES = 5;

// shortcut: in-memory per-instance rate limit; upgrade to Redis/KV if multi-region strictness is needed
const failureMap = new Map<string, number[]>();

export function isAuthConfigured(): boolean {
  return Boolean(process.env.APP_PASSCODE?.trim() && process.env.SESSION_SECRET?.trim());
}

export function verifyPasscode(input: string): boolean {
  const expected = process.env.APP_PASSCODE?.trim();
  if (!expected || !input) return false;
  const a = Buffer.from(input, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function hmac(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function signSessionToken(nowMs = Date.now()): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret) throw new Error("SESSION_SECRET is not configured");
  const exp = nowMs + SESSION_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ exp, v: 1 }), "utf8").toString("base64url");
  return `${payload}.${hmac(payload, secret)}`;
}

export function verifySessionToken(token: string | undefined, nowMs = Date.now()): boolean {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret || !token) return false;
  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expectedSig = hmac(payload, secret);
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: number };
    return typeof decoded.exp === "number" && decoded.exp > nowMs;
  } catch {
    return false;
  }
}

export function getClientIp(request: Request): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim();
  if (vercelIp) return vercelIp;
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0].trim();
  return forwarded || "unknown";
}

export function checkUnlockRateLimit(ip: string, nowMs = Date.now()): { allowed: boolean; retryAfterSec: number } {
  const recent = (failureMap.get(ip) ?? []).filter((ts) => nowMs - ts < RATE_WINDOW_MS);
  if (recent.length === 0) {
    failureMap.delete(ip);
    return { allowed: true, retryAfterSec: 0 };
  }
  failureMap.set(ip, recent);
  if (recent.length < RATE_MAX_FAILURES) return { allowed: true, retryAfterSec: 0 };
  const oldest = recent[0];
  return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((oldest + RATE_WINDOW_MS - nowMs) / 1000)) };
}

export function recordUnlockFailure(ip: string, nowMs = Date.now()): void {
  const recent = (failureMap.get(ip) ?? []).filter((ts) => nowMs - ts < RATE_WINDOW_MS);
  recent.push(nowMs);
  failureMap.delete(ip);
  failureMap.set(ip, recent);
  if (failureMap.size > 500) {
    for (const [key, timestamps] of failureMap) {
      const active = timestamps.filter((ts) => nowMs - ts < RATE_WINDOW_MS);
      if (active.length === 0) failureMap.delete(key);
      else failureMap.set(key, active);
    }
    if (failureMap.size > 1000) {
      for (const key of failureMap.keys()) {
        if (failureMap.size <= 1000) break;
        failureMap.delete(key);
      }
    }
  }
}

export function clearUnlockFailures(ip: string): void {
  failureMap.delete(ip);
}

export async function isEditorRequest(): Promise<boolean> {
  if (!isAuthConfigured()) return false;
  const jar = await cookies();
  return verifySessionToken(jar.get(SESSION_COOKIE_NAME)?.value);
}
