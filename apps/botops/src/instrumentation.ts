// Next runs this once per server process before the first request — the only place a background
// loop can start without a request to hang it off. Imported lazily so the edge runtime, which has
// neither Prisma nor a Redis socket, never pulls the sweep into its bundle.
export const register = async () => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startAlertWatcher } = await import(
    "@botops/src/server/alert-watcher"
  );
  startAlertWatcher();
};
