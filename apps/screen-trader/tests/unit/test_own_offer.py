"""The bot knows its own side of the window. It should not have to guess it.

Three catalogue items - `Stickers_G_2024`, `Stickers_G_2025` and
`Summer_Stickers_K_2023` - print exactly one card: the word "Stickers" on a grey
COMMON plate, no chroma chip. Nothing drawn on that card separates them, and the
type is not drawn at all (one is a Gun, one is a Knife).

The bot picked those cards itself, out of its own grid, and proved each one
against its full lookalike field before tapping it. Reading its own offer back
off the screen afterwards asks the one question the pixels cannot answer, and a
leg naming two of the three was refused on its own deposit.
"""

import pytest

from screen_trader.trade_driver import TradeDriver
from screen_trader.trade_session import ExpectedItem, TradeSession, TradeState


class _Clock:
    def now(self) -> float:
        return 1000.0

    def sleep(self, seconds: float) -> None:
        pass


def _session(deposited: list[dict]) -> TradeSession:
    session = TradeSession(
        target_username="opbloxbm",
        app_items=(
            ExpectedItem("Stickers_G_2024", 1, display_name="Stickers", rarity="COMMON"),
            ExpectedItem("Stickers_G_2025", 1, display_name="Stickers", rarity="COMMON"),
        ),
        user_items=(),
    )
    session.bot_trade_id = 42
    session.deposited = deposited
    session.enter(TradeState.READY, 1000.0)
    return session


def _driver(session: TradeSession) -> TradeDriver:
    return TradeDriver(session, clock=_Clock())


DEPOSIT = [
    {"name": "Stickers_G_2024", "quantity": 1, "category": "Gun"},
    {"name": "Summer_Stickers_K_2023", "quantity": 2, "category": "Knife"},
]


def test_three_cards_that_print_one_name_are_reported_by_identity(monkeypatch) -> None:
    monkeypatch.setattr(
        "screen_trader.trade_driver.read_offer",
        lambda *a: [("Stickers", 1), ("Stickers", 2)],
    )
    trade = _driver(_session(DEPOSIT))

    mine = trade._own_offer(None, None)

    assert mine == DEPOSIT, "the offer says which Stickers, not how many"


def test_a_banner_over_our_own_labels_does_not_hide_what_we_put_in(
    monkeypatch,
) -> None:
    """Once this bot accepts, the game paints HAS ACCEPTED across its own items.
    The labels go with it - and what was deposited does not."""
    monkeypatch.setattr(
        "screen_trader.trade_driver.read_offer", lambda *a: [("", 1), ("", 2)]
    )
    trade = _driver(_session(DEPOSIT))

    assert trade._own_offer(None, None) == DEPOSIT


@pytest.mark.parametrize(
    "slots",
    [
        [("Stickers", 1)],  # a slot short
        [("Stickers", 1), ("Stickers", 1)],  # a unit short
        [("Stickers", 1), ("Stickers", 2), ("Rainbow", 1)],  # one too many
    ],
)
def test_provenance_never_overrides_what_the_window_actually_holds(
    monkeypatch, slots
) -> None:
    """Names come from provenance; the SHAPE is the screen's to say. A
    disagreement is not licence to report what we meant to put in."""
    monkeypatch.setattr("screen_trader.trade_driver.read_offer", lambda *a: slots)
    trade = _driver(_session(DEPOSIT))

    assert trade._own_offer(None, None) is None


def test_a_leg_that_gives_nothing_reads_its_offer_off_the_screen(monkeypatch) -> None:
    """Nothing deposited is not the same as an empty offer: a window can hold
    something this session did not put there, and that has to be reported."""
    monkeypatch.setattr("screen_trader.trade_driver.read_offer", lambda *a: [])
    trade = _driver(_session([]))

    assert trade._own_offer(None, None) is None


def test_one_item_deposited_in_two_passes_is_one_slot(monkeypatch) -> None:
    """A leg can be filled in more than one pass, and the same item placed twice
    is TWO records but ONE slot holding two units. Comparing records to slots
    called that a disagreement and threw the provenance away."""
    monkeypatch.setattr(
        "screen_trader.trade_driver.read_offer", lambda *a: [("Stickers", 2)]
    )
    twice = [
        {"name": "Stickers_G_2024", "quantity": 1, "category": "Gun"},
        {"name": "Stickers_G_2024", "quantity": 1, "category": "Gun"},
    ]
    trade = _driver(_session(twice))

    assert trade._own_offer(None, None) == [
        {"name": "Stickers_G_2024", "quantity": 2, "category": "Gun"}
    ]


def test_two_items_sharing_an_in_game_name_are_not_merged(monkeypatch) -> None:
    """ItemDetails is unique on (inGameName, type), so one name CAN belong to two
    items. Merging on the name alone would report one of them twice."""
    monkeypatch.setattr(
        "screen_trader.trade_driver.read_offer", lambda *a: [("Sandy", 1), ("Sandy", 1)]
    )
    both = [
        {"name": "Sandy", "quantity": 1, "category": "Gun"},
        {"name": "Sandy", "quantity": 1, "category": "Knife"},
    ]
    trade = _driver(_session(both))

    assert trade._own_offer(None, None) == both
