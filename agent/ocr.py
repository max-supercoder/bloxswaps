"""RapidOCR text reader for fixed crops.

The agent never OCRs a whole frame: a full-frame pass measured 2123 ms, against
~10 ms for a recognition-only pass over a crop whose bounds are already known
from geometry. Every caller here passes a box it measured, so detection has
nothing to find and only recognition runs.

Fragmentation is expected rather than avoided — "Bat" comes back as 'B' + 'at'
— so pieces are joined by ``item_match.join_fragments`` and resolved against the
known candidate set, never compared to an item name directly.
"""

from __future__ import annotations

import logging
from typing import Any

import numpy as np

from agent.item_match import join_fragments

logger = logging.getLogger(__name__)

# Upscale small crops before recognition. With detection disabled the model gets
# the crop exactly as given, so it has to be big enough on its own: a 25px label
# upscaled to 32 read as 'X', the same crop at 3x (75px) read "Frostflame".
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
    except ImportError as exc:  # noqa: BLE001
        raise OcrUnavailable(
            "rapidocr_onnxruntime is required to read text off the screen"
        ) from exc
    _ENGINE = RapidOCR()
    return _ENGINE


def _row_text(row: Any) -> str:
    """Text out of a RapidOCR row, whichever shape this call produced.

    With detection on a row is ``[box, text, score]``; with ``use_det=False``
    there is no box and it is ``(text, score)``.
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
            # Detection is the expensive stage and there is nothing for it to
            # find: the caller already knows where the text is. Measured on one
            # label crop, det+rec was 585ms — eight of those is the 7.6s an item
            # add was taking. Recognition alone reads the crop as given.
            result, _elapsed = self._ocr(
                crop, use_det=False, use_cls=False, use_rec=True
            )
        except Exception as exc:  # noqa: BLE001 — OCR failure is not a crash
            logger.warning("ocr_failed reason=%s", exc)
            return ""
        if not result:
            return ""
        return join_fragments([_row_text(row) for row in result])
