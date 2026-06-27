/* eslint-disable @typescript-eslint/no-var-requires */
const fs = require("node:fs");
const path = require("node:path");
const axios = require("axios");
const dotenv = require("dotenv");

// Free API keys end in ":fx" and use the free host; Pro keys use the paid host
const resolveDeepLEndpoint = (apiKey) =>
  apiKey.endsWith(":fx")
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
  // Locale codes that don't match DeepL's language codes: "PH" is not a DeepL
  // code (Filipino is "TL"), and "MY" is Burmese while our `my` locale is Malay.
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

function loadEnv() {
  dotenv.config();

  const envPath = path.join(process.cwd(), ".env");
  const envLocalPath = path.join(process.cwd(), ".env.local");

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
  const mapped = TARGET_LANG_MAP[locale];
  if (mapped) {
    return mapped;
  }

  return locale.toUpperCase();
}

function getMissingStringEntries(base, target, pathParts = [], out = []) {
  for (const key of Object.keys(base)) {
    const baseValue = base[key];
    const targetValue = target?.[key];
    const nextPath = pathParts.concat(key);

    if (isObject(baseValue)) {
      getMissingStringEntries(
        baseValue,
        isObject(targetValue) ? targetValue : {},
        nextPath,
        out,
      );
      continue;
    }

    if (!(key in (target || {})) && typeof baseValue === "string") {
      out.push({
        path: nextPath,
        text: baseValue,
      });
    }
  }

  return out;
}

function applyNonStringDefaults(base, target) {
  if (!isObject(base)) {
    return target;
  }

  for (const key of Object.keys(base)) {
    const baseValue = base[key];

    if (isObject(baseValue)) {
      if (!isObject(target[key])) {
        target[key] = {};
      }

      applyNonStringDefaults(baseValue, target[key]);
      continue;
    }

    if (!(key in target) && typeof baseValue !== "string") {
      target[key] = baseValue;
    }
  }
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

function mergeByBaseShape(base, target) {
  if (!isObject(base)) {
    return target;
  }

  const result = {};

  for (const key of Object.keys(base)) {
    const baseValue = base[key];
    const targetValue = target?.[key];

    if (isObject(baseValue)) {
      result[key] = mergeByBaseShape(
        baseValue,
        isObject(targetValue) ? targetValue : {},
      );
      continue;
    }

    result[key] = key in (target || {}) ? targetValue : baseValue;
  }

  for (const key of Object.keys(target || {})) {
    if (!(key in result)) {
      result[key] = target[key];
    }
  }

  return result;
}

function findCurlySegments(text) {
  const segments = [];
  let depth = 0;
  let start = -1;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (char === "{") {
      if (depth === 0) {
        start = i;
      }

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
  const endpoint = resolveDeepLEndpoint(apiKey);

  for (let attempt = 0; attempt <= RETRY_CONFIG.maxRetries; attempt += 1) {
    try {
      return await axios.post(endpoint, payload, {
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
  if (texts.length === 0) {
    return [];
  }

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

async function syncLocale({ locale, baseMessages, localesDir, apiKey }) {
  const targetLang = resolveTargetLang(locale);
  const targetMessages = loadJson(localesDir, locale);
  const missingEntries = getMissingStringEntries(baseMessages, targetMessages);

  applyNonStringDefaults(baseMessages, targetMessages);

  if (missingEntries.length === 0) {
    const normalized = mergeByBaseShape(baseMessages, targetMessages);
    writeJson(localesDir, locale, normalized);
    console.log(`- ${locale}: no missing string keys`);
    return;
  }

  console.log(
    `- ${locale}: translating ${missingEntries.length} missing keys (target: ${targetLang})`,
  );

  let translatedCount = 0;
  const chunks = chunkArray(missingEntries, BATCH_SIZE);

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

    if (
      translatedCount % 10 === 0 ||
      translatedCount === missingEntries.length
    ) {
      console.log(`  progress: ${translatedCount}/${missingEntries.length}`);
    }
  }

  const normalized = mergeByBaseShape(baseMessages, targetMessages);
  writeJson(localesDir, locale, normalized);
}

async function main() {
  loadEnv();

  const localesDir = path.join(process.cwd(), "messages");
  const deeplApiKey = process.env.DEEPL_API_KEY;

  if (!deeplApiKey) {
    console.error(
      "DEEPL_API_KEY is missing. Add it to apps/web/.env or apps/web/.env.local.",
    );
    process.exit(1);
  }

  const baseMessages = loadJson(localesDir, DEFAULT_LOCALE);
  const locales = fs
    .readdirSync(localesDir)
    .filter((file) => file.endsWith(".json"))
    .map((file) => path.basename(file, ".json"))
    .filter((locale) => locale !== DEFAULT_LOCALE);

  console.log(`Syncing message keys for ${locales.length} locales...`);

  for (const locale of locales) {
    // eslint-disable-next-line no-await-in-loop
    await syncLocale({
      locale,
      baseMessages,
      localesDir,
      apiKey: deeplApiKey,
    });
  }

  console.log("Message sync complete.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
