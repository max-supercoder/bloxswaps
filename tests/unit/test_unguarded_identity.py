"""An item with no lookalikes still has to be the item on the card.

The rival list the API sends is built on an EXACT display-name match, while the
text gate that picks a candidate accepts a 0.72 fuzzy ratio. Everything in that
gap reached the naming step with no rival to be ranked against, and was accepted
outright - the picture was never consulted, because there was nothing to compare
it to.

MEASURED over the catalogue: 528 such substitutions across 225 items, among them
`Eternal II` answering a leg for `Eternal III` (0.947) and `Luger` answering
`RedLuger` (0.769), several of them GODLY.
"""

import numpy as np
import pytest

from agent.item_match import score
from agent.trade_driver import UNGUARDED_NAME_MATCH, resolve
from agent.trade_session import ExpectedItem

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
