import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SESSION_COOKIE_NAME,
  checkUnlockRateLimit,
  clearUnlockFailures,
  getClientIp,
  recordUnlockFailure,
  signSessionToken,
  verifyPasscode,
  verifySessionToken,
} from "@/lib/auth";
import { POST as lockPost } from "@/app/api/auth/lock/route";
import { GET as sessionGet } from "@/app/api/auth/session/route";
import { POST as unlockPost } from "@/app/api/auth/unlock/route";

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: () => undefined,
  })),
}));

describe("auth utilities", () => {
  const prevEnv = { ...process.env };

  beforeEach(() => {
    process.env.APP_PASSCODE = "secret-1234";
    process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef";
  });

  afterEach(() => {
    process.env = { ...prevEnv };
    clearUnlockFailures("1.2.3.4");
    clearUnlockFailures("10.0.0.1");
    clearUnlockFailures("10.0.0.2");
  });

  it("verifies passcodes in constant time and rejects mismatches", () => {
    expect(verifyPasscode("secret-1234")).toBe(true);
    expect(verifyPasscode("wrong")).toBe(false);
    expect(verifyPasscode("")).toBe(false);
  });

  it("signs, verifies, and rejects tampered or expired tokens", () => {
    const now = 1_700_000_000_000;
    const token = signSessionToken(now);
    expect(verifySessionToken(token, now + 1000)).toBe(true);
    expect(verifySessionToken(token + "x", now + 1000)).toBe(false);
    const expiredAt = now + 31 * 24 * 60 * 60 * 1000;
    expect(verifySessionToken(token, expiredAt)).toBe(false);
  });

  it("rate-limits 5 failed attempts within 15 minutes per IP", () => {
    const base = 1_700_000_000_000;
    for (let i = 0; i < 5; i += 1) {
      expect(checkUnlockRateLimit("1.2.3.4", base + i * 1000).allowed).toBe(true);
      recordUnlockFailure("1.2.3.4", base + i * 1000);
    }
    const blocked = checkUnlockRateLimit("1.2.3.4", base + 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
    expect(checkUnlockRateLimit("1.2.3.4", base + 16 * 60 * 1000).allowed).toBe(true);
  });

  it("prefers platform-set IP headers over x-forwarded-for", () => {
    const req = new Request("http://localhost/api/auth/unlock", {
      headers: {
        "x-vercel-forwarded-for": "203.0.113.10, 10.0.0.1",
        "x-real-ip": "198.51.100.2",
        "x-forwarded-for": "192.0.2.3",
      },
    });
    expect(getClientIp(req)).toBe("203.0.113.10");

    const reqReal = new Request("http://localhost/api/auth/unlock", {
      headers: { "x-real-ip": "198.51.100.2", "x-forwarded-for": "192.0.2.3" },
    });
    expect(getClientIp(reqReal)).toBe("198.51.100.2");
  });
});

describe("auth routes", () => {
  const prevEnv = { ...process.env };

  beforeEach(() => {
    process.env.APP_PASSCODE = "secret-1234";
    process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef";
  });

  afterEach(() => {
    process.env = { ...prevEnv };
    clearUnlockFailures("10.0.0.1");
    clearUnlockFailures("10.0.0.2");
  });

  function makeUnlockRequest(body: string, ip = "10.0.0.1") {
    return new Request("http://localhost/api/auth/unlock", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": ip },
      body,
    });
  }

  it("returns 503 when auth env vars are not configured", async () => {
    delete process.env.APP_PASSCODE;
    const res = await unlockPost(makeUnlockRequest(JSON.stringify({ passcode: "secret-1234" })));
    expect(res.status).toBe(503);
  });

  it("returns 400 on null, array, or invalid JSON body", async () => {
    expect((await unlockPost(makeUnlockRequest("null"))).status).toBe(400);
    expect((await unlockPost(makeUnlockRequest("[]"))).status).toBe(400);
    expect((await unlockPost(makeUnlockRequest("{bad-json"))).status).toBe(400);
  });

  it("returns 401 on wrong passcode and 429 after 5 failures", async () => {
    for (let i = 0; i < 5; i += 1) {
      const res = await unlockPost(makeUnlockRequest(JSON.stringify({ passcode: "wrong" }), "10.0.0.2"));
      expect(res.status).toBe(401);
    }
    const blocked = await unlockPost(makeUnlockRequest(JSON.stringify({ passcode: "secret-1234" }), "10.0.0.2"));
    expect(blocked.status).toBe(429);
  });

  it("sets HttpOnly session cookie on valid unlock and clears it on lock", async () => {
    const unlockRes = await unlockPost(makeUnlockRequest(JSON.stringify({ passcode: "secret-1234" })));
    expect(unlockRes.status).toBe(200);
    expect(await unlockRes.json()).toEqual({ isEditor: true });
    const setCookie = unlockRes.headers.get("set-cookie") ?? "";
    expect(SESSION_COOKIE_NAME).toBe("planit_session");
    expect(setCookie).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(setCookie).toMatch(/httponly/i);

    const lockRes = await lockPost();
    expect(lockRes.status).toBe(200);
    expect(await lockRes.json()).toEqual({ isEditor: false });
    expect(lockRes.headers.get("set-cookie") ?? "").toMatch(/max-age=0/i);
  });

  it("reports session status and configuration state", async () => {
    const res = await sessionGet();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ isEditor: false, configured: true });

    delete process.env.SESSION_SECRET;
    const unconfiguredRes = await sessionGet();
    expect(await unconfiguredRes.json()).toEqual({ isEditor: false, configured: false });
  });
});
