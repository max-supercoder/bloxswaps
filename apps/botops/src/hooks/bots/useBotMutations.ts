import type { Bot } from "@bloxswaps/database";
import { bots } from "@botops/src/lib/api/bots";
import { formatHostPort } from "@botops/src/lib/format";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import type { CreateBotRequest } from "@botops/src/types/bot-creation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { fleetKeys } from "../fleet/useFleetQuery";

export const useCreateBot = () => {
  const queryClient = useQueryClient();
  const pushToast = useOverlaysStore((state) => state.pushToast);

  return useMutation({
    mutationFn: (request: CreateBotRequest) => bots.create(request),
    onSuccess: ({ bot, probe }) => {
      queryClient.invalidateQueries({ queryKey: fleetKeys.all });
      const target = formatHostPort(bot.ip, bot.adbPort);
      pushToast(
        probe.reachable
          ? {
              tone: "success",
              title: "Bot created",
              body: `${bot.name} is on the roster, wired to ${target}. It stays disabled until you flip it on in the fleet.`,
            }
          : {
              tone: "warning",
              title: "Bot created — adb did not answer",
              body: probe.detail,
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
