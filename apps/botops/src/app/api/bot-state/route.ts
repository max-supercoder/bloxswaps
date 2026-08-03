import { botStateEventStream } from "@botops/src/server/bot-state-stream";
import { authorize, errorResponse } from "@botops/src/server/route";

// This server's own Redis subscriber, never apps/api — its SSE fan-out already serves every user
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
