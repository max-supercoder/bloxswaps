"""Adding by search: what it refuses, and why."""

from __future__ import annotations

import numpy as np

from agent.trade_window import SLOTS_PER_SIDE, label_box
import pytest

from agent.inventory_grid import SEARCH_XY, add_one_by_search, search_candidates
from agent.trade_plan import PlanItem


class _Clock:
    def now(self) -> float:
        return 0.0

    def sleep(self, _s: float) -> None:
        return None


class _Screen:
    """A screen where tapping a card actually fills an offer slot.

    The real one does, and the adder now confirms it rather than tapping and
    hoping: a swallowed tap used to surface only at the end of the leg, as
    "tapped but not in the offer", with the whole trade already lost.
    """

    serial = "127.0.0.1:16417"

    def __init__(self, *, taps_land: bool = True) -> None:
        self.taps: list[tuple[int, int]] = []
        self.taps_land = taps_land

    def screenshot(self):
        frame = np.zeros((450, 800, 3), dtype=np.uint8)
        if self.taps_land:
            for index, _ in enumerate(self.taps[:SLOTS_PER_SIDE]):
                box = label_box("bot", index)
                frame[box.y : box.y + box.h, box.x : box.x + box.w] = 255
        return frame

    def tap(self, x: int, y: int) -> None:
        self.taps.append((x, y))


def _no_shell(monkeypatch) -> None:
    monkeypatch.setattr("agent.inventory_grid._shell", lambda *a, **k: None)


def test_two_candidates_are_refused_rather_than_guessed(monkeypatch) -> None:
    # 388 items share display name AND rarity AND chroma and differ only in
    # artwork. A second candidate means the screen cannot tell them apart, so
    # tapping either would be a guess with someone else's item.
    _no_shell(monkeypatch)
    monkeypatch.setattr(
        "agent.inventory_grid.search_candidates", lambda *a, **k: [(240, 0), (240, 1)]
    )
    screen = _Screen()

    added = add_one_by_search(screen, None, PlanItem("Stickers", 1), clock=_Clock())

    assert added is False
    # The search field itself is fair game; a CARD is not.
    assert screen.taps == [SEARCH_XY], "must not tap a card when it is ambiguous"


def test_no_candidate_falls_back_instead_of_tapping(monkeypatch) -> None:
    _no_shell(monkeypatch)
    monkeypatch.setattr("agent.inventory_grid.search_candidates", lambda *a, **k: [])
    screen = _Screen()

    assert add_one_by_search(screen, None, PlanItem("Ghost", 1), clock=_Clock()) is False
    assert screen.taps == [SEARCH_XY], "no card tapped when nothing matched"


def test_a_single_candidate_is_tapped_at_its_card_centre(monkeypatch) -> None:
    _no_shell(monkeypatch)
    monkeypatch.setattr("agent.inventory_grid.search_candidates", lambda *a, **k: [(240, 1)])
    screen = _Screen()

    assert add_one_by_search(screen, None, PlanItem("Rainbow", 1), clock=_Clock()) is True
    assert screen.taps[0] == SEARCH_XY
    assert len(screen.taps) == 2, "the search field, then the card"


def test_a_lone_card_is_still_checked_against_the_picture(monkeypatch) -> None:
    """The dangerous shortcut: one card matched the text, so tap it.

    Measured, a grid holding a single `Summer_Stickers_K_2023` was tapped into
    the offer for a `Stickers_G_2024` line - both print "Stickers" on a grey
    COMMON plate, and skipping the artwork when there was nothing to compare
    against meant nothing looked at the picture at all. The tap then emptied
    that plan line, so the walk that would have found the right card never ran.
    """
    frame = np.zeros((450, 800, 3), dtype=np.uint8)
    monkeypatch.setattr("agent.inventory_grid.detect_row_ys", lambda _f: [240])
    monkeypatch.setattr(
        "agent.inventory_grid.read_row_label",
        lambda _f, _r, _y, col: "Stickers" if col == 0 else "",
    )
    monkeypatch.setattr("agent.inventory_grid.card_is_chroma_at", lambda *_a: False)
    monkeypatch.setattr("agent.inventory_grid.rarity_from_plate", lambda *_a: "COMMON")

    looked = []
    monkeypatch.setattr(
        "agent.inventory_grid._artwork_filter",
        lambda _f, hits, _w: looked.append(hits) or [],
    )

    want = PlanItem(
        "Stickers",
        1,
        "COMMON",
        image="wanted.webp",
        lookalikes=({"itemDetailsId": "other", "image": "other.webp"},),
    )
    assert search_candidates(_Screen(), None, want) == []
    assert looked == [[(240, 0)]], "the single hit must still be ranked"


def test_a_shared_name_with_no_render_refuses_rather_than_passing_them_all(
    monkeypatch,
) -> None:
    """Other items read identically and there is no picture to separate them.

    Returning the hits unfiltered said "any of these will do", which is the
    opposite of what is known.
    """
    frame = np.zeros((450, 800, 3), dtype=np.uint8)
    monkeypatch.setattr("agent.inventory_grid.detect_row_ys", lambda _f: [240])
    monkeypatch.setattr(
        "agent.inventory_grid.read_row_label",
        lambda _f, _r, _y, col: "Stickers" if col < 2 else "",
    )
    monkeypatch.setattr("agent.inventory_grid.card_is_chroma_at", lambda *_a: False)
    monkeypatch.setattr("agent.inventory_grid.rarity_from_plate", lambda *_a: "COMMON")

    want = PlanItem(
        "Stickers",
        1,
        "COMMON",
        image=None,
        lookalikes=({"itemDetailsId": "other", "image": "other.webp"},),
    )

    assert search_candidates(_Screen(), None, want) == []


def test_candidates_are_gated_not_just_name_matched(monkeypatch) -> None:
    """The filter is a SUBSTRING match: "Ice" returns four different items.

    So a result set is a shortlist, and every entry still has to pass the same
    name/rarity/chroma gate the grid walk applies.
    """
    frame = np.zeros((450, 800, 3), dtype=np.uint8)
    monkeypatch.setattr("agent.inventory_grid.detect_row_ys", lambda _f: [240])
    monkeypatch.setattr(
        "agent.inventory_grid.read_row_label",
        lambda _f, _r, _y, col: ["Icebreaker", "Icepiercer", "", ""][col],
    )
    monkeypatch.setattr("agent.inventory_grid.card_is_chroma_at", lambda *a: False)
    monkeypatch.setattr("agent.inventory_grid.rarity_from_plate", lambda *a: "ANCIENT")

    class _F:
        def screenshot(self):
            return frame

    hits = search_candidates(_F(), None, PlanItem("Icepiercer", 1, "ANCIENT", False))

    assert hits == [(240, 1)], "only the card whose label actually matches"


def test_a_fully_satisfied_plan_leaves_no_outstanding_keys(monkeypatch) -> None:
    """_finish raises on a non-empty dict, and {"Rainbow": 0} is non-empty.

    Decrementing to zero instead of removing made a completely successful add
    report that it never found the item, which cancels the trade.
    """
    from agent import inventory_grid as ig

    seen: dict = {}
    monkeypatch.setattr(ig, "select_tab", lambda *a, **k: None)
    monkeypatch.setattr(ig, "add_one_by_search", lambda *a, **k: True)

    def _capture(_driver, _reader, added, outstanding):
        seen["added"], seen["outstanding"] = added, outstanding
        return added

    monkeypatch.setattr(ig, "_finish", _capture)

    result = ig.add_plan(_Screen(), None, [PlanItem("Rainbow", 2)], clock=_Clock())

    assert seen["outstanding"] == {}, "satisfied lines must be removed, not zeroed"
    assert result == {"Rainbow": 2}


def test_the_user_side_of_a_deposit_is_translatable(monkeypatch) -> None:
    """A deposit sends no add_items_to_trade, so the request carries the table.

    Without it the bot reports the card's display name ("Sandy") and the API,
    which matches on in-game names, sees Sandy_G_2024 as missing - measured
    live as `slot_unresolved ... label='Sandy' rarity=COMMON`.
    """
    from agent.runner import AgentRunner

    items = [
        {
            "name": "Sandy_G_2024",
            "quantity": 1,
            "displayName": "Sandy",
            "rarity": "COMMON",
            "chroma": False,
            "itemDetailsId": "abc",
            "category": "Gun",
        }
    ]

    expected = AgentRunner._expected(items)

    assert len(expected) == 1
    assert expected[0].in_game_name == "Sandy_G_2024"
    assert expected[0].label == "Sandy", "the card shows the display name"
    assert expected[0].rarity == "COMMON"
    assert expected[0].item_details_id == "abc"


def test_absent_user_items_are_not_an_error() -> None:
    from agent.runner import AgentRunner

    assert AgentRunner._expected(None) == ()
    assert AgentRunner._expected([]) == ()


def test_a_leg_that_owes_items_waits_instead_of_declaring_nothing_to_offer() -> None:
    """Measured: add_items_to_trade arrived 12s after the window opened, and the
    8s grace made the bot declare "nothing_to_offer" 3s early. It then sat in a
    window it could never fill until the backend timed the trade out."""
    from agent.trade_session import LEG_GRACE_S, LEG_ITEMS_GRACE_S

    assert LEG_ITEMS_GRACE_S > LEG_GRACE_S, "owing items must wait longer"
    assert LEG_ITEMS_GRACE_S >= 20, "must cover a measured 12s dispatch"


def test_a_request_from_the_wrong_player_is_declined(monkeypatch) -> None:
    """The guard exists but was never given its arguments, so it could not fire.

    A stranger's request would be ACCEPTED mid-session: the trade-request scene
    is handled above the live-trade branch, policy defaults to "accept", and
    nothing downstream checks who is in the window.
    """
    import numpy as np

    from agent import trade_flow

    monkeypatch.setattr(trade_flow, "detect_trade_request", lambda *a, **k: object())
    monkeypatch.setattr(trade_flow, "incoming_request_sender", lambda *a, **k: "attacker")
    seen = {}

    def _fake_hit(_frame, _specs, tid, **_kw):
        seen["tid"] = tid
        return None

    monkeypatch.setattr(trade_flow, "_hit", _fake_hit)

    trade_flow.handle_trade_request(
        _Screen(),
        frame=np.zeros((450, 800, 3), dtype=np.uint8),
        reader=object(),
        expected_sender="opbloxbm",
        clock=_Clock(),
    )

    assert "decline" in seen["tid"], "a stranger's request must not be accepted"


def test_search_narrows_same_name_cards_by_artwork(monkeypatch) -> None:
    """The bot holds three items that all read "Stickers" on a grey plate.

    Refusing there was safe but sent the add down a full grid walk, which ate
    the whole trade timeout: measured 86s on the add against an 81s budget.
    """
    import cv2

    from agent import artwork, inventory_grid
    from agent.trade_window import Box
    from agent.trade_plan import PlanItem

    cards = {}
    for index in range(3):
        img = cv2.imread("tests/fixtures/artwork/sticker_%d.png" % index)
        if img is None:
            pytest.skip("artwork fixtures not present")
        cards[index] = img

    # Three cards on screen; the wanted one is the middle column.
    monkeypatch.setattr(inventory_grid, "detect_row_ys", lambda _f: [277])
    monkeypatch.setattr(inventory_grid, "read_row_label", lambda *a: "Stickers")
    monkeypatch.setattr(inventory_grid, "card_is_chroma_at", lambda *a: False)
    monkeypatch.setattr(inventory_grid, "rarity_from_plate", lambda *a: "COMMON")
    # A real Box, so the scaling every other read applies is exercised here too.
    monkeypatch.setattr(
        inventory_grid,
        "row_card_box",
        lambda _y, col: Box(col * 100, 0, 78, 74),
    )
    monkeypatch.setattr(
        artwork, "reference", lambda url: {"g0": cards[0], "k1": cards[1]}.get(url)
    )

    # The reference size the boxes are written against, so scaling is identity.
    frame = np.zeros((450, 800, 3), dtype=np.uint8)
    frame[0:74, 0:78] = cards[0][:74, :78]
    frame[0:74, 100:178] = cards[1][:74, :78]

    class _F:
        def screenshot(self):
            return frame

    want = PlanItem(
        "Stickers", 1, "COMMON", False,
        image="g0",
        lookalikes=({"itemDetailsId": "k", "image": "k1"},),
    )

    hits = inventory_grid.search_candidates(_F(), None, want)

    assert hits == [(277, 0)], "only the card the artwork says is the wanted item"


def test_three_leg_lines_sharing_one_display_name_are_all_added(monkeypatch) -> None:
    """Live failure: a leg for Stickers_G_2024 + Stickers_G_2025 +
    Summer_Stickers_K_2023 added ONE item and reported the plan filled.

    ``outstanding`` was keyed by display name, and all three print "Stickers",
    so the dict held a single entry and two items were silently dropped.
    """
    from agent import inventory_grid
    from agent.trade_plan import PlanItem

    plan = [
        PlanItem("Stickers", 1, "COMMON", False, item_id="a"),
        PlanItem("Stickers", 1, "COMMON", False, item_id="b"),
        PlanItem("Stickers", 1, "COMMON", False, item_id="c"),
    ]

    seen: dict = {}
    monkeypatch.setattr(inventory_grid, "select_tab", lambda *a, **k: None)
    monkeypatch.setattr(inventory_grid, "add_one_by_search", lambda *a, **k: True)
    monkeypatch.setattr(
        inventory_grid,
        "_finish",
        lambda _d, _r, added, outstanding: seen.update(
            added=added, outstanding=outstanding
        )
        or added,
    )

    inventory_grid.add_plan(_Screen(), None, plan, clock=_Clock())

    assert seen["outstanding"] == {}, "every line must be satisfied"
    assert seen["added"] == {"Stickers": 3}, "all three, not one"


def test_the_walk_will_not_tap_a_card_the_search_just_refused(monkeypatch) -> None:
    """The fallback undid the check.

    search_candidates declines a `Summer_Stickers_K_2023` standing in for a
    `Stickers_G_2024`, add_plan falls through to the grid walk, and the walk
    used to select on the written gates alone - same label, same COMMON plate,
    no chroma chip - and tap that very card. The offer read-back only compares
    normalised labels, which are identical across the whole collision group, so
    nothing downstream noticed until the API cancelled the leg.
    """
    from agent import inventory_grid
    from agent.trade_plan import PlanItem

    frame = np.zeros((450, 800, 3), dtype=np.uint8)
    monkeypatch.setattr(inventory_grid, "detect_row_ys", lambda _f: [277])
    monkeypatch.setattr(
        inventory_grid, "read_row_label", lambda *a: "Stickers" if a[3] == 0 else ""
    )
    monkeypatch.setattr(inventory_grid, "card_is_chroma_at", lambda *a: False)
    monkeypatch.setattr(inventory_grid, "rarity_from_plate", lambda *a: "COMMON")
    monkeypatch.setattr(inventory_grid, "read_row_quantity", lambda *a: 1)
    monkeypatch.setattr(inventory_grid, "select_tab", lambda *a, **k: None)
    monkeypatch.setattr(inventory_grid, "scroll_to_top", lambda *a, **k: None)
    monkeypatch.setattr(inventory_grid, "add_one_by_search", lambda *a, **k: False)
    monkeypatch.setattr(inventory_grid, "_finish", lambda *a, **k: None)
    # The picture says this card is NOT the wanted item.
    monkeypatch.setattr(inventory_grid, "_artwork_filter", lambda _f, _h, _w: [])

    screen = _Screen()
    screen.screenshot = lambda: frame
    want = PlanItem(
        "Stickers",
        1,
        "COMMON",
        image="wanted.webp",
        lookalikes=({"itemDetailsId": "other", "image": "other.webp"},),
    )

    with pytest.raises(Exception):
        inventory_grid.add_plan(screen, None, [want], clock=_Clock(), max_scrolls=1)

    assert screen.taps == [], "a card the picture rejected must not be tapped"


def test_an_ocr_slip_in_the_offer_does_not_lose_a_trade(monkeypatch) -> None:
    """The read-back compares one OCR read against another, and demanded they
    agree exactly.

    Measured live: the bot found and tapped `Gifts` at margin 0.666, the offer
    slot then read "gifs", and a withdrawal the bot had got right was cancelled
    as BOT_MISSING_ITEMS. Which item it is was settled by the artwork before the
    tap; this check only asks whether the tap landed.
    """
    from agent import inventory_grid

    monkeypatch.setattr(
        inventory_grid,
        "read_offer",
        lambda *a: [("gifs", 1), ("stockings", 1)],
        raising=False,
    )
    monkeypatch.setattr(
        "agent.trade_window.read_offer", lambda *a: [("gifs", 1), ("stockings", 1)]
    )
    screen = _Screen()

    added = inventory_grid._finish(
        screen, None, {"Gifts": 1, "Stockings": 1}, outstanding={}
    )

    assert added == {"Gifts": 1, "Stockings": 1}


def test_the_read_back_still_catches_an_item_that_never_landed(monkeypatch) -> None:
    """Tolerating OCR noise must not tolerate a missing item: a tap that changed
    the card but never reached the offer is exactly what this check exists for."""
    from agent import inventory_grid

    monkeypatch.setattr(
        "agent.trade_window.read_offer", lambda *a: [("stockings", 1)]
    )
    screen = _Screen()

    with pytest.raises(inventory_grid.GridReadError, match="not in the offer"):
        inventory_grid._finish(
            screen, None, {"Gifts": 1, "Stockings": 1}, outstanding={}
        )


def test_a_swallowed_tap_is_retried_rather_than_reported_as_added(monkeypatch) -> None:
    """A tap that never lands must not be counted as an add.

    MEASURED live: a leg filling three slots identified two of them at artwork
    margins of 0.863 and 0.965, tapped the third, slept, and reported success.
    The miss surfaced only at the end as "tapped but not in the offer", by which
    point the leg was already lost to BOT_MISSING_ITEMS.
    """
    _no_shell(monkeypatch)
    monkeypatch.setattr(
        "agent.inventory_grid.search_candidates", lambda *a, **k: [(277, 0)]
    )
    screen = _Screen(taps_land=False)

    added = add_one_by_search(screen, None, PlanItem("Rainbow", 1), clock=_Clock())

    assert added is False, "a tap that never filled a slot is not an add"
    assert len(screen.taps) > 1, "it must try again rather than give up on one tap"
