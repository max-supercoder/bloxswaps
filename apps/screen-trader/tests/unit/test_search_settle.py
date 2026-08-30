"""A search that has not painted yet must not read as "the item is not here".

MEASURED on a recording of both screens: the harness typed `Stickers` the
instant the trade window opened, read the grid four times, got nothing each
time, and gave up - while the frames a fraction of a second later showed the
three cards it was looking for. The fixed settle after typing is a guess about
how busy the emulator is; the grid changing is the event itself.
"""

import numpy as np

from screen_trader.inventory_grid import SEARCH_XY, add_one_by_search, type_search
from screen_trader.trade_plan import PlanItem


class _Clock:
    def __init__(self) -> None:
        self.slept = 0.0

    def now(self) -> float:
        return self.slept

    def sleep(self, seconds: float) -> None:
        self.slept += seconds


class _Screen:
    """A grid that stays blank for ``blank_for`` frames, then paints.

    ``settle_after`` frames of the paint still moving, so a reader that stops at
    the first change reads a half-drawn grid.
    """

    def __init__(self, blank_for: int, settle_after: int = 0) -> None:
        self.blank_for = blank_for
        self.settle_after = settle_after
        self.frames = 0
        self.taps: list[tuple[int, int]] = []

    def screenshot(self):
        self.frames += 1
        if self.frames <= self.blank_for:
            value = 0
        elif self.frames <= self.blank_for + self.settle_after:
            value = 20 + (self.frames % 6) * 30  # still moving
        else:
            value = 90
        return np.full((450, 800, 3), value, dtype=np.uint8)

    def tap(self, x: int, y: int) -> None:
        self.taps.append((x, y))


def _no_shell(monkeypatch) -> None:
    monkeypatch.setattr("screen_trader.inventory_grid._shell", lambda *a, **k: None)


def test_typing_waits_for_the_grid_rather_than_a_fixed_sleep(monkeypatch) -> None:
    _no_shell(monkeypatch)
    screen = _Screen(blank_for=8)

    assert type_search(screen, "Stickers", clock=_Clock()) is True
    assert screen.frames > 8, "it must have looked more than once"


def test_a_grid_that_never_repaints_reports_the_filter_never_applied(
    monkeypatch,
) -> None:
    _no_shell(monkeypatch)
    screen = _Screen(blank_for=10_000)

    assert type_search(screen, "Stickers", clock=_Clock()) is False


def test_a_slow_grid_is_searched_again_instead_of_being_called_empty(
    monkeypatch,
) -> None:
    """The whole point: nothing found AND the filter never took is not an
    answer, so it is typed again rather than sending the bot on a 60-second walk
    of the entire inventory."""
    _no_shell(monkeypatch)
    looks: list[int] = []

    def _candidates(driver, _reader, _want):
        looks.append(driver.frames)
        # Only once the grid has painted does the item appear.
        return [(240, 1)] if driver.frames > 30 else []

    monkeypatch.setattr("screen_trader.inventory_grid.search_candidates", _candidates)
    monkeypatch.setattr(
        "screen_trader.inventory_grid._tap_until_it_lands", lambda *a, **k: True
    )
    screen = _Screen(blank_for=10_000)

    from screen_trader.inventory_grid import Search

    outcome = add_one_by_search(
        screen, None, PlanItem("Stickers", 1), clock=_Clock()
    )

    assert outcome is Search.ADDED
    assert len(looks) > 1, "one empty read of an unpainted grid is not an answer"
    assert SEARCH_XY in screen.taps


def test_a_grid_still_repainting_is_not_a_settled_answer(monkeypatch) -> None:
    """Measured: reading on the first frame that differed returned the PREVIOUS
    result set, and a card already taken into the offer was tapped again."""
    _no_shell(monkeypatch)
    screen = _Screen(blank_for=4, settle_after=9)

    assert type_search(screen, "Stickers", clock=_Clock()) is True
    assert screen.frames > 4 + 9, "it must wait for the paint to stop moving"
