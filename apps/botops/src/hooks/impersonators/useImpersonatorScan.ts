import { impersonators } from "@botops/src/lib/api/impersonators";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import { useMutation } from "@tanstack/react-query";

// A mutation, not a query: the scan reads every live lobby over the wire, so it runs when an operator
// asks for it rather than on mount or on a timer.
export const useImpersonatorScan = () => {
  const pushToast = useOverlaysStore((state) => state.pushToast);

  return useMutation({
    mutationFn: impersonators.scan,
    onSuccess: (scan) => {
      if (scan.sightings.length > 0) return;
      pushToast({
        tone: "success",
        title: "No impersonators found",
        body: `Checked ${scan.playersChecked} players across ${scan.lobbiesRead} lobbies.`,
      });
    },
    onError: (error) =>
      pushToast({
        tone: "danger",
        title: "The scan did not finish",
        body: error.message,
      }),
  });
};
