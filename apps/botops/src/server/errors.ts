// Anything a route handler throws that already knows its HTTP status. Everything else is a 500.
//
// `expose` marks a message as written FOR the operator rather than about our internals. A 5xx is
// withheld by default because it can carry a Redis key, an internal URL or a driver stack — but a
// command that timed out or that the gateway does not implement is a 5xx whose message is the only
// thing that tells the operator what to do next, and withholding it is what makes someone retry a
// restart that is still running.
export class RouteError extends Error {
  status: number;
  expose: boolean;

  constructor(message: string, status: number, expose = false) {
    super(message);
    this.name = "RouteError";
    this.status = status;
    this.expose = expose;
  }
}
