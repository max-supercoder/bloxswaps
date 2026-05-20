import axios, { isAxiosError } from "axios";

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URI,
  withCredentials: true,
  timeout: 10_000,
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
