import { Injectable, InternalServerErrorException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  CUSTOM_INSTRUCTIONS,
  CUSTOM_INSTRUCTIONS_LANGS,
  DEEPL_RETRY,
  DEEPL_TIMEOUT_MS,
  deeplEndpoint,
  MAX_CONSTRAINED_RETRIES,
  TRANSLATION_CONTEXT,
} from "./deepl.constants";

interface ProtectedToken {
  id: string;
  value: string;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Spans of balanced curly braces — ICU message blocks that must survive intact. */
function findCurlySegments(text: string) {
  const segments: { start: number; end: number }[] = [];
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

/** Swaps placeholders, tags and newlines for opaque tokens DeepL won't reword. */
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

/** Cuts at the last word boundary that fits so a clip never lands mid-word. */
function truncateAt(text: string, maxLength: number) {
  if (text.length <= maxLength) return text;
  const clipped = text.slice(0, maxLength);
  const lastSpace = clipped.lastIndexOf(" ");
  const cut =
    lastSpace > maxLength * 0.6 ? clipped.slice(0, lastSpace) : clipped;
  return cut.replace(/[\s,;:.\-–—]+$/, "");
}

const isRetryableStatus = (status: number) => status === 429 || status >= 500;

@Injectable()
export class DeeplService {
  constructor(private readonly configService: ConfigService) {}

  get isConfigured() {
    return Boolean(this.configService.get<string>("DEEPL_API_KEY"));
  }

  private get apiKey() {
    const key = this.configService.get<string>("DEEPL_API_KEY");
    if (!key)
      throw new InternalServerErrorException(
        "DEEPL_API_KEY is not configured — translation is unavailable",
      );
    return key;
  }

  private async request(payload: Record<string, unknown>) {
    const apiKey = this.apiKey;

    for (let attempt = 0; attempt <= DEEPL_RETRY.maxRetries; attempt++) {
      const isLastAttempt = attempt === DEEPL_RETRY.maxRetries;

      try {
        const response = await fetch(deeplEndpoint(apiKey), {
          method: "POST",
          headers: {
            Authorization: `DeepL-Auth-Key ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(DEEPL_TIMEOUT_MS),
        });

        if (response.ok)
          return (await response.json()) as {
            translations?: { text?: string }[];
          };

        if (!isRetryableStatus(response.status) || isLastAttempt)
          throw new InternalServerErrorException(
            `DeepL request failed (status ${response.status}): ${await response.text()}`,
          );
      } catch (error) {
        // A non-retryable HTTP failure above is already the right exception.
        if (error instanceof InternalServerErrorException) throw error;
        if (isLastAttempt)
          throw new InternalServerErrorException(
            `DeepL request failed: ${(error as Error).message}`,
          );
      }

      await sleep(
        Math.min(
          DEEPL_RETRY.baseDelayMs * DEEPL_RETRY.backoffMultiplier ** attempt,
          DEEPL_RETRY.maxDelayMs,
        ),
      );
    }

    throw new InternalServerErrorException("DeepL request failed unexpectedly");
  }

  async translateBatch(
    texts: string[],
    targetLang: string,
    context = TRANSLATION_CONTEXT,
  ): Promise<string[]> {
    if (texts.length === 0) return [];

    const protectedItems = texts.map((text) => protectText(text));
    const data = await this.request({
      text: protectedItems.map((item) => item.text),
      source_lang: "EN",
      target_lang: targetLang,
      preserve_formatting: true,
      split_sentences: "nonewlines",
      context,
    });

    const translations = data.translations ?? [];
    if (translations.length !== texts.length)
      throw new InternalServerErrorException(
        `DeepL returned ${translations.length} translations for ${texts.length} inputs`,
      );

    return translations.map((item, i) =>
      restoreText(
        String(item.text ?? "").replace(/\r\n/g, "\n"),
        protectedItems[i]?.tokens ?? [],
      ),
    );
  }

  /**
   * Always returns at most `maxLength` characters. Meta fields have hard caps,
   * and languages inflate by wildly different amounts — Greek and Russian run
   * far past the 1.3x a fixed guess would assume — so the expansion is measured
   * from the actual response rather than predicted.
   */
  async translateConstrained(
    text: string,
    targetLang: string,
    maxLength: number,
    fieldLabel: string,
  ): Promise<string> {
    const langBase = targetLang.split("-")[0] ?? "";
    const supportsInstructions = CUSTOM_INSTRUCTIONS_LANGS.has(langBase);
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

      const data = await this.request(payload);
      const translated = restoreText(
        String(data.translations?.[0]?.text ?? "").replace(/\r\n/g, "\n"),
        tokens,
      );

      if (translated.length <= maxLength) return translated;

      expansion = translated.length / text.length;
      closest = translated;
      if (!supportsInstructions) break;
    }

    // Shrink the source by the expansion this language actually produced, with
    // a little headroom, then translate the shorter source.
    const sourceBudget = Math.max(
      Math.floor((maxLength / expansion) * 0.95),
      20,
    );
    const [fallback] = await this.translateBatch(
      [truncateAt(text, sourceBudget)],
      targetLang,
    );

    // Even the shrunk source can overshoot, so the cap is enforced, not hoped for.
    return truncateAt(fallback || closest, maxLength);
  }
}
