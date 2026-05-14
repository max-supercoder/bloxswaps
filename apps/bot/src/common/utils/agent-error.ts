import axios from "axios";

/**
 * Turn an agent HTTP failure into a specific Error — unwraps the agent's
 * `{ error }` body and status code so callers get a real message instead of
 * a bare "Request failed with status code 500".
 */
export function describeAgentError(
  error: unknown,
  agent: string,
  action: string,
): Error {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const body = error.response?.data as { error?: string } | undefined;
    const detail = body?.error ?? error.message;
    return new Error(
      `${agent} ${action} failed${status ? ` (${status})` : ""}: ${detail}`,
    );
  }
  return error instanceof Error ? error : new Error(String(error));
}
