import { botStateEventStream } from "@botops/src/server/bot-state-stream";
import { authorize, errorResponse } from "@botops/src/server/route";

// Straight from this server's own Redis subscriber to the operator's browser. apps/api is never in
// this path: its SSE fan-out already serves every public user and is a suspected cause of the CPU it
// sits at, and botops has a server of its own precisely so a handful of operators cost it nothing.
export const GET = async (request: Request) => {
  try {
    await authorize(request.headers);
    return new Response(await botStateEventStream(), {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        // nginx buffers a proxied response by default, which holds every event until the stream ends
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return errorResponse(request, error);
  }
};
