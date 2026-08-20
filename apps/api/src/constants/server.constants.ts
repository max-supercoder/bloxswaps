// Node's HTTP keep-alive must exceed the ALB idle timeout (60s) so the ALB, not Node,
// closes idle backend connections — otherwise the ALB reuses a socket Node already
// closed and the request fails with a 502.
export const SERVER_KEEP_ALIVE_TIMEOUT_MS = 65_000;
// Node requires headersTimeout to be greater than keepAliveTimeout.
export const SERVER_HEADERS_TIMEOUT_MS = 66_000;
