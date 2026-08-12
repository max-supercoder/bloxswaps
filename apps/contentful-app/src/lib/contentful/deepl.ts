import type {
  Block,
  Document,
  Inline,
  Text,
} from "@contentful/rich-text-types";
import axios from "axios";
import type { DeeplUsage } from "./translate-blog.types";

// Free-tier keys end in ":fx" and use api-free; Pro keys use api.deepl.com.
// Hitting the wrong host returns 403 "Wrong endpoint", so pick it from the key.
const deeplHost = (apiKey: string) =>
  apiKey.endsWith(":fx")
    ? "https://api-free.deepl.com"
    : "https://api.deepl.com";
const deeplEndpoint = (apiKey: string) => `${deeplHost(apiKey)}/v2/translate`;
const BATCH_SIZE = 40;
const RETRY_CONFIG = {
  maxRetries: 3,
  baseDelayMs: 1000,
  maxDelayMs: 15000,
  backoffMultiplier: 2,
};
const SEGMENT_SEPARATOR = "<bsep/>";
const MAX_CONSTRAINED_RETRIES = 3;
const CUSTOM_INSTRUCTIONS_LANGS = new Set(["DE", "ES", "FR"]);

const CUSTOM_INSTRUCTIONS = [
  "Keep translation length close to source text, aiming for about 0.9x to 1.2x character count when possible.",
  "Use concise, natural phrasing for headings and short descriptions.",
  "Preserve placeholders exactly, including ICU blocks, XML tags, and template markers.",
  "Preserve line breaks and punctuation structure from the source where possible.",
  "Keep brand and product terms unchanged: BloxSwaps, MM2, Roblox, Godly, Chroma, Ancient, Vintage.",
];

// ── Placeholder protection ─────────────────────────────────────────────

interface ProtectedToken {
  id: string;
  value: string;
}

function findCurlySegments(text: string) {
  const segments: Array<{ start: number; end: number }> = [];
  let depth = 0;
  let start = -1;

  for (let i = 0; i < text.length; i++) {
    if (text[i] === "{") {
      if (depth === 0) start = i;
      depth++;
    } else if (text[i] === "}" && depth > 0) {
      depth--;
      if (depth === 0 && start >= 0) {
        segments.push({ start, end: i + 1 });
        start = -1;
      }
    }
  }
  return segments;
}

function protectText(text: string) {
  const tokens: ProtectedToken[] = [];
  let output = text;
  const toToken = (value: string) => {
    const id = `[[[P${tokens.length}]]]`;
    tokens.push({ id, value });
    return id;
  };

  for (const segment of findCurlySegments(output).sort(
    (a, b) => b.start - a.start,
  )) {
    const token = toToken(output.slice(segment.start, segment.end));
    output = `${output.slice(0, segment.start)}${token}${output.slice(segment.end)}`;
  }

  output = output.replace(/<[^>]+>/g, (match) => toToken(match));
  output = output.replace(/\n/g, () => toToken("\n"));
  return { text: output, tokens };
}

function restoreText(text: string, tokens: ProtectedToken[]) {
  let output = text;
  for (const token of tokens) output = output.replaceAll(token.id, token.value);
  return output;
}

// ── DeepL API ──────────────────────────────────────────────────────────

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size)
    chunks.push(items.slice(i, i + size));
  return chunks;
}

function isRetryableError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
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

async function requestDeepL(payload: Record<string, unknown>, apiKey: string) {
  for (let attempt = 0; attempt <= RETRY_CONFIG.maxRetries; attempt++) {
    try {
      return await axios.post(deeplEndpoint(apiKey), payload, {
        headers: {
          Authorization: `DeepL-Auth-Key ${apiKey}`,
          "Content-Type": "application/json",
        },
        timeout: 30000,
      });
    } catch (error) {
      if (!isRetryableError(error) || attempt === RETRY_CONFIG.maxRetries) {
        const axErr = axios.isAxiosError(error) ? error : null;
        const status = axErr?.response?.status;
        const details =
          typeof axErr?.response?.data === "string"
            ? axErr.response.data
            : JSON.stringify(axErr?.response?.data || {});
        throw new Error(
          `DeepL request failed${status ? ` (status ${status})` : ""}: ${details || (error as Error).message}`,
        );
      }
      await sleep(
        Math.min(
          RETRY_CONFIG.baseDelayMs * RETRY_CONFIG.backoffMultiplier ** attempt,
          RETRY_CONFIG.maxDelayMs,
        ),
      );
    }
  }
  throw new Error("DeepL request failed unexpectedly");
}

const charCount = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;

// Usage is a side note on the status panel, which waits for it — so it gets a
// much shorter leash than a translation call.
const USAGE_TIMEOUT_MS = 4000;

export async function getUsage(apiKey: string): Promise<DeeplUsage> {
  const { data } = await axios.get<{
    character_count?: unknown;
    character_limit?: unknown;
  }>(`${deeplHost(apiKey)}/v2/usage`, {
    headers: { Authorization: `DeepL-Auth-Key ${apiKey}` },
    timeout: USAGE_TIMEOUT_MS,
  });
  return {
    characterCount: charCount(data?.character_count),
    characterLimit: charCount(data?.character_limit),
  };
}

export async function translateBatch(
  texts: string[],
  targetLang: string,
  apiKey: string,
  context?: string,
): Promise<string[]> {
  if (texts.length === 0) return [];

  const protectedItems = texts.map((t) => protectText(t));
  const response = await requestDeepL(
    {
      text: protectedItems.map((item) => item.text),
      source_lang: "EN",
      target_lang: targetLang,
      preserve_formatting: true,
      split_sentences: "nonewlines",
      context:
        context ??
        "Blog post content for the BloxSwaps MM2 trading platform. Keep brand terms unchanged: BloxSwaps, MM2, Roblox, Godly, Chroma, Ancient, Vintage.",
    },
    apiKey,
  );

  const translations = response.data?.translations || [];
  if (translations.length !== texts.length)
    throw new Error(
      `DeepL returned ${translations.length} translations for ${texts.length} inputs`,
    );

  return translations.map((item: { text?: string }, i: number) => {
    const tokens = protectedItems[i]?.tokens ?? [];
    return restoreText(String(item.text || "").replace(/\r\n/g, "\n"), tokens);
  });
}

// Cut to the last word boundary that fits so a hard clip never lands mid-word.
function truncateAt(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  const clipped = text.slice(0, maxLength);
  const lastSpace = clipped.lastIndexOf(" ");
  const cut =
    lastSpace > maxLength * 0.6 ? clipped.slice(0, lastSpace) : clipped;
  return cut.replace(/[\s,;:.\-–—]+$/, "");
}

// The returned string is always at most `maxLength` — the caller writes it into
// a Contentful field with a hard size validation, and an overshoot fails the
// publish with a 422.
export async function translateConstrained(
  text: string,
  targetLang: string,
  apiKey: string,
  maxLength: number,
  fieldLabel: string,
): Promise<string> {
  const langBase = targetLang.split("-")[0] ?? "";
  const supportsInstructions = CUSTOM_INSTRUCTIONS_LANGS.has(langBase);
  // How much the target language inflated the source, measured rather than
  // assumed — Greek and Russian run far past the 1.3 a fixed guess would use.
  let expansion = 1.3;
  let closest = "";

  for (let attempt = 0; attempt < MAX_CONSTRAINED_RETRIES; attempt++) {
    const { text: protectedText, tokens } = protectText(text);

    const payload: Record<string, unknown> = {
      text: [protectedText],
      source_lang: "EN",
      target_lang: targetLang,
      preserve_formatting: true,
      split_sentences: "nonewlines",
      context: `${fieldLabel} for the BloxSwaps MM2 trading platform. Maximum ${maxLength} characters.`,
    };

    if (supportsInstructions) {
      payload.custom_instructions = [
        ...CUSTOM_INSTRUCTIONS,
        `This is a ${fieldLabel}. The translation MUST be at most ${maxLength} characters.`,
        ...(attempt > 0
          ? [
              "Previous attempt exceeded the limit. Use fewer words and shorter synonyms.",
            ]
          : []),
      ];
    }

    const response = await requestDeepL(payload, apiKey);
    const translated = restoreText(
      String(response.data?.translations?.[0]?.text || "").replace(
        /\r\n/g,
        "\n",
      ),
      tokens,
    );

    if (translated.length <= maxLength) return translated;
    expansion = translated.length / text.length;
    closest = translated;
    if (!supportsInstructions) break;
  }

  // Shrink the source by the expansion this language actually produced, with a
  // little headroom, then translate the shorter source.
  const sourceBudget = Math.max(Math.floor((maxLength / expansion) * 0.95), 20);
  const [fallback] = await translateBatch(
    [truncateAt(text, sourceBudget)],
    targetLang,
    apiKey,
  );

  // Even the shrunk source can overshoot, so the limit is enforced here rather
  // than hoped for.
  return truncateAt(fallback || closest, maxLength);
}

// ── Rich text translation ──────────────────────────────────────────────

type RichTextChild = Block | Inline | Text;

function isTextNode(node: RichTextChild): node is Text {
  return node.nodeType === "text" && typeof (node as Text).value === "string";
}

function collectParagraphTextNodes(node: Document | RichTextChild): Text[][] {
  const paragraphs: Text[][] = [];

  if ("content" in node && Array.isArray(node.content)) {
    const isBlock =
      node.nodeType === "document" ||
      ![
        "text",
        "hyperlink",
        "entry-hyperlink",
        "asset-hyperlink",
        "embedded-entry-inline",
        "embedded-resource-inline",
        "resource-hyperlink",
      ].includes(node.nodeType);

    if (isBlock && node.nodeType !== "document") {
      const texts: Text[] = [];
      const collectInline = (n: RichTextChild) => {
        if (isTextNode(n)) {
          if (n.value) texts.push(n);
        }
        if ("content" in n && Array.isArray(n.content))
          for (const c of n.content) collectInline(c as RichTextChild);
      };
      for (const child of node.content) collectInline(child as RichTextChild);
      if (texts.length > 0) paragraphs.push(texts);
    } else {
      for (const child of node.content)
        paragraphs.push(...collectParagraphTextNodes(child as RichTextChild));
    }
  }

  return paragraphs;
}

/** Characters DeepL is billed for on this document — the same nodes it sends. */
export const richTextCharCount = (richText: Document) =>
  collectParagraphTextNodes(richText).reduce(
    (total, nodes) =>
      total + nodes.reduce((sum, node) => sum + node.value.length, 0),
    0,
  );

/**
 * Just the prose DeepL would translate. Comparing two versions of a document
 * through this ignores edits that change no words — restyling a paragraph, or
 * moving a block — which aren't worth spending a retranslation on.
 */
export const richTextText = (richText: Document) =>
  collectParagraphTextNodes(richText)
    .map((nodes) => nodes.map((node) => node.value).join(""))
    .join("\n");

export async function translateRichText(
  richText: Document,
  targetLang: string,
  apiKey: string,
): Promise<Document> {
  const cloned: Document = JSON.parse(JSON.stringify(richText));
  const paragraphs = collectParagraphTextNodes(cloned);
  if (paragraphs.length === 0) return cloned;

  const joinedTexts = paragraphs.map((nodes) =>
    nodes.map((n) => n.value).join(SEGMENT_SEPARATOR),
  );

  let offset = 0;
  for (const chunk of chunkArray(joinedTexts, BATCH_SIZE)) {
    const chunkParagraphs = paragraphs.slice(offset, offset + chunk.length);
    const translated = await translateBatch(chunk, targetLang, apiKey);

    for (let i = 0; i < translated.length; i++) {
      const nodes = chunkParagraphs[i];
      const parts = (translated[i] ?? "").split(SEGMENT_SEPARATOR);
      if (nodes) {
        for (let j = 0; j < nodes.length; j++) {
          const node = nodes[j];
          if (node) node.value = parts[j] ?? node.value;
        }
      }
    }
    offset += chunk.length;
  }
  return cloned;
}
