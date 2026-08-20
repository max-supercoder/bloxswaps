import type { Bot, BotCookie } from "@bloxswaps/database";
import { bots } from "@botops/src/lib/api/bots";
import { formatHostPort } from "@botops/src/lib/format";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import type { CreateBotRequest } from "@botops/src/types/bot-creation";
import type { DisplacedBot } from "@botops/src/types/emulator";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { fleetKeys } from "../fleet/useFleetQuery";

// Fires on every blur of the cookie field, so it is a mutation rather than a query: nothing about a
// pasted credential belongs in a cache key, and there is no stale value worth re-reading.
export const useCheckCookie = () =>
  useMutation({
    mutationFn: (cookie: BotCookie["cookie"]) => bots.checkCookie(cookie),
  });

const displacedNote = (displaced: DisplacedBot[]) =>
  displaced.length === 0
    ? ""
    : ` The port was taken off ${displaced.map((bot) => bot.name).join(", ")}, which now ${displaced.length === 1 ? "has" : "have"} no emulator.`;

export const useCreateBot = () => {
  const queryClient = useQueryClient();
  const pushToast = useOverlaysStore((state) => state.pushToast);

  return useMutation({
    mutationFn: (request: CreateBotRequest) => bots.create(request),
    onSuccess: ({ bot, displaced, probe }) => {
      queryClient.invalidateQueries({ queryKey: fleetKeys.all });
      const target = formatHostPort(bot.ip, bot.adbPort);
      const note = displacedNote(displaced);

      // No port was given, so there was no device to probe — the bot is on the roster unwired
      if (!probe) {
        pushToast({
          tone: displaced.length > 0 ? "warning" : "success",
          title: "Bot created — no emulator yet",
          body: `${bot.name} is on ${target} with no adb port. Wire it once its emulator exists.${note}`,
        });
        return;
      }

      pushToast(
        probe.reachable
          ? {
              tone: displaced.length > 0 ? "warning" : "success",
              title: "Bot created",
              body: `${bot.name} is on the roster, wired to ${target}. It stays disabled until you flip it on in the fleet.${note}`,
            }
          : {
              tone: "warning",
              title: "Bot created — adb did not answer",
              body: `${probe.detail}${note}`,
            },
      );
    },
    onError: (error) =>
      pushToast({
        tone: "danger",
        title: "Nothing created",
        body: error.message,
      }),
  });
};

export const useSetBotEnabled = (botId: Bot["id"]) => {
  const queryClient = useQueryClient();
  const pushToast = useOverlaysStore((state) => state.pushToast);

  return useMutation({
    mutationFn: (enabled: Bot["enabled"]) => bots.setEnabled(botId, enabled),
    onSuccess: ({ enabled }) => {
      queryClient.invalidateQueries({ queryKey: fleetKeys.all });
      pushToast({
        tone: "success",
        title: enabled ? "Bot enabled" : "Bot disabled",
        body: enabled
          ? "The reconnect loop will pick it up again."
          : "The bot service stops reconnecting it. Nothing stops a session already running.",
      });
    },
    onError: (error) =>
      pushToast({
        tone: "danger",
        title: "Nothing changed",
        body: error.message,
      }),
  });
};
