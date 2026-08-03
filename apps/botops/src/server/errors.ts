// Anything a route handler throws that already knows its HTTP status. Everything else is a 500.
export class RouteError extends Error {
  status: number;
  // Marks a 5xx message as written FOR the operator — a timeout or a 501 they have to act on
  expose: boolean;

  constructor(message: string, status: number, expose = false) {
    super(message);
    this.name = "RouteError";
    this.status = status;
    this.expose = expose;
  }
}
