interface RobloxErrorBody {
  errors?: Array<{ message?: string }>;
  error?: string;
}

function extractMessage(body: unknown): string {
  if (typeof body === "string") return body;
  if (body && typeof body === "object") {
    const { errors, error } = body as RobloxErrorBody;
    if (errors?.[0]?.message) return errors[0].message;
    if (error) return error;
  }
  try {
    // JSON.stringify(undefined) returns undefined; circular refs throw.
    return JSON.stringify(body) ?? String(body);
  } catch {
    return String(body);
  }
}

export class RobloxApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown) {
    super(`Roblox API ${status}: ${extractMessage(body)}`);
    this.name = "RobloxApiError";
    this.status = status;
    this.body = body;
  }
}
