"""RapidOCR text reader for fixed crops.

Callers pass a box they already measured, so detection is off and only
recognition runs: ~10 ms against 2123 ms for a full-frame pass.

Recognition fragments ("Bat" comes back as 'B' + 'at'), so pieces are joined by
``item_match.join_fragments`` and resolved against the known candidate set,
never compared to an item name directly.
"""

from __future__ import annotations

import logging
from typing import Any

import numpy as np

from screen_trader.item_match import join_fragments

logger = logging.getLogger(__name__)

# With detection off the model gets the crop as given, so it has to be legible on
# its own: a 25px label at 32px read as 'X', the same crop at 75px read "Frostflame".
MIN_OCR_HEIGHT = 72


class OcrUnavailable(Exception):
    """RapidOCR is not installed in this environment."""


def _engine() -> Any:
    global _ENGINE
    try:
        return _ENGINE
    except NameError:
        pass
    try:
        from rapidocr_onnxruntime import RapidOCR
    except ImportError as exc:
        raise OcrUnavailable(
            "rapidocr_onnxruntime is required to read text off the screen"
        ) from exc
    _ENGINE = RapidOCR()
    return _ENGINE


def _row_text(row: Any) -> str:
    """Text out of a RapidOCR row, whichever shape this call produced.

    Detection on: ``[box, text, score]``. With ``use_det=False``: ``(text, score)``.
    """
    if isinstance(row, (list, tuple)):
        if len(row) >= 3:
            return str(row[1])
        if len(row) >= 1 and isinstance(row[0], str):
            return row[0]
    return str(row)


class RapidOcrReader:
    """A ``window_reader.TextReader``: text in a crop, or "" if illegible."""

    def __init__(self) -> None:
        self._ocr = _engine()

    def read(self, image: np.ndarray) -> str:
        if image is None or image.size == 0:
            return ""
        crop = image
        if crop.shape[0] < MIN_OCR_HEIGHT:
            import cv2

            scale = MIN_OCR_HEIGHT / crop.shape[0]
            crop = cv2.resize(
                crop,
                (max(1, round(crop.shape[1] * scale)), MIN_OCR_HEIGHT),
                interpolation=cv2.INTER_CUBIC,
            )
        try:
            # Detection is the expensive stage (585ms on one label crop) and the
            # caller already knows where the text is.
            result, _elapsed = self._ocr(
                crop, use_det=False, use_cls=False, use_rec=True
            )
        except Exception as exc:
            logger.warning("ocr_failed reason=%s", exc)
            return ""
        if not result:
            return ""
        return join_fragments([_row_text(row) for row in result])
