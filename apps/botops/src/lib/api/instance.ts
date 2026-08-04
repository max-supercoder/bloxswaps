import axios, { isAxiosError } from "axios";

export const api = axios.create({
  // The console's own route handlers hold the Redis and Socket.IO credentials; the browser never does
  baseURL: "/api",
  withCredentials: true,
  // Reads only — a command passes its own, far longer budget; see COMMAND_REQUEST_TIMEOUT_MS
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
  // The server's own sentence, unprefixed — a toast wants it bare, a log wants the whole message
  detail?: string;

  constructor(message: string, status?: number, detail?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

export const handleError = (error: unknown, message?: string): ApiError => {
  if (isAxiosError(error)) {
    const detail: string | undefined = error.response?.data?.message;
    const errorMessage =
      message && detail
        ? `${message}: ${detail}`
        : detail || message || "An unknown API error occurred";

    return new ApiError(errorMessage, error.response?.status, detail);
  }
  // A rejection is not always an Error — null and primitives reach here too
  const detail = error instanceof Error ? error.message : undefined;
  const errorMessage =
    message && detail
      ? `${message}: ${detail}`
      : detail || message || "An unknown error occurred";
  return new ApiError(errorMessage);
};
