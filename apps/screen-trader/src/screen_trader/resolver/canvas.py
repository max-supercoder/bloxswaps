"""Put a rendered string and a captured plate onto the same footing.

`cv2.matchTemplate` keeps the best sliding window, which is exactly wrong here:
`Eternal` hides inside an `Eternal III` plate and scores near 1.0. Every
comparison in this module is therefore whole-image against whole-image, on a
canvas normalised from the ink rather than from the box, so a longer string
stays longer and cannot hide inside its neighbour.
"""

from __future__ import annotations

import numpy as np

# Height is what the glyphs are resized to; width is fixed so strings of
# different length fill different fractions of it - the signal that separates a
# name from its own prefix.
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

    Not the binary mask: the text is 13px tall and most of its shape lives in
    the anti-aliased edge. Measured on the four real Eternals, the mask
    correlated 0.50-0.57 and the lift 0.86-0.89.
    """
    backdrop = np.median(gray, axis=0)
    lift = gray.astype(np.int16) - backdrop.astype(np.int16)
    return np.clip(lift, 0, 255).astype(np.uint8)


def ink_mask(gray: np.ndarray) -> np.ndarray:
    """Text pixels, keyed off the plate rather than off brightness.

    The plate is the item's rarity colour and some are bright enough to sit
    close to white text in grey, so a brightness split lands inside the plate: a
    real `Night` crop came back with the whole label called ink, 48.5% of it.

    The plate is constant down each column, so a pixel is ink when it differs
    from its own column's MEDIAN - true on any plate hue, and needing no
    knowledge of where the plate sits (a fixed band that lands on plate in a
    28px lobby crop lands on black border in a 37px trade crop).
    """
    import cv2

    # Otsu on the backdrop-subtracted image, not on the raw grey: subtracting
    # the plate removes the hue, and Otsu then splits text from what is left
    # without needing to know either level. Measured on 12 crops: 8/12 right,
    # against 5/12 for Otsu on raw grey and 2/12 for a hard cut on the lift.
    blurred = cv2.GaussianBlur(ink_lift(gray), (3, 3), 0)
    _, mask = cv2.threshold(blurred, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    if mask.mean() > 127:
        mask = 255 - mask
    return mask


def ink_box(gray: np.ndarray) -> tuple[int, int, int, int] | None:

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
    # The mask locates the ink; the canvas is built from the grey inside its box.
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

    Blank columns agree perfectly for every candidate, so correlating them pulls
    every score together. Trimming to where the LONGER of the two strings ends
    keeps length as evidence - a short template still has to explain the columns
    the long crop fills - and took the worst-row margin on the four real
    Eternals from 0.041 to 0.075.
    """
    import cv2

    width = min(a.shape[1], max(_ink_width(a), _ink_width(b)) + TRIM_SLACK)
    return float(
        cv2.matchTemplate(
            a[:, :width].copy(), b[:, :width].copy(), cv2.TM_CCOEFF_NORMED
        )[0, 0]
    )
