"""What a leg expects must come from the leg, not from the one before it."""

from __future__ import annotations

from screen_trader.actions import ActionRequest
from screen_trader.runner import AgentRunner
from screen_trader.trade_session import TradeSession, TradeState


class _Identity:
    id = "11547314364"
    name = "2namm3ako"
    socket_url = "ws://localhost:3002"
    auth_token = "token"


def _runner() -> AgentRunner:
    runner = AgentRunner.__new__(AgentRunner)
    runner.session = None
    return runner


def _request(player: str, item: str) -> ActionRequest:
    return ActionRequest(
        message_id="",
        action="send_trade_request",
        data={
            "playerName": player,
            "robloxUserId": "5305925299",
            "userItems": [
                {
                    "name": item,
                    "quantity": 1,
                    "displayName": item.split("_")[0],
                    "rarity": "COMMON",
                    "category": "Knife",
                }
            ],
            "botItemCount": 0,
        },
    )


def test_a_live_session_still_takes_the_new_legs_expectations() -> None:
    """Measured live: a leg for `Reindeer` was judged against the previous
    leg's `Stockings`.

    A request arriving while a session is live used to be dropped whole, to
    avoid throwing away a window that is already open. Keeping the window is
    right; keeping the old expectations is not - the bot then measures the
    user's offer against items no one asked them for, and the trade dies with
    the card sitting right there.
    """
    runner = _runner()
    runner.session = TradeSession(
        target_username="opbloxbm",
        app_items=(),
        user_items=(),
        bot_trade_id=430,
    )
    runner._expect_from(_request("opbloxbm", "Stockings_G_2024"))
    runner.session.enter(TradeState.WINDOW_OPEN, 0.0)
    assert [i.in_game_name for i in runner.session.user_items] == ["Stockings_G_2024"]

    runner._expect_from(_request("opbloxbm", "Reindeer"))

    assert [i.in_game_name for i in runner.session.user_items] == ["Reindeer"]


def test_the_item_count_the_bot_owes_is_refreshed_too() -> None:
    """It drives how long the agent waits for add_items_to_trade, so a stale one
    makes the bot give up on a leg that was still on its way."""
    runner = _runner()
    runner.session = TradeSession(
        target_username="opbloxbm", app_items=(), user_items=(), bot_trade_id=1
    )
    request = _request("opbloxbm", "Luger")
    request.data["botItemCount"] = 3

    runner._expect_from(request)

    assert runner.session.expected_app_count == 3


def test_rebinding_to_another_leg_drops_the_old_expectations() -> None:
    """A session re-bound to a DIFFERENT leg is holding the last leg's items.

    Measured live: a leg for the `Sandy` Gun was judged against the `Sandy`
    Knife the bot had traded a minute earlier, and the matcher correctly
    reported the card was not a Knife - so a right card was refused and the
    trade died. Only the API can say what the new leg wants; the old answer is
    not a usable stand-in for it.
    """
    runner = _runner()
    runner.session = TradeSession(
        target_username="opbloxbm", app_items=(), user_items=(), bot_trade_id=579
    )
    runner._expect_from(_request("opbloxbm", "Sandy"))
    assert runner.session.user_items

    runner.bot_trade_id = 580
    # What the bot_state_update branch does when the leg id moves.
    if (
        runner.bot_trade_id is not None
        and runner.session.bot_trade_id is not None
        and runner.bot_trade_id != runner.session.bot_trade_id
    ):
        runner.session.user_items = ()
    runner.session.bot_trade_id = runner.bot_trade_id

    assert runner.session.user_items == ()


def _state(leg):
    return {"type": "bot_state_update", "currentBotTradeId": leg}


def _apply(runner, frame):
    """What the bot_state_update branch of the poll loop does."""
    reported = frame.get("currentBotTradeId")
    if reported is not None or runner.session is None:
        runner.bot_trade_id = reported
    if runner.session is not None and reported is not None:
        if (
            runner.session.bot_trade_id is not None
            and reported != runner.session.bot_trade_id
        ):
            runner.session.user_items = ()
            runner.session.reported_offers = None
            runner.session.reported_partner_accepted = None
            runner.session.accept_approved = False
            runner.session.approved_for_leg = None
        runner.session.bot_trade_id = reported


def test_a_null_leg_id_does_not_wipe_the_live_one() -> None:
    """The backend sends `currentBotTradeId: null` routinely, and as the FIRST
    half of moving between legs - it clears, then sets.

    Letting the null overwrite a live session lost the id every trade event has
    to carry, and left it None so a genuine rebind could never be seen as a
    change at all. That is why the guard added for the Sandy failure never fired.
    """
    runner = _runner()
    runner.session = TradeSession(
        target_username="opbloxbm", app_items=(), user_items=(), bot_trade_id=579
    )
    runner._expect_from(_request("opbloxbm", "Sandy"))

    _apply(runner, _state(None))

    assert runner.session.bot_trade_id == 579
    assert [i.in_game_name for i in runner.session.user_items] == ["Sandy"]


def test_a_clear_then_set_across_legs_is_still_seen_as_a_rebind() -> None:
    """The real sequence, not the idealised one: null first, then the new leg."""
    runner = _runner()
    runner.session = TradeSession(
        target_username="opbloxbm", app_items=(), user_items=(), bot_trade_id=579
    )
    runner._expect_from(_request("opbloxbm", "Sandy"))
    runner.session.accept_approved = True
    runner.session.approved_for_leg = 579

    _apply(runner, _state(None))
    _apply(runner, _state(580))

    assert runner.session.bot_trade_id == 580
    assert runner.session.user_items == ()
    assert runner.session.accept_approved is False
    assert runner.session.approved_for_leg is None


def test_an_approval_is_permission_for_one_leg_only() -> None:
    """The API's yes is permission for ONE irreversible tap on ONE leg's offer.

    Held as a bare flag it survived the leg moving underneath it, and the agent
    tapped ACCEPT and then COMMIT for a leg the API had never judged - shipping
    the previous leg's window as this one's proof of settlement.
    """
    from screen_trader.trade_driver import TradeDriver

    runner = _runner()
    runner.session = TradeSession(
        target_username="opbloxbm", app_items=(), user_items=(), bot_trade_id=579
    )
    runner.session.accept_approved = True
    runner.session.approved_for_leg = 579
    driver = TradeDriver(runner.session)
    assert driver._approved_for_this_leg()

    runner.session.bot_trade_id = 580

    assert not driver._approved_for_this_leg()
