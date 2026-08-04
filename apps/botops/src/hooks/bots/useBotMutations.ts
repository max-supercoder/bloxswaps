import type { Bot } from "@bloxswaps/database";
import { bots } from "@botops/src/lib/api/bots";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { fleetKeys } from "../fleet/useFleetQuery";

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
