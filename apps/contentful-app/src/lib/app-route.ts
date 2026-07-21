import { NextResponse } from "next/server";
import { UnauthorizedAppRequest, verifyAppRequest } from "./verify-app-request";

interface AppRouteContext {
  body: Record<string, unknown>;
}

/**
 * Wraps an app route: verifies the signed request, then runs the handler and
 * maps thrown errors onto responses. Routes are POST-only, since the signature
 * covers the path without its query string.
 */
export async function handleAppRequest<T>(
  request: Request,
  handler: (context: AppRouteContext) => Promise<T>,
): Promise<NextResponse> {
  const rawBody = await request.text();

  try {
    verifyAppRequest(request, rawBody);
  } catch (error) {
    const status = error instanceof UnauthorizedAppRequest ? 401 : 500;
    return NextResponse.json({ message: (error as Error).message }, { status });
  }

  try {
    const body = rawBody ? JSON.parse(rawBody) : {};
    return NextResponse.json(await handler({ body }));
  } catch (error) {
    return NextResponse.json(
      { message: (error as Error).message },
      { status: 500 },
    );
  }
}

export function requireEntryId(body: Record<string, unknown>): string {
  const entryId = body.entryId;
  if (typeof entryId !== "string" || !entryId)
    throw new Error("entryId is required");
  return entryId;
}
