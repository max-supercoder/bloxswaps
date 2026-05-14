const { PORT, AGENT_AUTH_KEY, MUMU_PATH, MUMU_TEMPLATE_ADB_PORT } = process.env;

if (!AGENT_AUTH_KEY?.trim()) {
  throw new Error("AGENT_AUTH_KEY is required — set it in .env");
}

// Parse a port-like env var; throws on a non-port value, undefined when unset.
function parsePort(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const port = Number(value);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(`Invalid port "${value}" — must be an integer 1–65535`);
  }
  return port;
}

export const config = {
  port: parsePort(PORT) ?? 7766,
  authKey: AGENT_AUTH_KEY,
  // Optional override; falls back to the standard MuMu install path (constants.ts).
  mumuPath: MUMU_PATH || undefined,
  // ADB port of the copyable template VM on this host — /clone falls back to
  // this when the request omits sourceAdbPort.
  templateAdbPort: parsePort(MUMU_TEMPLATE_ADB_PORT),
};
