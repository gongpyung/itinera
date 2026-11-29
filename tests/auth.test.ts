import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  checkUnlockRateLimit,
  clearUnlockFailures,
  recordUnlockFailure,
  signSessionToken,
  verifyPasscode,
  verifySessionToken,
} from "@/lib/auth";

describe("auth utilities", () => {
  const prevEnv = { ...process.env };

  beforeEach(() => {
    process.env.APP_PASSCODE = "secret-1234";
    process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef";
  });

  afterEach(() => {
    process.env = { ...prevEnv };
    clearUnlockFailures("1.2.3.4");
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
});
