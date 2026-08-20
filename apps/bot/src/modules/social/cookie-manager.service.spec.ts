import type { PrismaService } from "@bloxswaps/nest";
import { RobloxApiError, type RobloxClient } from "@bloxswaps/roblox";
import { describe, expect, it, vi } from "vitest";
import { VIP_SERVER_WEBHOOK } from "../../constants/webhook.constants";
import { CookieManagerService } from "./cookie-manager.service";
import type { SocialNotificationService } from "./social-notification.service";

const BOT_ID = "1234";
const COOKIES = [
  { id: "cookie-a", cookie: ".ROBLOSECURITY-a", botId: BOT_ID },
  { id: "cookie-b", cookie: ".ROBLOSECURITY-b", botId: BOT_ID },
];

const DEAD = () => Promise.reject(new RobloxApiError(401, {}));
const ALIVE = () => Promise.resolve({ id: 1, name: "boxswap1" });
// The probe itself failing for an unrelated reason proves nothing either way
const INCONCLUSIVE = () => Promise.reject(new RobloxApiError(429, {}));

// Captured from the most recent makeService() so alert content can be asserted
let notificationsSpy: { sendAlertNotification: ReturnType<typeof vi.fn> };

// `probe` stands in for /v1/users/authenticated — the identity check that now gates every retirement
function makeService(
  probe: (cookie: string) => Promise<unknown> = vi.fn(DEAD),
): CookieManagerService {
  const prisma = {
    botCookie: { findMany: vi.fn().mockResolvedValue(COOKIES) },
    bot: { findUnique: vi.fn().mockResolvedValue({ name: "boxswap1" }) },
  } as unknown as PrismaService;
  notificationsSpy = {
    sendAlertNotification: vi.fn().mockResolvedValue(undefined),
  };
  const roblox = { getAuthenticatedUser: probe } as unknown as RobloxClient;
  return new CookieManagerService(
    prisma,
    notificationsSpy as unknown as SocialNotificationService,
    roblox,
  );
}

describe("executeWithCookieRetry eviction policy", () => {
  it.each([
    ["401", new RobloxApiError(401, {})],
    ["bare 403", new RobloxApiError(403, {})],
  ])("retires the cookie on a %s only once the identity check refuses it too", async (_label, error) => {
    const service = makeService(DEAD);
    const retireCookie = vi.spyOn(service, "retireCookie");

    await expect(
      service.executeWithCookieRetry(BOT_ID, () => Promise.reject(error), 1),
    ).rejects.toThrow();
    expect(retireCookie).toHaveBeenCalledWith(
      BOT_ID,
      COOKIES[0].cookie,
      expect.any(String),
    );
  });

  // The regression this policy exists for — it took 62 of 69 bots off Roblox with working cookies
  it.each([
    ["401", new RobloxApiError(401, {})],
    ["bare 403", new RobloxApiError(403, {})],
  ])("keeps a working cookie when the endpoint refused the action with a %s", async (_label, error) => {
    const service = makeService(ALIVE);
    const retireCookie = vi.spyOn(service, "retireCookie");

    await expect(
      service.executeWithCookieRetry(BOT_ID, () => Promise.reject(error), 1),
    ).rejects.toThrow();
    expect(retireCookie).not.toHaveBeenCalled();
  });

  it("keeps the cookie when the identity check itself fails for an unrelated reason", async () => {
    const service = makeService(() =>
      Promise.reject(new RobloxApiError(429, {})),
    );
    const retireCookie = vi.spyOn(service, "retireCookie");

    await expect(
      service.executeWithCookieRetry(
        BOT_ID,
        () => Promise.reject(new RobloxApiError(401, {})),
        1,
      ),
    ).rejects.toThrow();
    expect(retireCookie).not.toHaveBeenCalled();
  });

  it("checks the identity once per call, not once per attempt", async () => {
    const probe = vi.fn(ALIVE);
    const service = makeService(probe);

    await expect(
      service.executeWithCookieRetry(
        BOT_ID,
        () => Promise.reject(new RobloxApiError(401, {})),
        5,
      ),
    ).rejects.toThrow();
    expect(probe).toHaveBeenCalledTimes(1);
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
    [
      "response we have no rule for, which is our bug",
      new RobloxApiError(400, {}),
    ],
  ])("keeps the cookie on a %s without checking at all", async (_label, error) => {
    const probe = vi.fn(DEAD);
    const service = makeService(probe);
    const retireCookie = vi.spyOn(service, "retireCookie");

    await expect(
      service.executeWithCookieRetry(BOT_ID, () => Promise.reject(error), 1),
    ).rejects.toThrow();
    expect(retireCookie).not.toHaveBeenCalled();
    expect(probe).not.toHaveBeenCalled();
  });

  // A proven-alive cookie means the ENDPOINT refused, so retrying only repeats a settled decision.
  // Without this the break could regress to a loop and every other test would still pass.
  it("stops after one attempt once the cookie is proven alive", async () => {
    const service = makeService(vi.fn(ALIVE));
    const operation = vi.fn().mockRejectedValue(new RobloxApiError(403, {}));

    await expect(
      service.executeWithCookieRetry(BOT_ID, operation, 5),
    ).rejects.toThrow();
    expect(operation).toHaveBeenCalledTimes(1);
  });

  // The dangerous middle case: an inconclusive probe must not be read as proof of life, or a dead
  // cookie stays in rotation forever and the retry budget silently collapses to one.
  it("keeps retrying when the identity check is inconclusive", async () => {
    const service = makeService(vi.fn(INCONCLUSIVE));
    const operation = vi.fn().mockRejectedValue(new RobloxApiError(401, {}));
    const retireCookie = vi.spyOn(service, "retireCookie");

    await expect(
      service.executeWithCookieRetry(BOT_ID, operation, 3),
    ).rejects.toThrow();
    expect(operation).toHaveBeenCalledTimes(3);
    expect(retireCookie).not.toHaveBeenCalled();
  });

  it("retires when the identity check answers a bare 403", async () => {
    const service = makeService(
      vi.fn(() => Promise.reject(new RobloxApiError(403, {}))),
    );
    const retireCookie = vi.spyOn(service, "retireCookie");

    await expect(
      service.executeWithCookieRetry(
        BOT_ID,
        () => Promise.reject(new RobloxApiError(401, {})),
        1,
      ),
    ).rejects.toThrow();
    expect(retireCookie).toHaveBeenCalled();
  });

  it("consumes an attempt per failure and throws the last one", async () => {
    const service = makeService();
    const operation = vi.fn().mockRejectedValue(new RobloxApiError(429, {}));

    await expect(
      service.executeWithCookieRetry(BOT_ID, operation, 3),
    ).rejects.toBeInstanceOf(RobloxApiError);
    expect(operation).toHaveBeenCalledTimes(3);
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

// The operator-facing half of the fix: a retirement takes a bot off Roblox entirely, so the page has
// to name the bot and say so. None of this was asserted before.
describe("retirement alert", () => {
  it("names the bot and routes to the VIP server webhook", async () => {
    const service = makeService();
    service.retireCookie(BOT_ID, COOKIES[0].cookie, "HTTP 401");
    await new Promise((resolve) => setImmediate(resolve));

    const [message, webhook] =
      notificationsSpy.sendAlertNotification.mock.calls[0];
    expect(message).toContain("boxswap1");
    expect(message).toContain("HTTP 401");
    expect(webhook).toBe(VIP_SERVER_WEBHOOK);
  });

  it("says the bot is offline only once every cookie on file is refused", async () => {
    const service = makeService();
    service.retireCookie(BOT_ID, COOKIES[0].cookie, "HTTP 401");
    await new Promise((resolve) => setImmediate(resolve));
    expect(
      notificationsSpy.sendAlertNotification.mock.calls[0][0],
    ).not.toContain("OFFLINE");

    service.retireCookie(BOT_ID, COOKIES[1].cookie, "HTTP 401");
    await new Promise((resolve) => setImmediate(resolve));
    expect(notificationsSpy.sendAlertNotification.mock.calls[1][0]).toContain(
      "OFFLINE",
    );
  });
});

describe("rotation", () => {
  it("moves to the next cookie once the first is refused", async () => {
    const service = makeService(DEAD);
    const seen: string[] = [];

    await expect(
      service.executeWithCookieRetry(
        BOT_ID,
        (cookie) => {
          seen.push(cookie.cookie);
          return Promise.reject(new RobloxApiError(401, {}));
        },
        2,
      ),
    ).rejects.toThrow();

    expect(seen).toEqual([COOKIES[0].cookie, COOKIES[1].cookie]);
  });

  it("gives up once Roblox has refused every cookie, however many attempts are left", async () => {
    const service = makeService(DEAD);
    const operation = vi.fn().mockRejectedValue(new RobloxApiError(401, {}));

    await expect(
      service.executeWithCookieRetry(BOT_ID, operation, 10),
    ).rejects.toThrow(/refused every cookie/);
    expect(operation).toHaveBeenCalledTimes(COOKIES.length);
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
    service.retireCookie(BOT_ID, COOKIES[0].cookie, "HTTP 401");

    // The operator edited cookie-a in place: same row id, new value
    const prisma = {
      botCookie: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ ...COOKIES[0], cookie: ".ROBLOSECURITY-new" }]),
        count: vi.fn().mockResolvedValue(1),
      },
      bot: { findUnique: vi.fn().mockResolvedValue({ name: "boxswap1" }) },
    } as unknown as PrismaService;
    Object.assign(service, { prisma });

    expect((await service.getValidCookie(BOT_ID)).cookie).toBe(
      ".ROBLOSECURITY-new",
    );
  });
});
