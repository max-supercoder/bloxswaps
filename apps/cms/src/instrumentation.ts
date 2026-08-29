import { SCHEDULE_TICK_MS } from "@cms/constants/content";

/**
 * Next.js calls this once per server process. It is the only place in the app with a clock, so it
 * is where the schedule lives: nothing else ever reads `scheduledFor` back, and without it a
 * scheduled post sits at its date forever.
 *
 * In process rather than on a queue because the service runs a single task. Two would each run
 * this loop; `updateStatus` returns early on a post that is already published, so the cost of the
 * overlap during a rolling deploy is a duplicate line in the activity feed, not a double publish.
 */
export async function register() {
  // The edge runtime has no database client, and this module is loaded in both.
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { publishDuePosts } = await import("@cms/lib/admin/scheduled");

  const tick = async () => {
    try {
      await publishDuePosts();
    } catch (error) {
      // Never throw out of the timer: an unhandled rejection here takes the server down, and a
      // failed sweep is only a late publish.
      console.error(`Schedule tick failed: ${(error as Error).message}`);
    }
  };

  // `unref` so the timer never holds the process open on shutdown.
  setInterval(tick, SCHEDULE_TICK_MS).unref();
  await tick();
}
