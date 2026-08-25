/// What the load balancer polls. Deliberately touches nothing: a health check that queries the
/// database takes the whole service out when the database is merely slow.
export function GET() {
  return new Response("ok", { headers: { "cache-control": "no-store" } });
}
