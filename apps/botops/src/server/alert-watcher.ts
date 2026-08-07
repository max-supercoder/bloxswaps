import type { Bot } from "@bloxswaps/database";
import { ROUTES } from "@botops/src/constants/nav";
import {
  ALERT_STATUSES,
  ALERT_SWEEP_INTERVAL_MS,
  BOT_ALERT_COOLDOWN_SECONDS,
  COOKIE_ALERT_COOLDOWN_SECONDS,
  COOKIE_SUSPECT_STATUSES,
  HOST_ALERT_COOLDOWN_SECONDS,
  HOST_ALERT_NAME_LIMIT,
  HOST_ROLLUP_THRESHOLD,
  HOST_ROLLUP_WINDOW_SECONDS,
  HOST_TROUBLE_STATUSES,
  PUSH_KEY_PREFIX,
} from "@botops/src/constants/notifications";
import {
  botsNeedingAttention,
  deriveBotStatus,
} from "@botops/src/lib/bot-status";
import type { BotState } from "@botops/src/types/bot-state";
import type { CookieCheck } from "@botops/src/types/cookie-check";
import type { AlertKind, PushPayload } from "@botops/src/types/notification";
import { checkCookie } from "./cookie-check";
import { readBotCookies } from "./cookies";
import { readBotStates } from "./fleet";
import { broadcastPush, pushConfigured } from "./push-sender";
import { readSubscriptions } from "./push-subscriptions";
import { getRedis } from "./redis";

// What a live check could prove about a bot's credentials. Null is a reading — every cookie on file
// answered and none of them was refused — not a failure to look.
type CookieTrouble = {
  state: "banned" | "invalid";
  message: CookieCheck["message"];
};

// The label rides along so the rollup never has to index into a list to name the host
type HostGroup = { host: BotState["host"]; bots: BotState[] };

// Whoever wins the SET sends. That is the cooldown AND the reason two botops tasks sweeping the
// same fleet send one notification between them rather than one each.
const claim = async (
  kind: AlertKind,
  id: Bot["id"] | Bot["ip"],
  seconds: number,
): Promise<boolean> => {
  const redis = await getRedis();
  const won = await redis.set(
    `${PUSH_KEY_PREFIX}sent:${kind}:${id}`,
    String(Date.now()),
    { condition: "NX", expiration: { type: "EX", value: seconds } },
  );
  return won !== null;
};

const hostRollupKey = (ip: Bot["ip"]) => `${PUSH_KEY_PREFIX}host:${ip}`;

// Outlives the sweep that set it so that when one bot on a rolled-up host recovers, the ones still
// broken drop under the threshold and start paging one by one under the host notification.
const markHostRollup = async (ip: Bot["ip"], troubled: number) => {
  const redis = await getRedis();
  await redis.set(hostRollupKey(ip), String(troubled), {
    expiration: { type: "EX", value: HOST_ROLLUP_WINDOW_SECONDS },
  });
};

const hostRolledUp = async (ip: Bot["ip"]): Promise<boolean> => {
  const redis = await getRedis();
  return (await redis.exists(hostRollupKey(ip))) === 1;
};

const readCookieTrouble = async (
  botId: Bot["id"],
): Promise<CookieTrouble | null> => {
  const cookies = await readBotCookies(botId);
  if (cookies.length === 0) return null;

  const checks: CookieCheck[] = [];
  for (const { cookie } of cookies) {
    checks.push(await checkCookie(botId, cookie));
  }

  // One rejected cookie is what rotation is for; every one rejected is a bot that cannot log in
  if (!checks.every((check) => check.state === "rejected")) return null;

  // `state` already separated a challenge 403 from a refusal, so the status only tells them apart
  const banned = checks.find((check) => check.status === 403);
  return banned
    ? { state: "banned", message: banned.message }
    : { state: "invalid", message: checks[0]?.message ?? null };
};

const botAlert = (bot: BotState): PushPayload => ({
  title: `${bot.name} is offline`,
  body: `${bot.host} · its websocket to the bot service is closed`,
  tag: `bot:${bot.botId}`,
  url: ROUTES.bot(bot.botId),
});

const cookieAlert = (bot: BotState, trouble: CookieTrouble): PushPayload => ({
  title:
    trouble.state === "banned"
      ? `${bot.name} is banned`
      : `${bot.name} cannot log in`,
  body:
    trouble.message ??
    (trouble.state === "banned"
      ? "Roblox answered 403 — the account is banned or restricted"
      : "Roblox rejected every cookie on file"),
  tag: `cookie:${bot.botId}`,
  url: ROUTES.bot(bot.botId),
});

const hostAlert = (ip: Bot["ip"], group: HostGroup): PushPayload => {
  const named = group.bots
    .slice(0, HOST_ALERT_NAME_LIMIT)
    .map((bot) => bot.name);
  const rest = group.bots.length - named.length;
  return {
    title: `${group.host} has ${group.bots.length} bots in trouble`,
    body: rest > 0 ? `${named.join(", ")} and ${rest} more` : named.join(", "),
    tag: `host:${ip}`,
    url: ROUTES.fleet,
  };
};

const send = async (payload: PushPayload) => {
  const delivered = await broadcastPush(payload);
  console.info("botops alert sent", { tag: payload.tag, delivered });
};

// `unknown` is a bot that stopped publishing, which on its own proves nothing — deriveBotStatus
// keeps it out of needsAttention for exactly that reason. Several at once on one host is the only
// shape that means the host itself went, so they are grouped here and never alerted individually.
const groupTrouble = (bots: BotState[]): Map<Bot["ip"], HostGroup> => {
  const byHost = new Map<Bot["ip"], HostGroup>();
  for (const bot of bots) {
    if (!HOST_TROUBLE_STATUSES.has(deriveBotStatus(bot))) continue;
    const group = byHost.get(bot.ip) ?? { host: bot.host, bots: [] };
    group.bots.push(bot);
    byHost.set(bot.ip, group);
  }
  return byHost;
};

const alertHosts = async (
  byHost: Map<Bot["ip"], HostGroup>,
): Promise<Set<Bot["ip"]>> => {
  const rolledUp = new Set<Bot["ip"]>();

  for (const [ip, group] of byHost) {
    if (group.bots.length < HOST_ROLLUP_THRESHOLD) {
      if (await hostRolledUp(ip)) rolledUp.add(ip);
      continue;
    }

    rolledUp.add(ip);
    await markHostRollup(ip, group.bots.length);
    if (await claim("host", ip, HOST_ALERT_COOLDOWN_SECONDS)) {
      await send(hostAlert(ip, group));
    }
  }
  return rolledUp;
};

const alertBots = async (bots: BotState[], rolledUp: Set<Bot["ip"]>) => {
  for (const bot of bots) {
    if (rolledUp.has(bot.ip)) continue;
    if (!ALERT_STATUSES.has(deriveBotStatus(bot))) continue;
    if (!(await claim("bot", bot.botId, BOT_ALERT_COOLDOWN_SECONDS))) continue;
    await send(botAlert(bot));
  }
};

// Roblox is only asked about a bot already failing to be where it should be, and the claim is taken
// before the call rather than after it: winning it means this sweep owns that bot's live calls for
// the window, so a clean answer paces the next check too.
const alertCookies = async (bots: BotState[], rolledUp: Set<Bot["ip"]>) => {
  for (const bot of botsNeedingAttention(bots)) {
    // A host that just rolled up explains its own bots; their credentials are not the problem
    if (rolledUp.has(bot.ip)) continue;
    if (!COOKIE_SUSPECT_STATUSES.has(deriveBotStatus(bot))) continue;
    if (!(await claim("cookie", bot.botId, COOKIE_ALERT_COOLDOWN_SECONDS))) {
      continue;
    }

    // A cookie check is a live call through the proxy — one bot's timeout must not end the sweep
    const trouble = await readCookieTrouble(bot.botId).catch(
      (error: unknown) => {
        console.error("botops cookie probe failed", {
          botId: bot.botId,
          error,
        });
        return null;
      },
    );
    if (!trouble) continue;
    await send(cookieAlert(bot, trouble));
  }
};

const sweep = async () => {
  // No device to tell, and a cookie check costs a live call through the proxy — do not spend it
  if ((await readSubscriptions()).length === 0) return;

  // A disabled bot is parked on purpose, so nothing about it is ever an incident
  const bots = (await readBotStates()).filter((bot) => bot.enabled);
  const rolledUp = await alertHosts(groupTrouble(bots));

  await alertBots(bots, rolledUp);
  await alertCookies(bots, rolledUp);
};

let started = false;
let sweeping = false;

const runSweep = async () => {
  // A sweep waiting on Roblox can outlive its interval, and two of them would read the same fleet
  if (sweeping) return;
  sweeping = true;
  try {
    await sweep();
  } catch (error) {
    console.error("botops alert sweep failed", error);
  } finally {
    sweeping = false;
  }
};

// Guarded on `started` rather than `timer`: the unconfigured path sets no timer, so guarding on one
// would let every extra call log again instead of once.
export const startAlertWatcher = () => {
  if (started) return;
  started = true;
  if (!pushConfigured()) {
    console.info(
      "botops push alerts are off — WEB_PUSH_PUBLIC_KEY and WEB_PUSH_PRIVATE_KEY are not set",
    );
    return;
  }

  // The handle is dropped on purpose. Next installs its own SIGTERM/SIGINT handler and ends cleanup
  // with process.exit(0), which does not wait on pending timers - so keeping the handle to clear it,
  // or unref-ing it, would change nothing about shutdown. A sweep that starts inside that cleanup
  // window fails against a closing Redis and is caught and logged by runSweep.
  setInterval(() => void runSweep(), ALERT_SWEEP_INTERVAL_MS);
  console.info(
    `botops push alerts armed — sweeping the fleet every ${ALERT_SWEEP_INTERVAL_MS / 1000}s`,
  );
};
