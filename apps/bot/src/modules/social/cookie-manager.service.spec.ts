import type { PrismaService } from "@bloxswaps/nest";
import { RobloxApiError } from "@bloxswaps/roblox";
import { describe, expect, it, vi } from "vitest";
import { CookieManagerService } from "./cookie-manager.service";

const BOT_ID = "1234";
const COOKIES = [
  { id: "cookie-a", cookie: ".ROBLOSECURITY-a", botId: BOT_ID },
  { id: "cookie-b", cookie: ".ROBLOSECURITY-b", botId: BOT_ID },
];

function makeService(): CookieManagerService {
  const prisma = {
    botCookie: { findMany: vi.fn().mockResolvedValue(COOKIES) },
  } as unknown as PrismaService;
  return new CookieManagerService(prisma);
}

describe("executeWithCookieRetry eviction policy", () => {
  it("retires the cookie and records the rejection when Roblox refuses the identity", async () => {
    const service = makeService();

    const result = await service.executeWithCookieRetry(
      BOT_ID,
      () => Promise.reject(new RobloxApiError(401, {})),
      1,
    );

    expect(result).toBeNull();
    expect(service.cookieState(BOT_ID)).toMatchObject({
      inRotation: COOKIES.length - 1,
      state: "rejected",
      expiresAt: null,
    });
    expect(service.cookieState(BOT_ID).last401At).toBeGreaterThan(0);
  });

  it("retires the cookie on a response we have no rule for, as it always did", async () => {
    const service = makeService();

    await service.executeWithCookieRetry(
      BOT_ID,
      () => Promise.reject(new RobloxApiError(400, {})),
      1,
    );

    expect(service.cookieState(BOT_ID)).toMatchObject({
      inRotation: COOKIES.length - 1,
      state: null,
    });
  });

  it.each([
    ["rate limit", new RobloxApiError(429, {})],
    [
      "captcha challenge",
      new RobloxApiError(403, {}, { "rblx-challenge-id": "c" }),
    ],
    ["stale csrf token", new RobloxApiError(403, {}, { "x-csrf-token": "t" })],
    ["upstream failure", new RobloxApiError(503, {})],
    ["socket error", new Error("ECONNRESET")],
  ])("keeps the cookie on a %s", async (_label, error) => {
    const service = makeService();

    await service.executeWithCookieRetry(
      BOT_ID,
      () => Promise.reject(error),
      1,
    );

    expect(service.cookieState(BOT_ID)).toMatchObject({
      inRotation: COOKIES.length,
      state: null,
      last401At: null,
    });
  });

  it("still consumes an attempt per failure and returns null after the last one", async () => {
    const service = makeService();
    const operation = vi.fn().mockRejectedValue(new RobloxApiError(429, {}));

    const result = await service.executeWithCookieRetry(BOT_ID, operation, 3);

    expect(operation).toHaveBeenCalledTimes(3);
    expect(result).toBeNull();
  });

  it("records the cookies as healthy once an operation succeeds", async () => {
    const service = makeService();

    const result = await service.executeWithCookieRetry(BOT_ID, () =>
      Promise.resolve("done"),
    );

    expect(result).toBe("done");
    expect(service.cookieState(BOT_ID)).toMatchObject({
      inRotation: COOKIES.length,
      state: "ok",
      last401At: null,
    });
  });
});
