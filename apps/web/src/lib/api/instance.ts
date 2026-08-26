import type { AccessTokenResponseDto } from "@bloxswaps/dto";
import axios, { type InternalAxiosRequestConfig, isAxiosError } from "axios";
import { useTokenStore } from "../../stores/token";

const REFRESH_PATH = "/auth/refresh";
// Every route under /auth/ is public, so a 401 from one is a rejected credential — a passphrase
// that isn't in the bio, a spent refresh cookie — never a token this interceptor could renew.
const AUTH_PATH = "/auth/";

// Retried at most once, so a genuinely rejected token surfaces instead of looping
type RetriableConfig = InternalAxiosRequestConfig & { retried?: boolean };

// Set once by the auth store. Lets a dead session clear app state without lib/api importing the
// store, which would be a cycle.
let onSessionExpired: (() => void) | null = null;
export const setOnSessionExpired = (handler: () => void) => {
  onSessionExpired = handler;
};

// Also set by the auth store: whether a session is believed to exist. A page load restores that
// belief from sessionStorage or the server long before any token is fetched.
let hasExpectedSession: () => boolean = () => false;
export const setHasExpectedSession = (predicate: () => boolean) => {
  hasExpectedSession = predicate;
};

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

// Read per request rather than captured once — the token is replaced on every refresh
api.interceptors.request.use(async (config) => {
  let { accessToken } = useTokenStore.getState();

  // A page load restores the session but not the token, so buy it once up front rather than let
  // every early request 401 and be replayed. Excluding /auth/ keeps refresh from calling itself.
  if (
    !accessToken &&
    hasExpectedSession() &&
    !config.url?.startsWith(AUTH_PATH)
  )
    accessToken = await refreshAccessToken().catch(() => null);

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

// Requests that 401 together share this one refresh rather than each starting their own
let refreshInFlight: Promise<AccessTokenResponseDto["accessToken"]> | null =
  null;

export function refreshAccessToken(): Promise<
  AccessTokenResponseDto["accessToken"]
> {
  refreshInFlight ??= api
    .post<ApiResponse<AccessTokenResponseDto>>(REFRESH_PATH)
    .then((response) => {
      const { accessToken } = response.data.data;
      useTokenStore.getState().setAccessToken(accessToken);
      return accessToken;
    })
    // Only a 401 means the session is over. A 500 or dropped connection leaves the cookie good,
    // so keep the session and let the next 401 try again.
    .catch((error) => {
      if (isAxiosError(error) && error.response?.status === 401) {
        useTokenStore.getState().setAccessToken(null);
        onSessionExpired?.();
      }
      throw error;
    })
    .finally(() => {
      refreshInFlight = null;
    });

  return refreshInFlight;
}

// A 15 minute token expiring under a browsing user is routine: renew it and replay the request once
api.interceptors.response.use(undefined, async (error: unknown) => {
  if (!isAxiosError(error) || error.response?.status !== 401) throw error;

  const config = error.config as RetriableConfig | undefined;
  if (!config || config.retried || config.url?.startsWith(AUTH_PATH))
    throw error;

  config.retried = true;

  let accessToken: AccessTokenResponseDto["accessToken"];
  try {
    accessToken = await refreshAccessToken();
  } catch {
    // refreshAccessToken owns deciding whether the session is dead; surface the original 401
    throw error;
  }

  config.headers.Authorization = `Bearer ${accessToken}`;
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
