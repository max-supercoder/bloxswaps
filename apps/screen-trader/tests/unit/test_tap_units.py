"""A tap is confirmed by the thing that actually changes.

Slots and units are not the same measurement. A FIRST unit opens a slot; a
second unit of an item already in the offer lands inside the slot it is in and
leaves the slot count alone. Watching the wrong one fails in both directions:
demanding a new slot for a second unit calls a good tap a miss and abandons the
rest of the quantity, and skipping the check entirely reports every such tap as
landed without anything having looked.
"""

import numpy as np

from screen_trader.inventory_grid import TAP_ATTEMPTS, _tap_until_it_lands


class _Clock:
    def sleep(self, _s: float) -> None:
        return None

    def now(self) -> float:
        return 0.0


class _Reader:
    def read(self, _crop) -> str:
        return ""


class _Driver:
    """A window whose offer changes when, and only when, ``lands_on`` says."""

    def __init__(self, slots=0, units=0, lands_on=None, late=None) -> None:
        self.slots, self.units = slots, units
        self.lands_on, self.late = lands_on, late
        self.taps: list[tuple[int, int]] = []

    def screenshot(self):
        return np.zeros((450, 800, 3), dtype=np.uint8)

    def tap(self, x, y):
        self.taps.append((x, y))
        if self.lands_on is not None and len(self.taps) >= self.lands_on:
            self.slots += 1
            self.units += 1


def _wire(monkeypatch, driver):
    monkeypatch.setattr(
        "screen_trader.trade_window.offer_count", lambda _f, _s: driver.slots, raising=False
    )
    monkeypatch.setattr(
        "screen_trader.trade_window.offer_units",
        lambda _f, _r, _s: driver.units,
        raising=False,
    )


def test_a_second_unit_is_confirmed_by_the_badges_not_the_slots(monkeypatch) -> None:
    driver = _Driver(slots=1, units=1, lands_on=1)
    _wire(monkeypatch, driver)

    landed = _tap_until_it_lands(
        driver, 10, 20, clock=_Clock(), reader=_Reader(), expect_new_slot=False
    )

    assert landed is True
    assert len(driver.taps) == 1, "one tap, and it was seen to land"


def test_a_second_unit_that_never_lands_is_reported_as_a_miss(monkeypatch) -> None:
    """The failure the blind path could not report at all."""
    driver = _Driver(slots=1, units=1, lands_on=None)
    _wire(monkeypatch, driver)

    landed = _tap_until_it_lands(
        driver, 10, 20, clock=_Clock(), reader=_Reader(), expect_new_slot=False
    )

    assert landed is False
    assert len(driver.taps) == TAP_ATTEMPTS


def test_a_tap_that_lands_after_its_budget_is_not_tapped_again(monkeypatch) -> None:
    """Otherwise the retry puts a SECOND unit in the offer, and _finish only
    ever looks for shortfalls - so an over-offer passes the grid's own check."""
    driver = _Driver(slots=0, units=0)
    _wire(monkeypatch, driver)

    taps: list[int] = []
    original = driver.tap

    def late_tap(x, y):
        original(x, y)
        taps.append(1)
        if len(taps) == 1:
            # Lands, but only after the confirm budget has already expired.
            driver.slots += 1
            driver.units += 1

    driver.tap = late_tap
    # The measurement only sees the change on the NEXT attempt's first look.
    driver.slots = 0

    landed = _tap_until_it_lands(driver, 10, 20, clock=_Clock(), reader=_Reader())

    assert landed is True
    assert len(taps) == 1, "the late landing must not be tapped over"


def test_a_first_unit_still_uses_the_cheap_slot_count(monkeypatch) -> None:
    """Slots cost 0.02ms and badges cost an OCR pass each, so the cheap read is
    used wherever it can answer."""
    driver = _Driver(slots=0, units=0, lands_on=1)
    seen = []
    monkeypatch.setattr(
        "screen_trader.trade_window.offer_count",
        lambda _f, _s: seen.append("slots") or driver.slots,
        raising=False,
    )
    monkeypatch.setattr(
        "screen_trader.trade_window.offer_units",
        lambda _f, _r, _s: seen.append("units") or driver.units,
        raising=False,
    )

    assert _tap_until_it_lands(driver, 10, 20, clock=_Clock(), reader=_Reader())
    assert "units" not in seen


def test_an_over_offer_is_caught_and_not_just_a_shortfall(monkeypatch) -> None:
    """The read-back could only ever see items MISSING. A tap that landed twice,
    or a card that was not this plan's, left the offer holding more than the leg
    asked for and passed the grid's own check - only the API stopped it."""
    from screen_trader import inventory_grid

    monkeypatch.setattr(
        "screen_trader.trade_window.read_offer",
        lambda *a: [("Gifts", 1), ("Stockings", 2)],
        raising=False,
    )
    monkeypatch.setattr(
        "screen_trader.trade_window.offer_units", lambda *a: 3, raising=False
    )

    class _Screen:
        def screenshot(self):
            return None

    from screen_trader.trade_plan import PlanItem

    by_key = {
        "g": PlanItem("Gifts", 1, item_id="g"),
        "s": PlanItem("Stockings", 1, item_id="s"),
    }

    # Two were meant to go in, three are in there.
    try:
        inventory_grid._finish(_Screen(), None, {"g": 1, "s": 1}, {}, by_key, 0)
    except inventory_grid.GridReadError as exc:
        assert "were meant to be in it" in str(exc)
    else:
        raise AssertionError("an over-offer must not pass silently")


def test_items_already_in_the_offer_are_not_counted_as_an_excess(
    monkeypatch,
) -> None:
    """A leg can be filled in more than one pass, so the check is against what
    the offer held when this pass STARTED, not against zero."""
    from screen_trader import inventory_grid
    from screen_trader.trade_plan import PlanItem

    monkeypatch.setattr(
        "screen_trader.trade_window.read_offer",
        lambda *a: [("Gifts", 1), ("Stockings", 2)],
        raising=False,
    )
    monkeypatch.setattr(
        "screen_trader.trade_window.offer_units", lambda *a: 3, raising=False
    )

    class _Screen:
        def screenshot(self):
            return None

    by_key = {"s": PlanItem("Stockings", 1, item_id="s")}

    assert inventory_grid._finish(
        _Screen(), None, {"s": 2}, {}, by_key, 1
    ) == {"s": 2}


def test_two_plan_lines_sharing_a_name_cannot_be_satisfied_by_one_slot(
    monkeypatch,
) -> None:
    """The per-item read-back sums every offer label that matches the display
    name, so with `Stickers` on three different items ONE slot holding one unit
    answers "did it land" for all of them. MEASURED: a withdrawal of two
    different Stickers reported both added with one in the window."""
    from screen_trader import inventory_grid
    from screen_trader.trade_plan import PlanItem

    monkeypatch.setattr(
        "screen_trader.trade_window.read_offer", lambda *a: [("Stickers", 1)], raising=False
    )
    monkeypatch.setattr(
        "screen_trader.trade_window.offer_units", lambda *a: 1, raising=False
    )

    class _Screen:
        def screenshot(self):
            return None

    by_key = {
        "a": PlanItem("Stickers", 1, item_id="a"),
        "b": PlanItem("Stickers", 1, item_id="b"),
    }

    try:
        inventory_grid._finish(_Screen(), None, {"a": 1, "b": 1}, {}, by_key, 0)
    except inventory_grid.GridReadError as exc:
        assert "were meant to be in it" in str(exc)
    else:
        raise AssertionError("half a leg must not report as filled")


def test_the_walk_confirms_its_taps_like_the_search_does(monkeypatch) -> None:
    """The walk tapped, slept and counted it as added - and that count is what
    the offer is now REPORTED from, so a swallowed tap there became a claim to
    the API that an item is in the window when it is not."""
    import inspect

    from screen_trader import inventory_grid

    source = inspect.getsource(inventory_grid.add_plan)
    walk = source.split("scroll_to_top", 1)[1]
    assert "_tap_until_it_lands" in walk, "the walk must confirm its own taps"
    assert "added[hit] = added.get(hit, 0) + 1" in walk
    # And it must not count the tap before the confirmation.
    tap_at = walk.index("_tap_until_it_lands")
    count_at = walk.index("added[hit] = added.get(hit, 0) + 1")
    assert tap_at < count_at, "confirm first, then count"
