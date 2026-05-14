import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { loginToRoblox } from "./login";

const PORT = Number(process.env.ROBLOX_AGENT_PORT) || 7799;
const AUTH_KEY = process.env.ROBLOX_AGENT_KEY;
if (!AUTH_KEY) {
  throw new Error("ROBLOX_AGENT_KEY is required — set it in .env");
}

// A login launches a headed Chrome and can run up to 5 min — serialize them so
// a slow login can't pile up browsers and thrash the host.
let loginInFlight = false;

export function startServer(): void {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  // Shared-key auth — the central bot sends the key in the `x-agent-key` header.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === "/health") return next();
    if (req.get("x-agent-key") !== AUTH_KEY) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    next();
  });

  app.get("/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post("/login", async (req: Request, res: Response) => {
    const username =
      typeof req.body?.username === "string" ? req.body.username : "";
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";
    if (!username || !password) {
      res.status(400).json({ error: "username and password are required" });
      return;
    }
    if (loginInFlight) {
      res.status(409).json({ error: "A login is already in progress" });
      return;
    }

    loginInFlight = true;
    try {
      const result = await loginToRoblox(username, password, (m) =>
        console.log(`[login:${username}] ${m}`),
      );
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : "login failed";
      console.error(`[login:${username}] ${message}`);
      res.status(500).json({ error: message });
    } finally {
      loginInFlight = false;
    }
  });

  app.listen(PORT, () =>
    console.log(`roblox-agent HTTP server on port ${PORT}`),
  );
}
