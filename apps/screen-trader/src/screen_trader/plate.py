"""Find an item's name plate from pixels alone, and crop it for the reader.

The crop decides the read: finding the plate first and cropping tight to its
glyphs reads 99.6%, and holds that with the box eight pixels wrong on all four
sides, where a fixed box falls to 76.2%. That invariance makes the reader
independent of the UI density, which `Box.scaled()` cannot see (see
screen_trader/window_geometry.py).

Sizing belongs to the reader, not here: `ocr.read` already grows anything
shorter than MIN_OCR_HEIGHT, and resizing here too resampled the crop twice,
which merged adjacent strokes and made Eternal II and III read as each other.
Otsu (88%), a hard glyph mask (79%), CLAHE, unsharp and LANCZOS4 all read no
better or worse - the plate is flat colour behind clean white text, so there is
no noise to remove and each throws away antialiasing the recogniser was using.

Every threshold here is a colour distance, a share or an aspect ratio. There are
no pixel offsets, which is why one detector covers every density.
"""

from __future__ import annotations

import numpy as np

from screen_trader.trade_window import Box

# A fill is smooth; a gradient plate steps only a few levels per pixel.
RUN_TOL = 6
MIN_W, MAX_W = 28, 140
MIN_H, MAX_H = 8, 44
# Darker than this is border or window backdrop, not a plate's fill.
MIN_FILL_VALUE = 42
# The rows that close a plate above and below are this much darker than it.
BORDER_DROP = 25
BORDER_SHARE = 0.8
# Only used to knit a plate's split runs back together.
FILL_TOL = 10
# White glyphs lift every channel this far above the fill.
GLYPH_LIFT = 60
GLYPH_SHARE = (0.03, 0.5)
# Text touches at least this share of a plate's rows.
GLYPH_ROW_SHARE = 0.45
ASPECT = (2.0, 11.0)

# How far around the given box to look for the real plate, as a share of the
# box itself, so a box measured at the wrong UI density is still covered.
SEARCH_MARGIN_Y = 0.8
SEARCH_MARGIN_X = 0.3
SEARCH_MARGIN_MIN = 6
# Kept around the glyphs. Two pixels read worse, four no better.
GLYPH_PAD = 3


def _runs(row: np.ndarray) -> list[tuple[int, int]]:
    """Spans of one flat colour along a row, wide enough to be a plate."""
    step = np.abs(np.diff(row.astype(np.int16), axis=0)).max(axis=1)
    out, start = [], 0
    for edge in list(np.flatnonzero(step > RUN_TOL)) + [len(row) - 1]:
        end = int(edge)
        if (
            MIN_W <= end - start + 1 <= MAX_W
            and row[start : end + 1].mean() >= MIN_FILL_VALUE
        ):
            out.append((start, end))
        start = end + 1
    return out


def _is_border(strip: np.ndarray, fill: np.ndarray) -> bool:
    return bool((strip.max(axis=1) <= fill.max() - BORDER_DROP).mean() >= BORDER_SHARE)


def plates(frame: np.ndarray) -> list[Box]:
    """Every name plate in this image: a flat fill, dark-edged, with white text."""
    image = frame.astype(np.int16)
    height = frame.shape[0]
    found: list[Box] = []
    taken = np.zeros(frame.shape[:2], bool)
    for y in range(1, height - MIN_H):
        for x0, x1 in _runs(frame[y]):
            if taken[y, x0 : x1 + 1].mean() > 0.2:
                continue
            fill = image[y, x0 : x1 + 1].mean(axis=0)
            # A coloured plate drifts a level or two across its width, which
            # splits it into several runs; grow back out to the real edges.
            near = np.abs(image[y] - fill).max(axis=1) <= FILL_TOL
            while x0 > 0 and near[x0 - 1]:
                x0 -= 1
            while x1 + 1 < image.shape[1] and near[x1 + 1]:
                x1 += 1
            if not MIN_W <= x1 - x0 + 1 <= MAX_W:
                continue
            if not _is_border(image[y - 1, x0 : x1 + 1], fill):
                continue
            bottom = next(
                (
                    yy - 1
                    for yy in range(y + MIN_H, min(height, y + MAX_H + 1))
                    if _is_border(image[yy, x0 : x1 + 1], fill)
                ),
                None,
            )
            if bottom is None:
                continue
            plate_h, plate_w = bottom - y + 1, x1 - x0 + 1
            if not MIN_H <= plate_h <= MAX_H:
                continue
            if not ASPECT[0] <= plate_w / plate_h <= ASPECT[1]:
                continue
            glyph = image[y : bottom + 1, x0 : x1 + 1].min(axis=2) >= fill.min() + GLYPH_LIFT
            if not GLYPH_SHARE[0] <= glyph.mean() <= GLYPH_SHARE[1]:
                continue
            if glyph.any(axis=1).mean() < GLYPH_ROW_SHARE:
                continue
            taken[y : bottom + 1, x0 : x1 + 1] = True
            found.append(Box(x0, y, plate_w, plate_h))
    return sorted(found, key=lambda b: (b.y, b.x))


def _tight(plate: np.ndarray) -> np.ndarray:
    """The plate cropped to its glyphs, with a few pixels kept around them."""
    fill = np.median(plate.reshape(-1, 3), axis=0)
    mask = plate.min(axis=2).astype(np.int16) >= fill.min() + GLYPH_LIFT
    cols, rows = np.flatnonzero(mask.any(axis=0)), np.flatnonzero(mask.any(axis=1))
    if not cols.size or not rows.size:
        return plate
    height, width = plate.shape[:2]
    return plate[
        max(0, rows[0] - GLYPH_PAD) : min(height, rows[-1] + 1 + GLYPH_PAD),
        max(0, cols[0] - GLYPH_PAD) : min(width, cols[-1] + 1 + GLYPH_PAD),
    ]


def crop_for_ocr(frame: np.ndarray, box: Box) -> np.ndarray:
    """The image to hand the reader for the name plate near ``box``.

    ``box`` is a hint about where to look, not the crop. When no plate is found
    there the box itself is used, so a caller always gets something readable.
    """
    margin_y = max(SEARCH_MARGIN_MIN, round(box.h * SEARCH_MARGIN_Y))
    margin_x = max(SEARCH_MARGIN_MIN, round(box.w * SEARCH_MARGIN_X))
    top, left = max(0, box.y - margin_y), max(0, box.x - margin_x)
    region = frame[top : box.y + box.h + margin_y, left : box.x + box.w + margin_x]
    if region.size == 0:
        return frame[box.y : box.y + box.h, box.x : box.x + box.w]

    found = plates(region)
    if found:
        centre_x, centre_y = box.x + box.w / 2, box.y + box.h / 2
        nearest = min(
            found,
            key=lambda p: abs(left + p.x + p.w / 2 - centre_x)
            + abs(top + p.y + p.h / 2 - centre_y),
        )
        crop = _tight(region[nearest.y : nearest.y + nearest.h, nearest.x : nearest.x + nearest.w])
    else:
        crop = _tight(frame[box.y : box.y + box.h, box.x : box.x + box.w])
    if crop.size == 0:
        return frame[box.y : box.y + box.h, box.x : box.x + box.w]
    return crop
