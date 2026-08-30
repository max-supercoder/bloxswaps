"""An item with no lookalikes still has to be the item on the card.

The rival list the API sends used to be built on an EXACT display-name match,
while the text gate that picks a candidate accepts a 0.72 fuzzy ratio.
Everything in that gap reached the naming step with no rival to be ranked
against, and was accepted outright - the picture was never consulted, because
there was nothing to compare it to.

MEASURED over the catalogue: 528 such substitutions across 225 items, among them
`Eternal II` answering a leg for `Eternal III` (0.947) and `Luger` answering
`RedLuger` (0.769), several of them GODLY.

The rival table is generated from the matcher now, so most of those pairs are
ranked rather than reaching here at all. This is what happens to the ones that
still do: the picture decides, and the name alone is proof only for the 11
catalogue items that have no picture in existence.
"""

import numpy as np
import pytest

from screen_trader.item_match import score
from screen_trader.trade_driver import UNGUARDED_NAME_MATCH, resolve
from screen_trader.trade_session import ExpectedItem

# A card crop is only consulted when the name is not conclusive; its contents do
# not matter to these cases, only whether it is available.
CROP = np.zeros((78, 78, 3), dtype=np.uint8)


def leg(in_game_name: str, display: str | None = None, image: str | None = None):
    return (
        ExpectedItem(in_game_name, 1, display_name=display, image=image),
    )


def test_an_exact_name_stands_on_its_own() -> None:
    """The overwhelmingly common case must not start paying for a picture."""
    expected = leg("Gifts")

    picked = resolve("Gifts", rarity=None, chroma=False, expected=expected, crop=None)

    assert picked is not None
    assert picked.in_game_name == "Gifts"


def test_ocr_noise_still_names_the_item_without_a_picture() -> None:
    """normalize() already folds case, spacing and l/I, so these score 1.00."""
    for card in ("gifts", "GIFTS", "Default Knife"):
        wanted = "Default Knife" if "Knife" in card else "Gifts"
        picked = resolve(
            card, rarity=None, chroma=False, expected=leg(wanted), crop=None
        )
        assert picked is not None, card


def test_a_near_miss_of_another_item_is_refused_when_nothing_can_check_it() -> None:
    """`Eternal II` is not `Eternal III`, and 0.947 used to be close enough.

    With no rival to rank against and no render to fall back on, there is
    nothing that could establish this card is the leg's item, so it must refuse
    rather than name it.
    """
    expected = leg("Eternal3", display="Eternal III")
    assert score("Eternal II", expected[0].label) < UNGUARDED_NAME_MATCH

    picked = resolve(
        "Eternal II", rarity=None, chroma=False, expected=expected, crop=CROP
    )

    assert picked is None


def test_a_shorter_name_is_refused_for_the_longer_item() -> None:
    """`Luger` answering a leg for `RedLuger` scored 0.769 and was accepted."""
    picked = resolve(
        "Luger",
        rarity=None,
        chroma=False,
        expected=leg("RedLuger", display="RedLuger"),
        crop=CROP,
    )

    assert picked is None


@pytest.mark.parametrize(
    ("wanted", "card"),
    [
        ("Snowflakes_K_2020", "Snowflake"),
        ("BattleAxe2", "BattleAxe"),
        ("Elitey", "Elite"),
    ],
)
def test_measured_substitutions_no_longer_name_an_item(wanted: str, card: str) -> None:
    picked = resolve(
        card,
        rarity=None,
        chroma=False,
        expected=leg(wanted, display=wanted),
        crop=CROP,
    )

    assert picked is None, f"{card!r} must not be named as {wanted}"


def _says(verdict):
    """A stand-in ranker with a fixed opinion, so the NAME gate is what is under
    test rather than whether a synthetic crop happens to correlate."""

    def choose(crop, candidates, *a, **k):
        return (candidates[0], 1.0, None) if verdict else (None, 0.0, "poor_fit")

    return choose


def test_a_loose_name_is_accepted_when_the_picture_agrees(monkeypatch) -> None:
    """The other half of the gate, and the one that decides whether this refuses
    good trades: a name well under any exactness threshold, with a render that
    says the card is the leg's item, is that item.

    The read is a clipped one. A read LONGER than the item's name is covered by
    the test below instead: no reading of `Eternal` produces `Eternal I`, so a
    picture agreeing about it is agreeing about the wrong question.
    """
    import screen_trader.artwork

    monkeypatch.setattr(screen_trader.artwork, "forced_choice", _says(True))

    picked = resolve(
        "Eterna",
        rarity="GODLY",
        chroma=False,
        expected=leg("Eternal", display="Eternal", image="http://x.invalid/e.png"),
        crop=CROP,
    )

    assert picked is not None and picked.in_game_name == "Eternal"


def test_a_name_longer_than_the_leg_item_is_refused_however_agreeable_the_picture(
    monkeypatch,
) -> None:
    """Measured live: a card reading `Eternalll` was offered for a leg holding
    plain `Eternal` among others, and the artwork put Eternal II at 0.962 and
    Eternal at 0.905 - a margin of 0.057 against a 0.120 requirement. The
    picture cannot settle this family, so the name has to, and a name with
    strokes the reader cannot have invented settles it."""
    import screen_trader.artwork

    monkeypatch.setattr(screen_trader.artwork, "forced_choice", _says(True))

    assert (
        resolve(
            "Eternalll",
            rarity="GODLY",
            chroma=False,
            expected=leg("Eternal", display="Eternal", image="http://x.invalid/e.png"),
            crop=CROP,
        )
        is None
    )


def test_an_exact_name_is_refused_when_the_picture_disagrees(monkeypatch) -> None:
    """The hole this closes. `Sparkle10` read with its last glyph clipped IS the
    string `Sparkle1`, so the name scores 1.000 - and used to be taken as proof
    with the render never fetched."""
    import screen_trader.artwork

    monkeypatch.setattr(screen_trader.artwork, "forced_choice", _says(False))

    picked = resolve(
        "Sparkle1",
        rarity="COMMON",
        chroma=False,
        expected=leg("Sparkle1", display="Sparkle1", image="http://x.invalid/s.png"),
        crop=CROP,
    )

    assert picked is None


def test_an_item_with_no_render_anywhere_is_still_tradeable() -> None:
    """11 catalogue items have no picture. Refusing them on principle would make
    them untradeable, and nothing in the catalogue reads like them."""
    picked = resolve(
        "Gifts", rarity=None, chroma=False, expected=leg("Gifts"), crop=CROP
    )

    assert picked is not None and picked.in_game_name == "Gifts"
