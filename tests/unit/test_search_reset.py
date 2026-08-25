"""A search the window wiped is not the same as an item that is not there.

The partner changing their offer re-renders the whole trade window and clears
the in-grid search field. The filter that was showing the card a moment ago
comes back empty with the card still sitting in the grid, and the bot used to
read that as "not found" and walk the entire inventory instead - the slowest
path it has, taken because of something the partner did.
"""

import numpy as np

from agent.trade_window import SEARCH_BOX, search_strip, search_was_reset


def _frame(fill: int = 0) -> np.ndarray:
    return np.full((450, 800, 3), fill, dtype=np.uint8)


def _typed_into(frame: np.ndarray) -> np.ndarray:
    """Put some ink where the search text sits."""
    x, y, w, h = SEARCH_BOX
    frame[y + 4 : y + h - 4, x + 4 : x + w - 20] = 240
    return frame


def test_the_field_is_read_as_pixels_not_text() -> None:
    strip = search_strip(_typed_into(_frame()))

    assert strip is not None
    assert strip.shape[0] > 0 and strip.shape[1] > 0


def test_an_unchanged_field_is_not_a_reset() -> None:
    typed = search_strip(_typed_into(_frame()))

    assert not search_was_reset(typed, typed)


def test_a_cleared_field_is_a_reset() -> None:
    typed = search_strip(_typed_into(_frame()))
    cleared = search_strip(_frame())

    assert search_was_reset(typed, cleared)


def test_a_touch_of_noise_is_not_a_reset() -> None:
    """A caret blinking or one dithered pixel must not send it retyping."""
    before = _typed_into(_frame())
    after = before.copy()
    x, y, _, _ = SEARCH_BOX
    after[y + 5, x + 5] = 0

    assert not search_was_reset(search_strip(before), search_strip(after))


def test_a_missing_strip_is_never_called_a_reset() -> None:
    """No evidence is not evidence: retyping blind would loop on a dead frame."""
    typed = search_strip(_typed_into(_frame()))

    assert not search_was_reset(None, typed)
    assert not search_was_reset(typed, None)
    assert not search_was_reset(None, None)
