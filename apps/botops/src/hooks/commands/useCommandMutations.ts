import { commands } from "@botops/src/lib/api/commands";
import { ApiError } from "@botops/src/lib/api/instance";
import { useFeedStore } from "@botops/src/stores/feed";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { auditKeys } from "../audit/useAuditQuery";
import { eventKeys } from "../events/useEventsQuery";
import { fleetKeys } from "../fleet/useFleetQuery";
import { lobbyKeys } from "../lobby/useLobbyQuery";

// The gateway acks with a message and nothing else — the sweeps ack the moment they start, so the
// new state is never in the response and every affected cache has to be refetched rather than set.
export const useRunCommand = () => {
  const queryClient = useQueryClient();
  const paused = useFeedStore((state) => state.paused);
  const pushToast = useOverlaysStore((state) => state.pushToast);

  return useMutation({
    mutationFn: commands.run,
    onSuccess: ({ message }, command) => {
      // The audit log is stamped in wall-clock, so it refreshes whatever the feed is doing
      queryClient.invalidateQueries({ queryKey: auditKeys.all });

      // invalidateQueries refetches an active query whatever its refetchInterval says, so the pause
      // gate on the three clock-relative polls has to be repeated here: a snapshot landing after the
      // pause is read against a frozen clock and clamps every age on screen to 0s.
      if (!paused) {
        queryClient.invalidateQueries({ queryKey: fleetKeys.all });
        queryClient.invalidateQueries({ queryKey: eventKeys.all });
        queryClient.invalidateQueries({ queryKey: lobbyKeys.all });
      }

      pushToast({ tone: "success", title: command.name, body: message });
    },
    onError: (error, command) => {
      // The api layer prefixes its own log copy onto the gateway's sentence — the toast shows the
      // sentence alone, and a message without the prefix never reached the gateway to get one.
      const prefix = `Failed to run ${command.name}: `;
      const detail = error.message.startsWith(prefix)
        ? error.message.slice(prefix.length)
        : null;

      // A 504 means the command WAS sent and the bot service did not answer in time. Titling that
      // "Command not run" and inviting a retry is how a restart gets fired twice, the second
      // force-clearing the first mid-launch.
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
