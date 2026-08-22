import { FETCH_TIMEOUT_MS, IMAGE_REVALIDATE } from "./constants";

type FontWeight = 400 | 600 | 700;

interface SatoriFont {
  name: string;
  data: ArrayBuffer;
  weight: FontWeight;
  style: "normal";
}

// Satori needs a raw font file, and with no modern User-Agent Google serves TTF, not WOFF2
async function loadGoogleFont(
  weight: FontWeight,
  text: string,
): Promise<SatoriFont | null> {
  try {
    const cssUrl = `https://fonts.googleapis.com/css2?family=Rubik:wght@${weight}&text=${encodeURIComponent(text)}`;
    const cssRes = await fetch(cssUrl, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      next: { revalidate: IMAGE_REVALIDATE },
    });
    if (!cssRes.ok) return null;

    const css = await cssRes.text();
    const src = css.match(
      /src:\s*url\((https:\/\/[^)]+)\)\s*format\(['"]?(?:truetype|opentype)['"]?\)/,
    )?.[1];
    if (!src) return null;

    const res = await fetch(src, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      next: { revalidate: IMAGE_REVALIDATE },
    });
    if (!res.ok) return null;

    return {
      name: "Rubik",
      data: await res.arrayBuffer(),
      weight,
      style: "normal",
    };
  } catch {
    return null;
  }
}

export async function loadRubikFonts(text: string) {
  const weights: FontWeight[] = [400, 600, 700];
  const fonts = await Promise.all(
    weights.map((weight) => loadGoogleFont(weight, text)),
  );
  return fonts.filter((font) => font !== null);
}
