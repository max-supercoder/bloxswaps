"""Telling apart two items whose cards read identically."""

from __future__ import annotations

import cv2
import numpy as np
import pytest

from screen_trader import artwork
from screen_trader.trade_driver import resolve
from screen_trader.trade_session import ExpectedItem

FIXTURE = "tests/fixtures/live800/search_common_sandy800.png"


def _card(column: int) -> np.ndarray:
    from screen_trader.inventory_grid import row_card_box

    frame = cv2.imread(FIXTURE)
    assert frame is not None
    box = row_card_box(frame, 277, column)
    return frame[box.y : box.y + box.h, box.x : box.x + box.w]


def _stub_refs(monkeypatch, mapping: dict) -> None:
    monkeypatch.setattr(artwork, "reference", lambda url: mapping.get(url))


def test_two_identical_looking_cards_are_separated_by_artwork(monkeypatch) -> None:
    """`Sandy` (Knife) and `Sandy_G_2024` (Gun) print the same name on the same
    grey COMMON plate, carry no chroma chip, and type is not drawn anywhere."""
    knife, gun = _card(0), _card(1)
    _stub_refs(monkeypatch, {"knife.webp": knife, "gun.webp": gun})

    expected = (
        ExpectedItem("Sandy", 1, display_name="Sandy", rarity="COMMON", image="knife.webp"),
        ExpectedItem("Sandy_G_2024", 1, display_name="Sandy", rarity="COMMON", image="gun.webp"),
    )

    got_knife = resolve("Sandy", rarity="COMMON", chroma=False, expected=expected, crop=knife)
    got_gun = resolve("Sandy", rarity="COMMON", chroma=False, expected=expected, crop=gun)

    assert got_knife is not None and got_knife.in_game_name == "Sandy"
    assert got_gun is not None and got_gun.in_game_name == "Sandy_G_2024"


def test_without_the_artwork_the_same_pair_is_refused() -> None:
    """Refusing is the correct answer when nothing can separate them - this is
    what a live Stickers deposit hit: two slots, both `label='Stickers'`."""
    expected = (
        ExpectedItem("Stickers_G_2025", 1, display_name="Stickers", rarity="COMMON"),
        ExpectedItem("Summer_Stickers_K_2023", 1, display_name="Stickers", rarity="COMMON"),
    )

    assert resolve("Stickers", rarity="COMMON", chroma=False, expected=expected) is None


def test_a_missing_reference_refuses_rather_than_ranking_the_rest(monkeypatch) -> None:
    """The item whose reference is missing might be the one that would have won."""
    knife, gun = _card(0), _card(1)
    _stub_refs(monkeypatch, {"knife.webp": knife})

    expected = (
        ExpectedItem("Sandy", 1, display_name="Sandy", rarity="COMMON", image="knife.webp"),
        ExpectedItem("Sandy_G_2024", 1, display_name="Sandy", rarity="COMMON", image="gone.webp"),
    )

    assert resolve("Sandy", rarity="COMMON", chroma=False, expected=expected, crop=gun) is None


def test_open_set_identification_is_not_offered() -> None:
    """Measured: scored against every reference the Sandy gun lost to an
    unrelated Summer_Stickers_G_2023, 0.719 to 0.672. Ranking is only ever
    inside the candidate set the API supplied."""
    knife = _card(0)
    assert artwork.forced_choice(knife, []) == (None, 0.0, "reference_missing")


def test_the_three_stickers_the_account_holds_are_each_identified(monkeypatch) -> None:
    """The live failure: three cards all reading "Stickers", all COMMON, all
    without a chroma chip. Two are Guns and one is a Knife, and type is not
    drawn on the card - so only the picture separates them.

    Ground truth taken by eye from the artwork, not from this matcher.
    """
    import cv2

    from screen_trader import artwork

    root = "tests/fixtures/artwork/"
    truth = {
        0: "Stickers_G_2025",
        1: "Summer_Stickers_K_2023",
        2: "Summer_Stickers_G_2023",
    }
    refs = {}
    for name in truth.values():
        img = cv2.imread(root + "ref_" + name + ".webp", cv2.IMREAD_UNCHANGED)
        if img is None:
            pytest.skip("reference artwork fixtures not present")
        refs[name] = img

    for index, expected_name in truth.items():
        card = cv2.imread(root + "sticker_%d.png" % index)
        assert card is not None, f"missing card fixture {index}"
        ranked = sorted(
            ((artwork.similarity(card, refs[n]), n) for n in truth.values()),
            reverse=True,
        )
        assert ranked[0][1] == expected_name, (
            f"card {index} ranked as {ranked[0][1]}, expected {expected_name}"
        )
        assert ranked[0][0] - ranked[1][0] >= artwork.MIN_MARGIN


def _sticker(index: int):
    img = cv2.imread("tests/fixtures/artwork/sticker_%d.png" % index)
    if img is None:
        pytest.skip("artwork fixtures not present")
    return img


def test_a_lookalike_substitution_is_refused(monkeypatch) -> None:
    """The live exploit: the leg named ONE item, so the text gates had a single
    candidate and passed. A leg for Stickers_G_2025 (Gun) settled with
    Summer_Stickers_K_2023 (Knife), which reads identically on the card.
    """
    from screen_trader import artwork

    gun, knife = _sticker(0), _sticker(1)
    monkeypatch.setattr(
        artwork,
        "reference",
        lambda url: {"gun": gun, "knife": knife}.get(url),
    )
    wanted = ExpectedItem(
        "Stickers_G_2025",
        1,
        display_name="Stickers",
        rarity="COMMON",
        image="gun",
        lookalikes=({"itemDetailsId": "k", "image": "knife"},),
    )

    # The knife in the slot must NOT resolve to the gun the leg asked for.
    assert resolve("Stickers", rarity="COMMON", chroma=False,
                   expected=(wanted,), crop=knife) is None
    # The genuine article still resolves.
    got = resolve("Stickers", rarity="COMMON", chroma=False,
                  expected=(wanted,), crop=gun)
    assert got is not None and got.in_game_name == "Stickers_G_2025"


def test_an_item_with_lookalikes_is_refused_when_it_cannot_be_checked() -> None:
    """No crop means no proof, and the text alone is what the exploit abused."""
    wanted = ExpectedItem(
        "Stickers_G_2025", 1, display_name="Stickers", rarity="COMMON",
        image="gun", lookalikes=({"itemDetailsId": "k", "image": "knife"},),
    )
    assert resolve("Stickers", rarity="COMMON", chroma=False, expected=(wanted,)) is None


def test_an_unambiguous_item_needs_no_artwork() -> None:
    """Most of the catalogue has no lookalike; those must not pay for this."""
    plain = ExpectedItem("Luger", 1, display_name="Luger", rarity="GODLY")
    got = resolve("Luger", rarity="GODLY", chroma=False, expected=(plain,))
    assert got is not None and got.in_game_name == "Luger"
