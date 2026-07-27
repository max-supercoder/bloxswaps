import {
  EMULATOR_REBOOT_ON_ATTEMPT,
  EMULATOR_RESTART_TIMEOUT_MS,
} from "@bloxswaps/common";
import type { BotState } from "@botops/src/types/bot-state";
import type { HostState } from "@botops/src/types/host-state";
import { deriveBotStatus } from "./bot-status";
import { daysUntil, formatHostPort, pluralize, secondsSince } from "./format";

export type DiagnosisFixKind =
  | "rdp"
  | "emulator"
  | "restart"
  | "vipRestart"
  | "drain";

// @phosphor-icons/react export names, same convention as NAV_ITEMS — a union rather than a bare
// string so the registry that turns them into components has to cover every one.
export type DiagnosisFixIcon =
  | "ArrowClockwise"
  | "Cookie"
  | "Key"
  | "MonitorArrowUp"
  | "Play"
  | "Power";

export interface DiagnosisFix {
  kind: DiagnosisFixKind;
  label: string;
  icon: DiagnosisFixIcon;
}

export interface Diagnosis {
  headline: string;
  explanation: string;
  fix: DiagnosisFix;
}

// `fleet` is explicit because the adb branch counts the other dark bots on the same host, and `now`
// because the prose quotes a live heartbeat age — neither may come from module state.
//
// Every input this reads is nullable, and a null one never gets a default. `host.adbOk` unmeasured
// is not "adb is down", an unread recovery counter is not "attempt 0", and a bot with no published
// session gets "Not enough data to diagnose" rather than the idle headline. A diagnosis is what an
// operator acts on, so a confident sentence off an absent input is worse than no sentence at all.
export function diagnose(
  state: BotState,
  host: HostState,
  fleet: BotState[],
  now: number,
): Diagnosis {
  const status = deriveBotStatus(state);
  const heartbeat =
    state.ws.lastPongAt === null
      ? null
      : secondsSince(state.ws.lastPongAt, now);

  // Nested rather than three sibling guards so `recovery` narrows — an unmeasured adb flag and an
  // unread attempt counter are separate absences, and each changes the headline, not just a number.
  if (status === "down") {
    if (host.adbOk === false) {
      const onHost = fleet.filter((bot) => bot.ip === host.ip);
      const dark = onHost.filter((bot) => !bot.ws.open).length;
      return {
        headline: "The host lost adb, not the bot",
        explanation: `adb connect ${formatHostPort(host.ip, state.adbPort)} never reaches device state, and ${dark} of ${onHost.length} bots on ${host.label} are dark. If MuMu's adb-remote setting is off, a power-cycle can never confirm over adb — a human has to open the host.`,
        fix: { kind: "rdp", label: "Open host", icon: "MonitorArrowUp" },
      };
    }

    if (state.recovery === null) {
      return {
        headline: "The socket is closed",
        explanation: `Nothing publishes how many times the reconnect loop has already relaunched this bot, so we cannot say whether it is one attempt from a power-cycle or has only just dropped. Start with a relaunch — it is cheap. At attempt ${EMULATOR_REBOOT_ON_ATTEMPT} the loop power-cycles the guest on its own, and that costs ${EMULATOR_RESTART_TIMEOUT_MS / 1000}s of boot, one restart at a time per host.`,
        fix: { kind: "restart", label: "Restart bot", icon: "ArrowClockwise" },
      };
    }

    return {
      headline: "Two relaunches failed — next step is a power-cycle",
      explanation: `Attempt ${state.recovery.attempt} of ${EMULATOR_REBOOT_ON_ATTEMPT}. At attempt ${EMULATOR_REBOOT_ON_ATTEMPT} the reconnect loop stops relaunching the app and power-cycles the guest instead, because a crash-looping app can't be fixed by another launch. Budget ${EMULATOR_RESTART_TIMEOUT_MS / 1000}s for boot; one restart at a time per host.`,
      fix: { kind: "emulator", label: "Power-cycle emulator", icon: "Power" },
    };
  }

  if (status === "auth") {
    return {
      headline: "Roblox rejected the cookie",
      explanation: `${pluralize(state.cookie.inRotation, "cookie")} left in rotation for this bot; the failed one was dropped. Nothing recovers until a fresh .ROBLOSECURITY is injected into the emulator's WebView cookie DB and the app relaunched.`,
      fix: {
        kind: "restart",
        label: "Inject cookie & restart",
        icon: "Cookie",
      },
    };
  }

  if (status === "captcha") {
    return {
      headline: "Captcha gate on login",
      explanation:
        "Roblox is showing a challenge inside the emulator. No API path clears this — someone opens the host, solves it, then the bot relaunches. Planned: the bot writes a captcha flag to Redis so this queue fills itself.",
      fix: { kind: "rdp", label: "Open host", icon: "MonitorArrowUp" },
    };
  }

  if (status === "unknown") {
    return {
      headline: "Not enough data to diagnose",
      explanation:
        "The socket is open and the cookie has not been rejected, but nothing publishes whether this bot is in MM2 or in the VIP server it owns — so we cannot tell live from not in game from wrong lobby. Open the host and read the emulator's screen until the bot service publishes its session.",
      fix: { kind: "rdp", label: "Open host", icon: "MonitorArrowUp" },
    };
  }

  if (status === "drift") {
    return {
      headline: "In MM2, but not in its own VIP server",
      explanation:
        "Socket is up and the bot is in a game, yet it isn't in the private server it owns — usually a rotated join code or a full server. Traders sent to this bot land somewhere it isn't. Reset the VIP server, then restart so it rejoins on the new code.",
      fix: { kind: "vipRestart", label: "Reset VIP + restart", icon: "Key" },
    };
  }

  if (status === "idle") {
    const socket =
      heartbeat === null
        ? "The socket is open, but nothing records the last pong, so we cannot quote a heartbeat age"
        : `Heartbeat is ${heartbeat}s, so the socket is genuinely alive`;
    return {
      headline: "Socket up, no game session",
      explanation: `The bot is talking to us but reports no MM2 session — the app is sitting at the menu or crash-looped after launch. ${socket}. A relaunch is cheap and almost always enough.`,
      fix: { kind: "restart", label: "Restart bot", icon: "ArrowClockwise" },
    };
  }

  if (status === "drain") {
    return {
      headline: "Draining by request",
      explanation:
        "This bot finishes the leg it holds and takes no new ones. Nothing is wrong with it — turn drain off to put it back in rotation.",
      fix: { kind: "drain", label: "Take out of drain", icon: "Play" },
    };
  }

  const socket =
    heartbeat === null ? "Socket open" : `Socket alive at ${heartbeat}s`;
  // An absent lobby key means the lobby is gone, not that nobody is in it — the bot counts itself
  const lobby =
    state.lobby === null
      ? "lobby occupancy not reported"
      : `in its own lobby with ${pluralize(state.lobby.count, "player")}`;
  // A cookie with no recorded expiry is still in rotation, so the sentence says what we know
  const cookie =
    state.cookie.expiresAt === null
      ? "cookie expiry unknown"
      : `cookie good for ${daysUntil(state.cookie.expiresAt, now)} days`;

  return {
    headline: "Healthy",
    explanation: `${socket}, ${lobby}, ${cookie}.`,
    fix: { kind: "restart", label: "Restart anyway", icon: "ArrowClockwise" },
  };
}
