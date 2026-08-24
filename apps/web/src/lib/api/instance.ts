import axios, { type InternalAxiosRequestConfig, isAxiosError } from "axios";

// Set once by the auth store. Lets a dead session clear app state without lib/api importing the
// store, which would be a cycle.
let onSessionExpired: (() => void) | null = null;
export const setOnSessionExpired = (handler: () => void) => {
  onSessionExpired = handler;
};

const REFRESH_PATH = "/auth/refresh";

// Retried at most once, so a genuinely rejected token surfaces instead of looping
type RetriableConfig = InternalAxiosRequestConfig & { retried?: boolean };

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URI,
  // Still needed: the refresh cookie must ride along on /auth/refresh and /auth/logout
  withCredentials: true,
  timeout: 10_000,
  headers: {
    "Cache-Control": "no-cache",
    Pragma: "no-cache",
  },
});

/**
 * The bearer token, in memory only and never persisted. It lives here rather than in the auth store
 * because lib/api cannot import stores/auth - the store already imports this module, and the cycle
 * breaks initialisation. Nothing renders from the token, so it is transport state, not UI state.
 */
let accessToken: string | null = null;

export const setAccessToken = (token: string | null) => {
  accessToken = token;
};

export const getAccessToken = () => accessToken;

// Read per request rather than captured once - the token is replaced on every refresh
api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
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

/**
 * The one refresh that may be in flight. Refreshing rotates the cookie, so a second concurrent
 * call would arrive after the first has already spent it and be rejected - logging the user out
 * mid-session. Every 401 awaits this same promise instead of starting its own.
 */
let refreshInFlight: Promise<string> | null = null;

export function refreshAccessToken(): Promise<string> {
  refreshInFlight ??= api
    .post<ApiResponse<{ accessToken: string }>>(REFRESH_PATH)
    .then((response) => {
      const token = response.data.data.accessToken;
      setAccessToken(token);
      return token;
    })
    .finally(() => {
      refreshInFlight = null;
    });

  return refreshInFlight;
}

/**
 * An expired access token is a routine event, not a failure - it lasts 15 minutes and the user
 * keeps browsing. Trade the refresh cookie for a new token and replay the request once.
 */
api.interceptors.response.use(undefined, async (error: unknown) => {
  if (!isAxiosError(error) || error.response?.status !== 401) throw error;

  const config = error.config as RetriableConfig | undefined;
  // A 401 from the refresh call itself means the cookie is gone - there is nothing left to try
  if (!config || config.retried || config.url?.endsWith(REFRESH_PATH))
    throw error;

  config.retried = true;

  let token: string;
  try {
    token = await refreshAccessToken();
  } catch {
    setAccessToken(null);
    onSessionExpired?.();
    throw error;
  }

  config.headers.Authorization = `Bearer ${token}`;
  return api(config);
});

export const isNotFound = (error: unknown): boolean =>
  isAxiosError(error) && error.response?.status === 404;

export const isConflict = (error: unknown): boolean =>
  isAxiosError(error) && error.response?.status === 409;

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
  const errorMessage =
    message && (error as Error).message
      ? `${message}: ${(error as Error).message}`
      : (error as Error).message || message || "An unknown error occurred";
  return new ApiError(errorMessage);
};
