import "dotenv/config";
import type http from "node:http";
import type { NextFunction, Request, Response } from "express";
import express from "express";
import morgan from "morgan";
import { cloneEmulator } from "./clone.js";
import { config } from "./config.js";
import { MuMuManager } from "./manager.js";

const manager = new MuMuManager({ mumuPath: config.mumuPath });

// MuMuManager has one global player list, and cloneEmulator() finds the new VM
// by diffing that list before/after — so clones must run strictly one at a time.
let cloneInFlight = false;

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(morgan("combined"));

// Shared-key auth — the central bot sends the key in the `x-agent-key` header.
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.path === "/health") return next();
  if (req.get("x-agent-key") !== config.authKey) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
});

app.get("/health", (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.get("/info", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await manager.getAllInfo());
  } catch (err) {
    next(err);
  }
});

app.post("/clone", async (req: Request, res: Response, next: NextFunction) => {
  // Falls back to this host's configured template VM when no source is given.
  const given = req.body?.sourceAdbPort;
  const sourceAdbPort =
    given !== undefined ? Number(given) : config.templateAdbPort;
  if (
    sourceAdbPort === undefined ||
    !Number.isInteger(sourceAdbPort) ||
    sourceAdbPort <= 0
  ) {
    res.status(400).json({
      error:
        given !== undefined
          ? `sourceAdbPort must be a positive integer — got ${JSON.stringify(given)}`
          : "no sourceAdbPort given and no MUMU_TEMPLATE_ADB_PORT configured on this host",
    });
    return;
  }

  const name = typeof req.body?.name === "string" ? req.body.name : undefined;

  if (cloneInFlight) {
    res
      .status(409)
      .json({ error: "A clone is already in progress on this host" });
    return;
  }

  cloneInFlight = true;
  try {
    const result = await cloneEmulator(manager, {
      sourceAdbPort,
      launch: req.body?.launch === true,
      name,
    });
    res.json(result);
  } catch (err) {
    next(err);
  } finally {
    cloneInFlight = false;
  }
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = err instanceof Error ? err.message : "Internal Server Error";
  console.error("mumu-agent error:", err);
  res.status(500).json({ error: message });
});

const server: http.Server = app.listen(config.port, () => {
  console.log(`mumu-agent listening on port ${config.port}`);
});

server.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") {
    console.error(`Port ${config.port} is already in use`);
    process.exit(1);
  }
  throw err;
});

function gracefulShutdown(signal: string) {
  console.log(`Received ${signal}, shutting down`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000);
}

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));
