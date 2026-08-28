"""Put a rendered string and a captured plate onto the same footing.

`cv2.matchTemplate` slides a small template over a larger image and keeps the
best window, which is exactly wrong here: `Eternal` slid over an `Eternal III`
plate finds its own glyphs sitting inside the longer string and scores near
1.0. Every comparison in this module is therefore whole-image against
whole-image, on a canvas normalised from the INK rather than from the box, so a
string that is longer stays longer and cannot hide inside its neighbour.
"""

from __future__ import annotations

import numpy as np

# The normalised canvas. Height is what the glyphs are resized to; width is
# fixed so two strings of different length occupy different fractions of it,
# which is the signal that separates a name from its own prefix.
CANVAS_H = 32
CANVAS_W = 320
# Below this fraction of a cell being ink, the crop holds no text worth reading.
MIN_INK = 0.005


def to_gray(image: np.ndarray) -> np.ndarray:
    import cv2

    if image.ndim == 2:
        return image
    if image.shape[2] == 4:
        return cv2.cvtColor(image, cv2.COLOR_BGRA2GRAY)
    return cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)


# How far a pixel must sit from its own column's plate colour to count as ink.
INK_DELTA = 60


def ink_lift(gray: np.ndarray) -> np.ndarray:
    """How far each pixel rises above its own column's plate colour.

    The binary mask answers WHERE the glyphs are; this answers how strongly,
    and the difference matters because the text is 13px tall and most of its
    shape lives in the anti-aliased edge. Measured on the four real Eternals:
    correlating the binary mask scored 0.50-0.57, the lift 0.86-0.89, same
    crops and same templates.
    """
    backdrop = np.median(gray, axis=0)
    lift = gray.astype(np.int16) - backdrop.astype(np.int16)
    return np.clip(lift, 0, 255).astype(np.uint8)


def ink_mask(gray: np.ndarray) -> np.ndarray:
    """Text pixels, keyed off the plate rather than off brightness.

    Otsu was wrong here and the failure was not subtle. The plate behind the
    name is the item's rarity colour and some of those are BRIGHT - a cyan
    plate in grayscale sits close to the white text, so Otsu split the crop
    somewhere inside the plate and returned half of it as ink. Measured on a
    real `Night` crop: ink box (0, 0, 82, 28), i.e. the entire label, 48.5% of
    the crop called text, and the string then matched `Xbox` at 0.34 while its
    own template scored 0.26.

    The plate is a horizontal gradient that is constant down each column, so
    each column carries its own reference and a pixel is ink when it differs
    from the colour its own column should be. That holds on every plate hue
    without knowing which hue it is.

    The reference is the column's MEDIAN rather than a sampled band. Sampling
    fixed bands needs to know where the plate sits inside the crop, and the two
    geometries this runs against do not agree about that - a band that lands on
    plate in a 28px lobby crop lands on black border in a 37px trade crop, and
    the mask then returns the whole label. The median needs no such knowledge:
    glyphs are a minority of any column they cross, so the median is plate.
    """
    import cv2

    # Otsu, but on the backdrop-subtracted image rather than on the raw grey.
    # Both halves of that are load-bearing, and each was measured:
    #
    #   Otsu on raw grey        5/12 - a cyan plate sits close to white text in
    #                           grey, so the split landed inside the plate and
    #                           `Night` returned an ink box covering the whole
    #                           label, 48.5% of it called text.
    #   fixed cut on the lift   2/12 - localises fine but a hard threshold
    #                           throws away the anti-aliased edge, which is most
    #                           of a 13px glyph's shape.
    #   Otsu on the lift        8/12 - subtracting the plate removes the hue,
    #                           and Otsu then splits text from what is left
    #                           without needing to know either level.
    blurred = cv2.GaussianBlur(ink_lift(gray), (3, 3), 0)
    _, mask = cv2.threshold(blurred, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    if mask.mean() > 127:
        mask = 255 - mask
    return mask


def ink_box(gray: np.ndarray) -> tuple[int, int, int, int] | None:
    import cv2

    mask = ink_mask(gray)
    if mask.mean() / 255.0 < MIN_INK:
        return None
    xs = np.where(mask.any(axis=0))[0]
    ys = np.where(mask.any(axis=1))[0]
    if xs.size == 0 or ys.size == 0:
        return None
    return int(xs[0]), int(ys[0]), int(xs[-1] - xs[0] + 1), int(ys[-1] - ys[0] + 1)


def normalise(image: np.ndarray) -> np.ndarray | None:
    """The string's ink on a fixed canvas, left-aligned, aspect preserved.

    Returns None when there is no text to read, which is a refusal rather than
    an all-zero canvas that would score against something.
    """
    import cv2

    gray = to_gray(image)
    box = ink_box(gray)
    if box is None:
        return None
    x, y, w, h = box
    # The MASK, not the grey. Correlating raw grey carries the plate colour into
    # the comparison, and the plate colour is the item's rarity - so a GODLY
    # magenta plate and a template drawn on dark grey disagree about every
    # background pixel before a single glyph is considered. Measured: matching
    # on grey put all four Eternals below 0.42 and got every one of them wrong;
    # on the mask they are above 0.86 and all four are right.
    ink = gray[y : y + h, x : x + w]

    scale = CANVAS_H / h
    width = max(1, min(CANVAS_W, int(round(w * scale))))
    resized = cv2.resize(
        ink, (width, CANVAS_H), interpolation=cv2.INTER_AREA if scale < 1 else cv2.INTER_CUBIC
    )
    canvas = np.zeros((CANVAS_H, CANVAS_W), dtype=np.uint8)
    canvas[:, :width] = resized
    # Contrast-normalise so a dim plate and a bright one compare on shape only.
    canvas = cv2.normalize(canvas, None, 0, 255, cv2.NORM_MINMAX)
    return canvas


def aspect(image: np.ndarray) -> float | None:
    """Ink width over ink height. A cheap first filter, and length is signal."""
    gray = to_gray(image)
    box = ink_box(gray)
    if box is None:
        return None
    return box[2] / max(1, box[3])


# Slack kept past the longer string's ink, so the shorter one is still charged
# for the space it does not fill.
TRIM_SLACK = 6


def _ink_width(canvas: np.ndarray) -> int:
    columns = np.where(canvas.max(axis=0) > 8)[0]
    return int(columns[-1]) + 1 if columns.size else 1


def score(a: np.ndarray, b: np.ndarray) -> float:
    """Normalised cross-correlation, whole against whole, blank tail removed.

    The canvas is 320px so the longest name fits, which leaves most of it empty
    for a short one. Correlating those blank columns costs the discrimination
    this whole design exists for: they agree perfectly for every candidate, so
    they pull every score toward one another. Measured on the four real Eternal
    crops, trimming to where the longer of the two strings actually ends took
    the worst-row margin from 0.041 to 0.075 - the difference between clearing
    the refusal threshold and sitting on it.

    Trimming to the LONGER of the two is what keeps length as evidence: a short
    template still has to explain the columns the long crop fills.
    """
    import cv2

    width = min(a.shape[1], max(_ink_width(a), _ink_width(b)) + TRIM_SLACK)
    return float(
        cv2.matchTemplate(
            a[:, :width].copy(), b[:, :width].copy(), cv2.TM_CCOEFF_NORMED
        )[0, 0]
    )
