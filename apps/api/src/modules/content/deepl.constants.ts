// Free-tier keys end in ":fx" and must use api-free; Pro keys use api.deepl.com.
// Hitting the wrong host returns 403 "Wrong endpoint", so it's derived from the key.
export const deeplEndpoint = (apiKey: string) =>
  apiKey.endsWith(":fx")
    ? "https://api-free.deepl.com/v2/translate"
    : "https://api.deepl.com/v2/translate";

export const DEEPL_BATCH_SIZE = 40;
export const DEEPL_TIMEOUT_MS = 30_000;

export const DEEPL_RETRY = {
  maxRetries: 3,
  baseDelayMs: 1_000,
  maxDelayMs: 15_000,
  backoffMultiplier: 2,
};

// Joins a block's text nodes into one request so DeepL sees whole sentences
// rather than fragments, then splits them back apart on the way out.
export const SEGMENT_SEPARATOR = "<bsep/>";

export const MAX_CONSTRAINED_RETRIES = 3;

// DeepL only honours custom_instructions on these targets today
export const CUSTOM_INSTRUCTIONS_LANGS = new Set(["DE", "ES", "FR"]);

export const TRANSLATION_CONTEXT =
  "Blog post content for the BloxSwaps MM2 trading platform. Keep brand terms unchanged: BloxSwaps, MM2, Roblox, Godly, Chroma, Ancient, Vintage.";

export const CUSTOM_INSTRUCTIONS = [
  "Keep translation length close to source text, aiming for about 0.9x to 1.2x character count when possible.",
  "Use concise, natural phrasing for headings and short descriptions.",
  "Preserve placeholders exactly, including ICU blocks, XML tags, and template markers.",
  "Preserve line breaks and punctuation structure from the source where possible.",
  "Keep brand and product terms unchanged: BloxSwaps, MM2, Roblox, Godly, Chroma, Ancient, Vintage.",
];
