import type { Operator } from "@botops/src/types/operator";
import { NextResponse } from "next/server";
import { verifyAccess } from "./access";
import { RouteError } from "./errors";

// The console's server-component gate never covers /api/*, so every route has to run this itself
export const authorize = async (headers: Headers): Promise<Operator> => {
  const operator = await verifyAccess(headers);
  if (operator.role === "none") {
    throw new RouteError(
      `${operator.email} has no admin or moderator role on Bloxswaps`,
      403,
    );
  }
  return operator;
};

// A 5xx can leak a Redis key or a driver stack, so it is withheld unless marked `expose`
export const errorResponse = (request: Request, error: unknown) => {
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
};

export const respond = async <T>(
  request: Request,
  read: (operator: Operator) => Promise<T>,
) => {
  try {
    const operator = await authorize(request.headers);
    return NextResponse.json({ success: true, data: await read(operator) });
  } catch (error) {
    return errorResponse(request, error);
  }
};
