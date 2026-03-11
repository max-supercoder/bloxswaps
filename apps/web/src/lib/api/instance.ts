import axios, { isAxiosError } from "axios";

// Create API client with response cache control
export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URI,
  withCredentials: true,
  timeout: 10000, // 10 second timeout
  headers: {
    "Cache-Control": "no-cache",
    Pragma: "no-cache",
  },
});

// Add response interceptor for better error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (isAxiosError(error)) {
      const status = error.response?.status;

      // We will only log 5xx server errors to the console.
      // 4xx client errors are considered expected application states
      // (e.g., 404 Not Found, 401 Unauthorized) and should be handled
      // gracefully in the UI without cluttering the logs.
      if (status && status >= 500) {
        console.error("API Server Error:", error.config?.url, status);
        return Promise.reject(error);
      }

      // Handle expected 404s (like missing affiliate codes) as successful empty responses
      if (status === 404) {
        return Promise.resolve({
          ...error.response,
          data: { data: null },
          status: 200,
        });
      }

      // Reject other 4xx errors (auth, validation, etc.)
      if (status && status >= 400) {
        return Promise.reject(error);
      }

      // Reject all other errors
      return Promise.reject(error);
    } else {
      // Log any non-Axios errors that may have occurred.
      console.error("Unexpected Error:", error);
    }

    return Promise.reject(error);
  },
);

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
