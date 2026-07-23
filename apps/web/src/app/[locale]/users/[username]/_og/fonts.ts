import { timeout } from "./data";

type FontWeight = 400 | 600 | 700;

interface SatoriFont {
  name: string;
  data: ArrayBuffer;
  weight: FontWeight;
  style: "normal";
}

// The site renders in Rubik (next/font) but Satori needs the raw font file, so fetch a
// TTF subset from Google Fonts. Sending no modern User-Agent makes Google serve TTF/OTF
// rather than WOFF2, which Satori can't parse.
async function loadGoogleFont(
  weight: FontWeight,
  text: string,
): Promise<SatoriFont | null> {
  try {
    const cssUrl = `https://fonts.googleapis.com/css2?family=Rubik:wght@${weight}&text=${encodeURIComponent(text)}`;
    const css = await (await fetch(cssUrl, { signal: timeout() })).text();
    const src = css.match(
      /src:\s*url\((https:\/\/[^)]+)\)\s*format\(['"]?(?:truetype|opentype)['"]?\)/,
    )?.[1];
    if (!src) return null;

    const res = await fetch(src, { signal: timeout() });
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
