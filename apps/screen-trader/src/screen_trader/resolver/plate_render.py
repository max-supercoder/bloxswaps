"""Draw a name plate the way the game draws it.

Every parameter here was fitted against real captured plates rather than
chosen. The previous renderer used a bare PIL `text()` call with no outline and
fractional advances; correct matches scored 0.5-0.7 against real crops, under
the 0.82 confidence floor, so the resolver refused three quarters of the cards
it was actually right about.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache

import numpy as np

# Rendered at this multiple and averaged down, which is how the client's own
# anti-aliasing (smoothing of glyph edges) is reproduced. Drawing at final size
# and letting PIL smooth it is measurably not the same.
SUPERSAMPLE = 4


@dataclass(frozen=True)
class PlateSpec:
    """How the game draws a plate string, in final-image pixels."""

    font_path: str
    # The em the OUTLINES are drawn at, and the em the ADVANCES are taken from.
    # They differ: the glyphs are metrically tighter than they are large.
    outline_em: float = 20.0
    advance_em: float = 19.2
    # The dark halo around every glyph: a round brush, drawn under the fill.
    stroke_px: float = 1.0
    stroke_alpha: float = 0.5
    fill: int = 255
    backdrop: int = 40


@lru_cache(maxsize=16)
def _font(path: str, px: int):
    from PIL import ImageFont

    return ImageFont.truetype(path, px)


def _disc(radius: int) -> np.ndarray:
    grid = np.mgrid[-radius : radius + 1, -radius : radius + 1]
    return ((grid[0] ** 2 + grid[1] ** 2) <= radius * radius + 0.25).astype(np.uint8)


def layers(text: str, spec: PlateSpec) -> tuple[np.ndarray, np.ndarray]:
    """Fill and outline coverage for ``text``, each 0..1 at final size."""
    import cv2
    from PIL import Image, ImageDraw

    scale = SUPERSAMPLE
    big = int(round(spec.outline_em * scale))
    face = _font(spec.font_path, big)
    metrics = _font(spec.font_path, int(round(spec.advance_em * scale)))
    pad = big

    width = int(metrics.getlength(text)) + 6 * pad
    canvas = Image.new("L", (width, big * 3 + 4 * pad), 0)
    draw = ImageDraw.Draw(canvas)
    pen = 0.0
    for char in text:
        # Each advance snaps to a whole final pixel. Letting it run fractional
        # costs 0.063 of correlation against real plates.
        draw.text((pad + round(pen) * scale, pad), char, fill=255, font=face)
        pen = round(pen) + metrics.getlength(char) / scale

    fill = np.asarray(canvas, np.uint8)
    ys, xs = np.where(fill > 2)
    if not ys.size:
        raise ValueError(f"{text!r} rendered no ink")
    margin = max(1, int(round(spec.stroke_px * scale)))
    y0 = max(0, ys.min() - margin) // scale * scale
    x0 = max(0, xs.min() - margin) // scale * scale
    fill = fill[y0 : ys.max() + margin + 1, x0 : xs.max() + margin + 1]
    outline = cv2.dilate(fill, _disc(margin))

    height = fill.shape[0] // scale * scale
    span = fill.shape[1] // scale * scale

    def down(layer: np.ndarray) -> np.ndarray:
        return (
            cv2.resize(
                layer[:height, :span].astype(np.float32),
                (span // scale, height // scale),
                interpolation=cv2.INTER_AREA,
            )
            / 255.0
        )

    return down(fill), down(outline)


def plate(text: str, spec: PlateSpec) -> np.ndarray:
    """``text`` composited onto a backdrop, with room above and below.

    The padding is not cosmetic. Ink is located by comparing each column to
    that column's median, which is only the backdrop while the glyphs are a
    minority of the column. Drawn tight, a column through the stem of an `E` or
    an `l` is mostly ink, the median comes back as the glyph, and the column is
    erased - `Eternal II` came out as `E:erna.` and top-1 accuracy fell to 5.9%.
    """
    fill, outline = layers(text, spec)
    out = np.full(fill.shape, float(spec.backdrop))
    out = out * (1.0 - spec.stroke_alpha * outline)
    out = out * (1.0 - fill) + float(spec.fill) * fill
    out = np.clip(out, 0, 255).astype(np.uint8)
    band = max(4, out.shape[0])
    return np.pad(out, ((band, band), (band, band)), constant_values=spec.backdrop)
