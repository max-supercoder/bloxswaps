/* eslint-disable @typescript-eslint/no-var-requires */
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const axios = require("axios");
const dotenv = require("dotenv");

// Free keys end with ":fx" and use the free host; paid keys use the pro host.
const resolveDeepLEndpoint = (apiKey) =>
  apiKey?.endsWith(":fx")
    ? "https://api-free.deepl.com/v2/translate"
    : "https://api.deepl.com/v2/translate";
const DEFAULT_LOCALE = "en";
const BATCH_SIZE = 40;
const RETRY_CONFIG = {
  maxRetries: 3,
  baseDelayMs: 1000,
  maxDelayMs: 15000,
  backoffMultiplier: 2,
};

const TARGET_LANG_MAP = {
  de: "DE",
  es: "ES",
  fr: "FR",
  pl: "PL",
  pt: "PT-PT",
  ru: "RU",
  ph: "TL",
  my: "MS",
};

const CUSTOM_INSTRUCTION_LANGS = new Set(["DE", "ES", "FR"]);
const CUSTOM_INSTRUCTIONS = [
  "Keep translation length close to source text, aiming for about 0.9x to 1.2x character count when possible.",
  "Use concise, natural UI phrasing for headings, buttons, labels, and short descriptions.",
  "Preserve placeholders exactly, including ICU blocks, XML tags, and template markers.",
  "Preserve line breaks and punctuation structure from the source where possible.",
  "Keep brand and product terms unchanged: BloxSwaps, MM2, Roblox, Godly, Chroma, Ancient, Vintage.",
];

const APP_ROOT = path.resolve(__dirname, "..");
const REPO_ROOT = execFileSync("git", ["rev-parse", "--show-toplevel"], {
  cwd: APP_ROOT,
  encoding: "utf8",
}).trim();
const EN_FILE_ABS = path.join(APP_ROOT, "messages", `${DEFAULT_LOCALE}.json`);
const EN_REL_PATH = path.relative(REPO_ROOT, EN_FILE_ABS).replace(/\\/g, "/");

function loadEnv() {
  dotenv.config();

  const envPath = path.join(APP_ROOT, ".env");
  const envLocalPath = path.join(APP_ROOT, ".env.local");

  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath, override: false });
  }

  if (fs.existsSync(envLocalPath)) {
    dotenv.config({ path: envLocalPath, override: true });
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function loadJson(localesDir, locale) {
  const filePath = path.join(localesDir, `${locale}.json`);
  return fs.existsSync(filePath)
    ? JSON.parse(fs.readFileSync(filePath, "utf8"))
    : {};
}

function writeJson(localesDir, locale, data) {
  const filePath = path.join(localesDir, `${locale}.json`);
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

function resolveTargetLang(locale) {
  return TARGET_LANG_MAP[locale] ?? locale.toUpperCase();
}

function parseArgs(argv) {
  // Defaults: compare working-tree en.json against HEAD's en.json
  const opts = { from: "HEAD", to: "WORKTREE", dryRun: false };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    if (arg === "--from" && argv[i + 1]) {
      opts.from = argv[++i];
      continue;
    }

    if (arg === "--to" && argv[i + 1]) {
      opts.to = argv[++i];
      continue;
    }

    if (arg === "--dry-run") {
      opts.dryRun = true;
      continue;
    }

    if (arg === "--help" || arg === "-h") {
      console.log(
        [
          "Usage: node scripts/updateChangedMessages.js [options]",
          "",
          "Detect changes in messages/en.json via git and re-translate only the",
          "modified keys into every other locale.",
          "",
          "Options:",
          "  --from <ref>   Git ref to compare from (default: HEAD)",
          "  --to <ref>     Git ref to compare to, or WORKTREE for the working tree",
          "                 (default: WORKTREE)",
          "  --dry-run      Print the detected changes and exit without translating",
          "  -h, --help     Show this help",
        ].join("\n"),
      );
      process.exit(0);
    }
  }

  return opts;
}

function loadEnFromRef(ref) {
  if (ref === "WORKTREE") {
    return JSON.parse(fs.readFileSync(EN_FILE_ABS, "utf8"));
  }

  try {
    const output = execFileSync("git", ["show", `${ref}:${EN_REL_PATH}`], {
      cwd: REPO_ROOT,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    });
    return JSON.parse(output);
  } catch (error) {
    throw new Error(
      `Failed to load ${EN_REL_PATH} at ref ${ref}: ${error.message}`,
    );
  }
}

function collectStringPaths(obj, base, out) {
  for (const key of Object.keys(obj)) {
    const value = obj[key];
    const next = base.concat(key);

    if (isObject(value)) {
      collectStringPaths(value, next, out);
      continue;
    }

    out.push({ path: next, value });
  }
}

function diffMessages(prev, curr, pathParts = [], changes = [], removals = []) {
  for (const key of Object.keys(curr || {})) {
    const cv = curr[key];
    const pv = prev?.[key];
    const next = pathParts.concat(key);

    if (isObject(cv)) {
      diffMessages(isObject(pv) ? pv : {}, cv, next, changes, removals);
      continue;
    }

    if (typeof cv === "string" && (typeof pv !== "string" || pv !== cv)) {
      changes.push({ path: next, text: cv });
    }
  }

  for (const key of Object.keys(prev || {})) {
    const cv = curr?.[key];
    const pv = prev[key];
    const next = pathParts.concat(key);

    if (!(key in (curr || {}))) {
      if (isObject(pv)) {
        const leafPaths = [];
        collectStringPaths(pv, next, leafPaths);
        for (const entry of leafPaths) removals.push(entry.path);
      } else {
        removals.push(next);
      }
      continue;
    }

    // Type change: object → string is handled implicitly by the changes loop
    // overwriting the value; we still need to remove leaf paths under the old
    // object so stale child keys don't linger in locale files.
    if (isObject(pv) && !isObject(cv)) {
      const leafPaths = [];
      collectStringPaths(pv, next, leafPaths);
      for (const entry of leafPaths) removals.push(entry.path);
    }
  }

  return { changes, removals };
}

function setByPath(root, pathParts, value) {
  let current = root;

  for (let i = 0; i < pathParts.length - 1; i += 1) {
    const key = pathParts[i];

    if (!isObject(current[key])) {
      current[key] = {};
    }

    current = current[key];
  }

  current[pathParts[pathParts.length - 1]] = value;
}

function deleteByPath(root, pathParts) {
  const stack = [];
  let current = root;

  for (let i = 0; i < pathParts.length - 1; i += 1) {
    const key = pathParts[i];
    if (!isObject(current[key])) return;
    stack.push({ parent: current, key });
    current = current[key];
  }

  delete current[pathParts[pathParts.length - 1]];

  // Prune empty parent objects left behind by the deletion.
  for (let i = stack.length - 1; i >= 0; i -= 1) {
    const { parent, key } = stack[i];
    if (isObject(parent[key]) && Object.keys(parent[key]).length === 0) {
      delete parent[key];
    } else {
      break;
    }
  }
}

function findCurlySegments(text) {
  const segments = [];
  let depth = 0;
  let start = -1;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (char === "{") {
      if (depth === 0) start = i;
      depth += 1;
      continue;
    }

    if (char === "}" && depth > 0) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        segments.push({ start, end: i + 1 });
        start = -1;
      }
    }
  }

  return segments;
}

function protectText(text) {
  const tokens = [];
  let output = text;

  const toToken = (value) => {
    const id = `[[[P${tokens.length}]]]`;
    tokens.push({ id, value });
    return id;
  };

  const curlySegments = findCurlySegments(output).sort(
    (a, b) => b.start - a.start,
  );
  for (const segment of curlySegments) {
    const value = output.slice(segment.start, segment.end);
    const token = toToken(value);
    output = `${output.slice(0, segment.start)}${token}${output.slice(segment.end)}`;
  }

  output = output.replace(/<[^>]+>/g, (match) => toToken(match));
  output = output.replace(/\n/g, () => toToken("\n"));

  return { text: output, tokens };
}

function restoreText(text, tokens) {
  let output = text;
  for (const token of tokens) {
    output = output.replaceAll(token.id, token.value);
  }
  return output;
}

function chunkArray(items, size) {
  const chunks = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function buildDeepLPayload(texts, targetLang) {
  const payload = {
    text: texts,
    source_lang: "EN",
    target_lang: targetLang,
    preserve_formatting: true,
    split_sentences: "nonewlines",
    context:
      "UI copy for the BloxSwaps MM2 trading platform. Keep concise phrasing and preserve placeholders.",
  };

  if (CUSTOM_INSTRUCTION_LANGS.has(targetLang)) {
    payload.custom_instructions = CUSTOM_INSTRUCTIONS;
  }

  return payload;
}

function isRetryableError(error) {
  const status = error.response?.status;
  const code = error.code;

  return (
    status === 429 ||
    (typeof status === "number" && status >= 500) ||
    code === "ECONNRESET" ||
    code === "ETIMEDOUT" ||
    code === "ECONNABORTED" ||
    code === "ENOTFOUND"
  );
}

async function requestDeepL(payload, apiKey) {
  for (let attempt = 0; attempt <= RETRY_CONFIG.maxRetries; attempt += 1) {
    try {
      return await axios.post(resolveDeepLEndpoint(apiKey), payload, {
        headers: {
          Authorization: `DeepL-Auth-Key ${apiKey}`,
          "Content-Type": "application/json",
        },
        timeout: 30000,
      });
    } catch (error) {
      const retryable = isRetryableError(error);
      const isLastAttempt = attempt === RETRY_CONFIG.maxRetries;

      if (!retryable || isLastAttempt) {
        const status = error.response?.status;
        const details =
          typeof error.response?.data === "string"
            ? error.response.data
            : JSON.stringify(error.response?.data || {});

        throw new Error(
          `DeepL request failed${status ? ` (status ${status})` : ""}: ${details || error.message}`,
        );
      }

      const delay = Math.min(
        RETRY_CONFIG.baseDelayMs * RETRY_CONFIG.backoffMultiplier ** attempt,
        RETRY_CONFIG.maxDelayMs,
      );

      console.warn(
        `Retrying DeepL request in ${delay}ms (attempt ${attempt + 1}/${RETRY_CONFIG.maxRetries + 1})`,
      );
      await sleep(delay);
    }
  }

  throw new Error("DeepL request failed unexpectedly");
}

async function translateBatch(texts, targetLang, apiKey) {
  if (texts.length === 0) return [];

  const protectedItems = texts.map((text) => protectText(text));
  const payload = buildDeepLPayload(
    protectedItems.map((item) => item.text),
    targetLang,
  );

  const response = await requestDeepL(payload, apiKey);
  const translations = response.data?.translations || [];

  if (translations.length !== texts.length) {
    throw new Error(
      `DeepL returned ${translations.length} translations for ${texts.length} input strings`,
    );
  }

  return translations.map((item, index) => {
    const rawText = String(item.text || "").replace(/\r\n/g, "\n");
    return restoreText(rawText, protectedItems[index].tokens);
  });
}

async function updateLocale({ locale, changes, removals, localesDir, apiKey }) {
  const targetLang = resolveTargetLang(locale);
  const targetMessages = loadJson(localesDir, locale);

  for (const removalPath of removals) {
    deleteByPath(targetMessages, removalPath);
  }

  if (changes.length === 0) {
    if (removals.length > 0) {
      writeJson(localesDir, locale, targetMessages);
      console.log(`- ${locale}: removed ${removals.length} stale keys`);
    } else {
      console.log(`- ${locale}: nothing to update`);
    }
    return;
  }

  console.log(
    `- ${locale}: translating ${changes.length} changed keys (target: ${targetLang})`,
  );

  let translatedCount = 0;
  const chunks = chunkArray(changes, BATCH_SIZE);

  for (const chunk of chunks) {
    const translatedTexts = await translateBatch(
      chunk.map((entry) => entry.text),
      targetLang,
      apiKey,
    );

    for (let i = 0; i < chunk.length; i += 1) {
      setByPath(targetMessages, chunk[i].path, translatedTexts[i]);
      translatedCount += 1;
    }

    if (translatedCount % 10 === 0 || translatedCount === changes.length) {
      console.log(`  progress: ${translatedCount}/${changes.length}`);
    }
  }

  writeJson(localesDir, locale, targetMessages);
}

async function main() {
  loadEnv();

  const opts = parseArgs(process.argv.slice(2));
  const localesDir = path.join(APP_ROOT, "messages");

  const prevMessages = loadEnFromRef(opts.from);
  const currMessages = loadEnFromRef(opts.to);

  const { changes, removals } = diffMessages(prevMessages, currMessages);

  if (changes.length === 0 && removals.length === 0) {
    console.log(
      `No changes detected in ${EN_REL_PATH} (${opts.from} → ${opts.to}).`,
    );
    return;
  }

  console.log(
    `Detected ${changes.length} changed/new key${changes.length === 1 ? "" : "s"} and ${removals.length} removed key${removals.length === 1 ? "" : "s"} (${opts.from} → ${opts.to}):`,
  );
  for (const change of changes) {
    console.log(`  ~ ${change.path.join(".")}`);
  }
  for (const removal of removals) {
    console.log(`  - ${removal.join(".")}`);
  }

  if (opts.dryRun) {
    console.log("Dry run — no files written.");
    return;
  }

  const apiKey = process.env.DEEPL_API_KEY;
  if (!apiKey && changes.length > 0) {
    console.error(
      "DEEPL_API_KEY is missing. Add it to apps/web/.env or apps/web/.env.local.",
    );
    process.exit(1);
  }

  const locales = fs
    .readdirSync(localesDir)
    .filter((file) => file.endsWith(".json"))
    .map((file) => path.basename(file, ".json"))
    .filter((locale) => locale !== DEFAULT_LOCALE);

  console.log(`Updating ${locales.length} locales...`);

  for (const locale of locales) {
    // eslint-disable-next-line no-await-in-loop
    await updateLocale({
      locale,
      changes,
      removals,
      localesDir,
      apiKey,
    });
  }

  console.log("Update complete.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
