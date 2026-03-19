const fs = require("node:fs");
const path = require("node:path");
const WebSocket = require("ws");

function printUsage() {
  console.log(`Usage:
  pnpm --filter @bloxswaps/bot replay:ws -- --file scripts/examples/trade-id-timeout.sequence.json --bot-id 6069565159 --user-id 5305925299 --username opbloxbm

Options:
  --file <path>         JSON sequence file
  --url <ws-url>        Override websocket URL (default: ws://localhost:<PORT>/bot)
  --port <port>         Override local bot API port
  --bot-id <id>         BOT_ID placeholder and on_connect bot id
  --user-id <id>        USER_ID placeholder
  --username <name>     USERNAME placeholder
  --auth-token <token>  Override BOT_AUTH_TOKEN from apps/bot/.env
  --set KEY=VALUE       Extra placeholder replacement, repeatable
`);
}

function parseArgs(argv) {
  const args = {
    sets: {},
  };

  for (let index = 0; index < argv.length; index += 1) {
    const current = argv[index];

    if (current === "--help" || current === "-h") {
      args.help = true;
      continue;
    }

    if (!current.startsWith("--")) continue;

    const key = current.slice(2);
    const next = argv[index + 1];

    if (key === "set") {
      if (!next || next.startsWith("--")) {
        throw new Error("--set requires KEY=VALUE");
      }
      const equalsIndex = next.indexOf("=");
      if (equalsIndex === -1) {
        throw new Error("--set requires KEY=VALUE");
      }
      const setKey = next.slice(0, equalsIndex);
      const setValue = next.slice(equalsIndex + 1);
      args.sets[setKey] = setValue;
      index += 1;
      continue;
    }

    if (!next || next.startsWith("--")) {
      throw new Error(`--${key} requires a value`);
    }

    args[key] = next;
    index += 1;
  }

  return args;
}

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};

  const env = {};
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const equalsIndex = trimmed.indexOf("=");
    if (equalsIndex === -1) continue;

    const key = trimmed.slice(0, equalsIndex).trim();
    let value = trimmed.slice(equalsIndex + 1).trim();

    const commentIndex = value.indexOf(" #");
    if (commentIndex !== -1) value = value.slice(0, commentIndex).trim();

    value = value.replace(/^['"]|['"]$/g, "");
    env[key] = value;
  }

  return env;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function coercePrimitive(value) {
  if (value === "true") return true;
  if (value === "false") return false;
  // Don't coerce numeric strings — IDs like botId/userId must stay as strings
  return value;
}

function replacePlaceholders(value, replacements) {
  if (Array.isArray(value)) {
    return value.map((entry) => replacePlaceholders(entry, replacements));
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        replacePlaceholders(entry, replacements),
      ]),
    );
  }

  if (typeof value !== "string") return value;

  const exactMatch = value.match(/^\{\{([A-Z0-9_]+)\}\}$/);
  if (exactMatch) {
    const replacement = replacements[exactMatch[1]];
    if (replacement == null) return value;
    return coercePrimitive(replacement);
  }

  return value.replace(/\{\{([A-Z0-9_]+)\}\}/g, (_match, key) => {
    const replacement = replacements[key];
    return replacement == null ? _match : replacement;
  });
}

function timestamp() {
  return new Date().toISOString();
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.file) {
    printUsage();
    process.exit(args.help ? 0 : 1);
  }

  const appRoot = path.resolve(__dirname, "..");
  const envFile = path.join(appRoot, ".env");
  const env = parseEnvFile(envFile);

  const port = args.port ?? env.PORT ?? "3002";
  const authToken = args["auth-token"] ?? env.BOT_AUTH_TOKEN;
  const url = args.url ?? `ws://localhost:${port}/bot`;
  const botId = args["bot-id"];

  if (!botId) {
    throw new Error("--bot-id is required");
  }

  if (!authToken) {
    throw new Error(
      "BOT_AUTH_TOKEN was not found in apps/bot/.env and --auth-token was not provided",
    );
  }

  const sequencePath = path.resolve(appRoot, args.file);
  const sequence = JSON.parse(fs.readFileSync(sequencePath, "utf8"));

  const replacements = {
    BOT_ID: botId,
    USER_ID: args["user-id"] ?? "",
    USERNAME: args.username ?? "",
    ...args.sets,
  };

  console.log(`[${timestamp()}] connect ${url}`);
  const ws = new WebSocket(url);

  ws.on("message", (raw) => {
    const text = raw.toString("utf8");
    try {
      const parsed = JSON.parse(text);
      console.log(`[${timestamp()}] recv ${JSON.stringify(parsed)}`);
    } catch {
      console.log(`[${timestamp()}] recv ${text}`);
    }
  });

  ws.on("close", (code, reason) => {
    console.log(
      `[${timestamp()}] close code=${code} reason=${reason.toString()}`,
    );
  });

  ws.on("error", (error) => {
    console.error(`[${timestamp()}] socket error`, error);
  });

  await new Promise((resolve, reject) => {
    ws.once("open", resolve);
    ws.once("error", reject);
  });

  const connectPayload = {
    type: "on_connect",
    botId,
    id: botId,
    authToken,
  };

  console.log(`[${timestamp()}] send ${JSON.stringify(connectPayload)}`);
  ws.send(JSON.stringify(connectPayload));

  // Wait for on_connect to be processed (server sends bot_state_update back)
  await new Promise((resolve) => {
    ws.once("message", (data) => {
      console.log(`[${timestamp()}] recv ${data.toString()}`);
      resolve();
    });
  });
  console.log(`[${timestamp()}] authenticated, starting sequence`);

  for (const entry of sequence.messages ?? []) {
    const delayMs = Number(entry.delayMs ?? 0);
    if (delayMs > 0) await delay(delayMs);

    const payload = replacePlaceholders(entry.payload, replacements);
    console.log(`[${timestamp()}] send ${JSON.stringify(payload)}`);
    ws.send(JSON.stringify(payload));
  }

  await delay(Number(sequence.settleMs ?? 2000));
  ws.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
