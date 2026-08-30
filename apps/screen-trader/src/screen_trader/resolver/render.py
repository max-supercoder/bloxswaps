"""Render a plate string the way the game renders it.

Parameters are measured against real captures rather than chosen, because a
template that is one pixel size or one anti-aliasing setting away from the real
draw scores worse against its own string than against a rival's.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache

import numpy as np


@dataclass(frozen=True)
class RenderSpec:
    """How to draw a template so it matches the screen."""

    font_path: str
    px: int
    # Plate text and its backdrop, BGR. Sampled off real crops.
    fg: tuple[int, int, int]
    bg: tuple[int, int, int]
    # Space around the string. Generous on purpose: the ink mask estimates the
    # backdrop as each column's median, which is only the backdrop while the
    # glyphs are a minority of the column. At pad=4 a column through the stem
    # of an `l` or an `h` is mostly ink, so the median came back WHITE and the
    # mask erased that column - `Eternal II` rendered to `E1erna .` and `Night`
    # to `Nig1t`, and every long name then matched the wrong string. A pad of
    # roughly one em keeps every column majority backdrop.
    pad: int = 24
    letter_spacing: float = 0.0
    stroke_px: int = 0
    stroke_fill: tuple[int, int, int] | None = None


@lru_cache(maxsize=8)
def _font(font_path: str, px: int):
    from PIL import ImageFont

    return ImageFont.truetype(font_path, px)


def render(text: str, spec: RenderSpec) -> np.ndarray:
    """``text`` drawn to a BGR array, tight to the ink plus ``spec.pad``."""
    from PIL import Image, ImageDraw

    font = _font(spec.font_path, spec.px)
    probe = ImageDraw.Draw(Image.new("RGB", (1, 1)))
    if spec.letter_spacing:
        width = sum(
            probe.textlength(ch, font=font) + spec.letter_spacing for ch in text
        )
        left, top, right, bottom = font.getbbox(text)
        box = (0, top, int(round(width)), bottom)
    else:
        box = probe.textbbox((0, 0), text, font=font, stroke_width=spec.stroke_px)

    width = max(1, box[2] - box[0] + spec.pad * 2)
    height = max(1, box[3] - box[1] + spec.pad * 2)
    canvas = Image.new("RGB", (width, height), tuple(reversed(spec.bg)))
    draw = ImageDraw.Draw(canvas)
    origin = (spec.pad - box[0], spec.pad - box[1])

    if spec.letter_spacing:
        x = float(origin[0])
        for ch in text:
            draw.text(
                (x, origin[1]),
                ch,
                font=font,
                fill=tuple(reversed(spec.fg)),
                stroke_width=spec.stroke_px,
                stroke_fill=None
                if spec.stroke_fill is None
                else tuple(reversed(spec.stroke_fill)),
            )
            x += probe.textlength(ch, font=font) + spec.letter_spacing
    else:
        draw.text(
            origin,
            text,
            font=font,
            fill=tuple(reversed(spec.fg)),
            stroke_width=spec.stroke_px,
            stroke_fill=None
            if spec.stroke_fill is None
            else tuple(reversed(spec.stroke_fill)),
        )

    return np.asarray(canvas)[:, :, ::-1].copy()
