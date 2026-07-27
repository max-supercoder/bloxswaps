import type { Operator } from "@botops/src/types/operator";
import { NextResponse } from "next/server";
import { verifyAccess } from "./access";
import { RouteError } from "./errors";

// Every route handler verifies the Access assertion and the operator's role first, then serves its
// payload inside the { success, message, data } envelope the api client unwraps — the same shape
// apps/web uses. The console's own gate is a server component, so it never covers /api/*: without
// this check any identity Access admits could read the whole fleet over JSON.
export const respond = async <T>(
  request: Request,
  read: (operator: Operator) => Promise<T>,
) => {
  try {
    const operator = await verifyAccess(request.headers);
    if (operator.role === "none") {
      throw new RouteError(
        `${operator.email} has no admin or moderator role on Bloxswaps`,
        403,
      );
    }

    return NextResponse.json({ success: true, data: await read(operator) });
  } catch (error) {
    // A 5xx message is ours and can carry a Redis key, an internal URL or a driver stack, so the
    // browser gets one generic line and the detail stays in the server log. A 4xx is the operator's
    // own bad input or a missing record, where the specific message is the whole point — as is any
    // 5xx explicitly marked `expose`, which is written for the operator rather than about us.
    const withheld =
      !(error instanceof RouteError) || (error.status >= 500 && !error.expose);

    if (withheld) {
      console.error("botops route error", request.url, error);
      return NextResponse.json(
        {
          success: false,
          message: "Something went wrong on our side — check the botops logs",
        },
        { status: error instanceof RouteError ? error.status : 500 },
      );
    }

    // Still worth a log line — a timed-out command is an incident even though the operator sees it
    if (error.status >= 500)
      console.error("botops route error", request.url, error);

    return NextResponse.json(
      { success: false, message: error.message },
      { status: error.status },
    );
  }
};
