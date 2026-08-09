import { NextResponse } from "next/server";

// The load balancer probes the task directly, so this is the one route that cannot require a
// signed identity — an authenticated health check would fail every target and drain the service.
export const GET = () => NextResponse.json({ status: "ok" });
