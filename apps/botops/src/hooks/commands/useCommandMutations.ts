import { commands } from "@botops/src/lib/api/commands";
import { ApiError } from "@botops/src/lib/api/instance";
import { useFeedStore } from "@botops/src/stores/feed";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { fleetKeys } from "../fleet/useFleetQuery";
import { inventoryKeys } from "../inventory/useBotInventory";
import { lobbyKeys } from "../lobby/useLobbyQuery";

// The ack carries no new state, so every affected cache is refetched rather than set
export const useRunCommand = () => {
  const queryClient = useQueryClient();
  const paused = useFeedStore((state) => state.paused);
  const pushToast = useOverlaysStore((state) => state.pushToast);

  return useMutation({
    mutationFn: commands.run,
    onSuccess: ({ message }, command) => {
      // invalidateQueries ignores refetchInterval, so the pause gate has to be repeated here
      if (!paused) {
        queryClient.invalidateQueries({ queryKey: fleetKeys.all });
        queryClient.invalidateQueries({ queryKey: lobbyKeys.all });
        // clearBotInventory and syncBotInventory both rewrite the redis hash the tab reads
        queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
      }

      pushToast({ tone: "success", title: command.name, body: message });
    },
    onError: (error) => {
      // A 504 means it WAS sent — "Command not run" invites a retry that fires the restart twice
      const timedOut = error instanceof ApiError && error.status === 504;

      pushToast({
        tone: timedOut ? "warning" : "danger",
        title: timedOut ? "No answer yet" : "Command not run",
        body:
          (error instanceof ApiError ? error.detail : null) ??
          "The bot service did not acknowledge it. Check the bot's state before sending it again.",
      });
    },
  });
};
