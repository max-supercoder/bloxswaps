import type { PrismaService } from "@bloxswaps/nest";
import { RobloxApiError } from "@bloxswaps/roblox";
import { describe, expect, it, vi } from "vitest";
import { CookieManagerService } from "./cookie-manager.service";
import type { SocialNotificationService } from "./social-notification.service";

const BOT_ID = "1234";
const COOKIES = [
  { id: "cookie-a", cookie: ".ROBLOSECURITY-a", botId: BOT_ID },
  { id: "cookie-b", cookie: ".ROBLOSECURITY-b", botId: BOT_ID },
];

function makeService(): CookieManagerService {
  const prisma = {
    botCookie: { findMany: vi.fn().mockResolvedValue(COOKIES) },
  } as unknown as PrismaService;
  const notifications = {
    sendAlertNotification: vi.fn().mockResolvedValue(undefined),
  } as unknown as SocialNotificationService;
  return new CookieManagerService(prisma, notifications);
}

describe("executeWithCookieRetry eviction policy", () => {
  it("retires the cookie when Roblox refuses the identity", async () => {
    const service = makeService();
    const retireCookie = vi.spyOn(service, "retireCookie");

    const result = await service.executeWithCookieRetry(
      BOT_ID,
      () => Promise.reject(new RobloxApiError(401, {})),
      1,
    );

    expect(result).toBeNull();
    expect(retireCookie).toHaveBeenCalledWith(BOT_ID, COOKIES[0].cookie);
  });

  it("retires the cookie on a response we have no rule for, as it always did", async () => {
    const service = makeService();
    const retireCookie = vi.spyOn(service, "retireCookie");

    await service.executeWithCookieRetry(
      BOT_ID,
      () => Promise.reject(new RobloxApiError(400, {})),
      1,
    );

    expect(retireCookie).toHaveBeenCalledWith(BOT_ID, COOKIES[0].cookie);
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
    const retireCookie = vi.spyOn(service, "retireCookie");

    await service.executeWithCookieRetry(
      BOT_ID,
      () => Promise.reject(error),
      1,
    );

    expect(retireCookie).not.toHaveBeenCalled();
  });

  it("still consumes an attempt per failure and returns null after the last one", async () => {
    const service = makeService();
    const operation = vi.fn().mockRejectedValue(new RobloxApiError(429, {}));

    const result = await service.executeWithCookieRetry(BOT_ID, operation, 3);

    expect(operation).toHaveBeenCalledTimes(3);
    expect(result).toBeNull();
  });

  it("keeps every cookie when the operation succeeds", async () => {
    const service = makeService();
    const retireCookie = vi.spyOn(service, "retireCookie");

    const result = await service.executeWithCookieRetry(BOT_ID, () =>
      Promise.resolve("done"),
    );

    expect(result).toBe("done");
    expect(retireCookie).not.toHaveBeenCalled();
  });
});

describe("rotation", () => {
  it("moves to the next cookie once the first is refused", async () => {
    const service = makeService();
    const seen: string[] = [];

    await service.executeWithCookieRetry(
      BOT_ID,
      (cookie) => {
        seen.push(cookie.cookie);
        return Promise.reject(new RobloxApiError(401, {}));
      },
      2,
    );

    expect(seen).toEqual([COOKIES[0].cookie, COOKIES[1].cookie]);
  });

  it("gives up once Roblox has refused every cookie, however many attempts are left", async () => {
    const service = makeService();
    const operation = vi.fn().mockRejectedValue(new RobloxApiError(401, {}));

    const result = await service.executeWithCookieRetry(BOT_ID, operation, 10);

    expect(operation).toHaveBeenCalledTimes(COOKIES.length);
    expect(result).toBeNull();
  });

  it("keeps handing back the same cookie while it works", async () => {
    const service = makeService();

    const first = await service.getValidCookie(BOT_ID);
    const second = await service.getValidCookie(BOT_ID);

    expect(first.cookie).toBe(COOKIES[0].cookie);
    expect(second.cookie).toBe(COOKIES[0].cookie);
  });

  it("retires by value, so a replacement pasted over a refused row is used", async () => {
    const service = makeService();
    service.retireCookie(BOT_ID, COOKIES[0].cookie);

    // The operator edited cookie-a in place: same row id, new value
    const prisma = {
      botCookie: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ ...COOKIES[0], cookie: ".ROBLOSECURITY-new" }]),
      },
    } as unknown as PrismaService;
    Object.assign(service, { prisma });

    expect((await service.getValidCookie(BOT_ID)).cookie).toBe(
      ".ROBLOSECURITY-new",
    );
  });
});
