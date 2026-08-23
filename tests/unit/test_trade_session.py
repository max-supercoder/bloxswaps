"""Per-trade state that survives across ticks."""

from __future__ import annotations

import pytest

from agent.trade_session import (
    MAX_SLOTS_PER_SIDE,
    CancelReason,
    ExpectedItem,
    TradeSession,
    TradeState,
    deadline_for,
    timeout_reason,
)


def _session(**kw) -> TradeSession:
    defaults = dict(
        target_username="opbloxbm",
        app_items=(ExpectedItem("Harvester", 1), ExpectedItem("Icepiercer", 1)),
        user_items=(ExpectedItem("Bat", 1),),
    )
    return TradeSession(**{**defaults, **kw})


def test_starts_idle_with_no_leg() -> None:
    s = _session()
    assert s.state is TradeState.IDLE
    assert s.bot_trade_id is None
    assert s.cancel_reason is None


def test_rejects_more_items_than_the_window_holds() -> None:
    too_many = tuple(ExpectedItem(f"Item{i}", 1) for i in range(MAX_SLOTS_PER_SIDE + 1))
    with pytest.raises(ValueError, match="window holds"):
        _session(app_items=too_many)


def test_enter_records_when_the_state_began() -> None:
    s = _session()
    s.enter(TradeState.OFFERING, now=10.0)
    assert s.state is TradeState.OFFERING
    assert s.elapsed(now=13.5) == 3.5


def test_remaining_app_items_shrinks_as_slots_fill() -> None:
    s = _session()
    assert len(s.remaining_app_items) == 2
    s.offered.append("Harvester")
    assert [i.in_game_name for i in s.remaining_app_items] == ["Icepiercer"]


def test_abort_records_reason_and_state() -> None:
    s = _session()
    s.abort(CancelReason.USER_MISSING_ITEMS, now=5.0)
    assert s.state is TradeState.ABORTING
    assert s.cancel_reason is CancelReason.USER_MISSING_ITEMS


def test_leg_bind_deadline_matches_the_lua_wait() -> None:
    # Lua waitForBotTradeId polls 50 x 0.1s before giving up
    assert deadline_for(TradeState.WINDOW_OPEN) == 5.0


def test_states_without_a_deadline_return_none() -> None:
    assert deadline_for(TradeState.IDLE) is None
    assert deadline_for(TradeState.OFFERING) is None


@pytest.mark.parametrize(
    ("state", "reason"),
    [
        (TradeState.AWAITING_PARTNER, CancelReason.PLAYER_LEFT),
        (TradeState.WINDOW_OPEN, CancelReason.BOT_TIMEOUT),
        (TradeState.AWAITING_USER, CancelReason.USER_MISSING_ITEMS),
    ],
)
def test_every_deadline_maps_to_a_cancel_reason(state, reason) -> None:
    assert timeout_reason(state) is reason


def test_all_deadlined_states_have_a_reason() -> None:
    for state in TradeState:
        if deadline_for(state) is not None:
            assert timeout_reason(state) is not None
