"""Where a card is drawn, and what must be refused rather than guessed.

Every crop here is a real one captured off the emulator, with ground truth taken
from the quantity badge on the card and confirmed against the artwork.
"""

from __future__ import annotations

import cv2
import numpy as np

from screen_trader import artwork
from screen_trader.inventory_grid import BADGE_H as GRID_BADGE_H
from screen_trader.inventory_grid import BADGE_W as GRID_BADGE_W
from screen_trader.trade_driver import OFFER_BADGE

FIXTURES = "tests/fixtures/artwork"
GRID_BADGE = (GRID_BADGE_W, GRID_BADGE_H)

# The whole "Stickers" collision group the bot actually meets, by in-game name.
STICKERS = (
    "Stickers_G_2024",
    "Stickers_G_2025",
    "Summer_Stickers_G_2023",
    "Summer_Stickers_K_2023",
)


class _Candidate:
    def __init__(self, name: str) -> None:
        self.in_game_name = name
        self.image = f"{name}.webp"


def _field(monkeypatch, names=STICKERS) -> list[_Candidate]:
    refs = {}
    for name in names:
        ref = cv2.imread(f"{FIXTURES}/ref_{name}.webp", cv2.IMREAD_UNCHANGED)
        assert ref is not None, f"missing reference fixture for {name}"
        refs[f"{name}.webp"] = ref
    monkeypatch.setattr(artwork, "reference", lambda url: refs.get(url))
    return [_Candidate(name) for name in names]


def _crop(name: str) -> np.ndarray:
    crop = cv2.imread(f"{FIXTURES}/{name}", cv2.IMREAD_COLOR)
    assert crop is not None, f"missing crop fixture {name}"
    return crop


def test_an_offer_slot_is_read_at_its_own_geometry(monkeypatch) -> None:
    """A trade offer slot is 78x78 and draws the render near 1:1; an inventory
    card is 78x74 and draws it ~10% large and 6px high.

    Scored at the card's geometry this slot read 0.34 and was refused. Its own
    fit reads 0.93, which is a wider gap than the one between two items - so the
    fit has to be found per crop, not fixed.
    """
    crop = _crop("offer_slot_stickers_g_2025.png")
    assert crop.shape[:2] == (78, 78)

    winner, margin, reason = artwork.forced_choice(
        crop, _field(monkeypatch), OFFER_BADGE
    )

    assert reason is None
    assert winner is not None and winner.in_game_name == "Stickers_G_2025"
    assert margin > artwork.MIN_MARGIN


def test_a_grid_card_is_read_at_its_own_geometry(monkeypatch) -> None:
    """The card that started this: `Stickers_G_2024`, four owned, which the
    plain-resize matcher lost to `Stickers_G_2025` by 0.007."""
    crop = _crop("grid_card_stickers_g_2024.png")
    assert crop.shape[:2] == (74, 78)

    winner, margin, reason = artwork.forced_choice(
        crop, _field(monkeypatch), GRID_BADGE
    )

    assert reason is None
    assert winner is not None and winner.in_game_name == "Stickers_G_2024"
    assert margin > artwork.MIN_MARGIN


def test_the_grid_badge_box_is_not_used_on_an_offer_slot(monkeypatch) -> None:
    """The two screens draw the quantity badge at different sizes, so a caller
    passes its own. Masking the grid's smaller box on an offer slot leaves 388
    pixels of somebody's digits inside the correlation - 6% of the slot, and
    they say how many, not which."""
    grid = artwork._keep_mask(78, 78, GRID_BADGE)
    offer = artwork._keep_mask(78, 78, OFFER_BADGE)

    assert int((grid - offer).sum()) == 388


def test_a_card_whose_item_is_absent_from_the_field_is_refused(monkeypatch) -> None:
    """The dangerous case, and the one a margin cannot catch.

    Deleting the truth from the field does not produce a tie, it produces a
    confident wrong winner - measured at 0.128, well past MIN_MARGIN, when the
    field was narrowed to a stale inventory snapshot. Absolute fit is what
    refuses it: a card forced onto an item it is not does not correlate.
    """
    crop = _crop("sticker_2.png")  # Summer_Stickers_G_2023
    without_it = [name for name in STICKERS if name != "Summer_Stickers_G_2023"]

    winner, _, reason = artwork.forced_choice(
        crop, _field(monkeypatch, without_it), GRID_BADGE
    )

    assert winner is None
    assert reason in {"poor_fit", "too_close"}


def test_the_same_render_under_two_names_is_refused(monkeypatch) -> None:
    """`StickersX25` and `StickersT2025` are different items served the SAME
    catalogue render, as are `<3`/`HeartBalloon` and `PumpkinPet`/`PumpkinPet18`.

    Nothing can separate them, so the refusal is structural rather than left to
    a margin that would be deciding on noise.
    """
    ref = cv2.imread(f"{FIXTURES}/ref_Stickers_G_2025.webp", cv2.IMREAD_UNCHANGED)
    monkeypatch.setattr(artwork, "reference", lambda url: ref)
    crop = _crop("offer_slot_stickers_g_2025.png")

    winner, _, reason = artwork.forced_choice(
        crop, [_Candidate("StickersX25"), _Candidate("StickersT2025")], OFFER_BADGE
    )

    assert winner is None
    assert reason == "same_picture"


def test_a_dead_reference_url_is_not_refetched_on_every_card(monkeypatch) -> None:
    """`Bunny`'s render 404s today. Retrying it per decision costs a blocking
    FETCH_TIMEOUT_S on the tick thread each time."""
    artwork._cache.pop("dead.webp", None)
    artwork._failed_at.pop("dead.webp", None)
    calls = []

    def explode(url, timeout):
        calls.append(url)
        raise OSError("404")

    monkeypatch.setattr(artwork.urllib.request, "urlopen", explode)

    assert artwork.reference("dead.webp") is None
    assert artwork.reference("dead.webp") is None

    assert len(calls) == 1


def test_winning_inside_the_leg_is_not_proof_of_being_that_item(monkeypatch) -> None:
    """A leg is a handful of rows; the catalogue group behind them can be twenty,
    and two of those twenty can be the SAME PICTURE.

    Measured: a slot holding `StickersT2025` was named `StickersX25` at margin
    0.715 - a confident wrong answer - because the two are byte-identical
    renders and only one of them was in the field, so the twin gate had nothing
    to fire on. Ranking has to expand past the leg before it can name anything.
    """
    from screen_trader.trade_driver import resolve
    from screen_trader.trade_session import ExpectedItem

    ref = cv2.imread(f"{FIXTURES}/ref_Stickers_G_2025.webp", cv2.IMREAD_UNCHANGED)
    other = cv2.imread(f"{FIXTURES}/ref_Summer_Stickers_K_2023.webp", cv2.IMREAD_UNCHANGED)
    monkeypatch.setattr(
        artwork, "reference", lambda url: other if url == "other.webp" else ref
    )
    crop = _crop("offer_slot_stickers_g_2025.png")

    # The leg names two items the card could be. The one that wins carries a
    # TWIN in the catalogue - the same render under another name.
    twinned = ExpectedItem(
        "StickersX25",
        1,
        display_name="Stickers",
        rarity="COMMON",
        image="twin.webp",
        lookalikes=({"itemDetailsId": "StickersT2025", "image": "twin.webp"},),
    )
    decoy = ExpectedItem(
        "Summer_Stickers_K_2023",
        1,
        display_name="Stickers",
        rarity="COMMON",
        image="other.webp",
    )

    got = resolve(
        "Stickers",
        rarity="COMMON",
        chroma=False,
        expected=(twinned, decoy),
        crop=crop,
    )

    assert got is None, "a twin outside the leg must still stop the answer"


def test_the_has_accepted_banner_is_not_read_as_artwork(monkeypatch) -> None:
    """MM2 paints "OTHER PLAYER HAS ACCEPTED." in green on a dark band straight
    across that side's offer row - over the items themselves.

    It lands at the worst possible moment: an offer is only judged once the
    other side has accepted, because that is what freezes it. So every deposit
    was reading its artwork through this banner. Measured on the live crop that
    failed, a `Summer_Stickers_G_2023` refused for poor fit and then named
    correctly at +0.45 once the band was masked.
    """
    from screen_trader.trade_window import ACCEPTED_BANNER

    crop = _crop("offer_slot_stickers_g_2025.png")
    height = crop.shape[0]
    banded = crop.copy()
    top = round(height * ACCEPTED_BANNER[0])
    bottom = round(height * ACCEPTED_BANNER[1])
    banded[top:bottom, :] = (30, 30, 30)
    banded[top + 6 : bottom - 6, 20:] = (60, 240, 60)

    field = _field(monkeypatch)

    artwork._decisions.clear()
    blind, _, blind_reason = artwork.forced_choice(banded, field, OFFER_BADGE)
    artwork._decisions.clear()
    masked, margin, reason = artwork.forced_choice(
        banded, field, OFFER_BADGE, ACCEPTED_BANNER
    )

    assert blind is None and blind_reason == "poor_fit", "the banner buries the item"
    assert reason is None
    assert masked is not None and masked.in_game_name == "Stickers_G_2025"
    assert margin > artwork.MIN_MARGIN


def test_the_banner_constant_matches_where_the_game_actually_draws_it() -> None:
    """Pinned to real pixels on both rows, because a mask that misses the band
    leaves the item buried and a mask that overshoots throws away artwork.

    `probe_accepted1.png` is a live frame where the BOT has accepted; the band
    lands in the same place on its row as it does on the partner's, which is why
    one fraction serves both.
    """
    from screen_trader.trade_window import ACCEPTED_BANNER, side_has_accepted, slot_box

    frame = cv2.imread("tests/fixtures/live800/probe_accepted1.png")
    assert frame is not None, "live frame fixture missing"
    assert side_has_accepted(frame, "bot")

    height, width = frame.shape[:2]
    box = slot_box("bot", 0).scaled((width, height))
    rows = frame[box.y : box.y + box.h, box.x : box.x + box.w].mean(axis=(1, 2))
    dark = [i for i, value in enumerate(rows) if value < rows.mean() - 8]

    assert dark, "the accepted banner should darken a band of the slot"
    top, bottom = dark[0] / box.h, dark[-1] / box.h
    assert ACCEPTED_BANNER[0] <= top, f"mask starts too late: band from {top:.2f}"
    assert bottom <= ACCEPTED_BANNER[1], f"mask ends too early: band to {bottom:.2f}"
