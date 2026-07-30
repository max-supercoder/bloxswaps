import { commands } from "@botops/src/lib/api/commands";
import { ApiError } from "@botops/src/lib/api/instance";
import { useFeedStore } from "@botops/src/stores/feed";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { auditKeys } from "../audit/useAuditQuery";
import { eventKeys } from "../events/useEventsQuery";
import { fleetKeys } from "../fleet/useFleetQuery";
import { lobbyKeys } from "../lobby/useLobbyQuery";

// The ack carries no new state, so every affected cache is refetched rather than set
export const useRunCommand = () => {
  const queryClient = useQueryClient();
  const paused = useFeedStore((state) => state.paused);
  const pushToast = useOverlaysStore((state) => state.pushToast);

  return useMutation({
    mutationFn: commands.run,
    onSuccess: ({ message }, command) => {
      // The audit log is stamped in wall-clock, so it refreshes whatever the feed is doing
      queryClient.invalidateQueries({ queryKey: auditKeys.all });

      // invalidateQueries ignores refetchInterval, so the pause gate has to be repeated here
      if (!paused) {
        queryClient.invalidateQueries({ queryKey: fleetKeys.all });
        queryClient.invalidateQueries({ queryKey: eventKeys.all });
        queryClient.invalidateQueries({ queryKey: lobbyKeys.all });
      }

      pushToast({ tone: "success", title: command.name, body: message });
    },
    onError: (error, command) => {
      // The api layer prefixes its log copy onto the gateway's sentence — the toast wants it bare
      const prefix = `Failed to run ${command.name}: `;
      const detail = error.message.startsWith(prefix)
        ? error.message.slice(prefix.length)
        : null;

      // A 504 means it WAS sent — "Command not run" invites a retry that fires the restart twice
      const timedOut = error instanceof ApiError && error.status === 504;

      pushToast({
        tone: timedOut ? "warning" : "danger",
        title: timedOut ? "No answer yet" : "Command not run",
        body:
          detail ??
          "The bot service did not acknowledge it. Check the bot's state before sending it again.",
      });
    },
  });
};
