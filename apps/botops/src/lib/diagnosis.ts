import {
  EMULATOR_REBOOT_ON_ATTEMPT,
  EMULATOR_RESTART_TIMEOUT_MS,
} from "@bloxswaps/common";
import type { BotState } from "@botops/src/types/bot-state";
import type { HostState } from "@botops/src/types/host-state";
import { deriveBotStatus } from "./bot-status";
import { formatHostPort, pluralize, secondsSince } from "./format";

export type DiagnosisFixKind =
  | "rdp"
  | "emulator"
  | "restart"
  | "vipRestart"
  | "drain";

// @phosphor-icons/react export names — a union so the icon registry has to cover every one
export type DiagnosisFixIcon =
  | "ArrowClockwise"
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

// A null input never gets a default — a confident headline off an absent reading is worse than none
export function diagnose(
  state: BotState,
  host: HostState,
  fleet: BotState[],
  now: number,
): Diagnosis {
  const { snapshot } = state;
  if (!snapshot) {
    return {
      headline: "This bot is not reporting",
      explanation:
        "It has published no state at all — not a closed socket, not an idle app, nothing. Everything above comes off the roster in Postgres, which says only that the bot exists. Open the host and read the emulator's screen; the commands on this page stay held until the bot service reports for it.",
      fix: { kind: "rdp", label: "Open host", icon: "MonitorArrowUp" },
    };
  }

  const status = deriveBotStatus(state);
  const heartbeat =
    snapshot.ws.lastPongAt === null
      ? null
      : secondsSince(snapshot.ws.lastPongAt, now);

  if (status === "down") {
    if (host.adbOk === false) {
      const onHost = fleet.filter((bot) => bot.ip === host.ip);
      const dark = onHost.filter(
        (bot) => deriveBotStatus(bot) === "down",
      ).length;
      return {
        headline: "The host lost adb, not the bot",
        explanation: `adb connect ${formatHostPort(host.ip, state.adbPort)} never reaches device state, and ${dark} of ${onHost.length} bots on ${host.label} are dark. If MuMu's adb-remote setting is off, a power-cycle can never confirm over adb — a human has to open the host.`,
        fix: { kind: "rdp", label: "Open host", icon: "MonitorArrowUp" },
      };
    }

    if (snapshot.recovery === null) {
      return {
        headline: "The socket is closed",
        explanation: `This bot is not reporting how many times the reconnect loop has already relaunched it, so we cannot say whether it is one attempt from a power-cycle or has only just dropped. Start with a relaunch — it is cheap. At attempt ${EMULATOR_REBOOT_ON_ATTEMPT} the loop power-cycles the guest on its own, and that costs ${EMULATOR_RESTART_TIMEOUT_MS / 1000}s of boot, one restart at a time per host.`,
        fix: { kind: "restart", label: "Restart bot", icon: "ArrowClockwise" },
      };
    }

    return {
      headline: "Two relaunches failed — next step is a power-cycle",
      explanation: `Attempt ${snapshot.recovery.attempt} of ${EMULATOR_REBOOT_ON_ATTEMPT}. At attempt ${EMULATOR_REBOOT_ON_ATTEMPT} the reconnect loop stops relaunching the app and power-cycles the guest instead, because a crash-looping app can't be fixed by another launch. Budget ${EMULATOR_RESTART_TIMEOUT_MS / 1000}s for boot; one restart at a time per host.`,
      fix: { kind: "emulator", label: "Power-cycle emulator", icon: "Power" },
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
        "The socket is open — that much this bot is reporting. It is not reporting whether it is in MM2 or in the VIP server it owns, so we cannot tell live from not in game from wrong lobby, and any headline here would be a guess. Open the host and read the emulator's screen.",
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
        ? "The socket is open, but the bot is not reporting its last pong, so we cannot quote a heartbeat age"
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
  // An absent lobby means the bot reports it as gone, not that nobody is in it — it counts itself
  const lobby =
    snapshot.lobby === null
      ? "lobby occupancy not reported"
      : `in its own lobby with ${pluralize(snapshot.lobby.count, "player")}`;

  return {
    headline: "Healthy",
    explanation: `${socket}, ${lobby}, ${pluralize(state.cookieCount, "cookie")} on file.`,
    fix: { kind: "restart", label: "Restart anyway", icon: "ArrowClockwise" },
  };
}
