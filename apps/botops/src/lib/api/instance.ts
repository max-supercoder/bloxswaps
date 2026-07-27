import axios, { isAxiosError } from "axios";

export const api = axios.create({
  // The console's own route handlers — they hold the Redis and Socket.IO credentials, the browser
  // never does. Same origin, so the Cloudflare Access cookie rides along.
  baseURL: "/api",
  withCredentials: true,
  // Reads only. A command waits on the bot service's ack and sets its own, far longer budget —
  // see commandTimeoutMs; a restart legitimately runs for minutes and must not be cut off here.
  timeout: 20_000,
  headers: {
    "Cache-Control": "no-cache",
    Pragma: "no-cache",
  },
});

api.interceptors.response.use(undefined, (error) => {
  if (isAxiosError(error) && (error.response?.status ?? 0) >= 500) {
    console.error(
      "API server error",
      error.config?.url,
      error.response?.status,
    );
  }
  return Promise.reject(error);
});

export class ApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export const handleError = (error: unknown, message?: string): ApiError => {
  if (isAxiosError(error)) {
    const errorMessage =
      message && error.response?.data?.message
        ? `${message}: ${error.response.data.message}`
        : error.response?.data?.message ||
          message ||
          "An unknown API error occurred";

    return new ApiError(errorMessage, error.response?.status);
  }
  // A rejection is not always an Error — null and primitives reach here too, and reading .message
  // off them either throws or reads undefined
  const detail = error instanceof Error ? error.message : undefined;
  const errorMessage =
    message && detail
      ? `${message}: ${detail}`
      : detail || message || "An unknown error occurred";
  return new ApiError(errorMessage);
};
