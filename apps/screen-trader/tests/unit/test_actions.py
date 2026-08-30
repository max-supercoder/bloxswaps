"""Routing bot_action frames, and refusing what the agent cannot do."""

from __future__ import annotations

import pytest

from screen_trader.actions import (
    ActionError,
    ActionRequest,
    dispatch,
    parse_action,
)


def _frame(action: str = "accept_trade", data=None, message_id: str = "msg-1") -> dict:
    return {
        "type": "bot_action",
        "botId": "11547314364",
        "messageId": message_id,
        "action": action,
        "data": data,
    }


def test_parses_a_bot_action_frame() -> None:
    req = parse_action(_frame("send_trade_request", {"playerName": "opbloxbm"}))
    assert req is not None
    assert (req.message_id, req.action) == ("msg-1", "send_trade_request")
    assert req.data == {"playerName": "opbloxbm"}


def test_ignores_frames_that_are_not_bot_actions() -> None:
    assert parse_action({"type": "bot_state_update", "currentBotTradeId": 5}) is None


def test_malformed_bot_action_is_ignored() -> None:
    assert parse_action({"type": "bot_action", "messageId": "m"}) is None


def test_an_action_with_no_message_id_is_still_an_action() -> None:
    """send_trade_request and accept_trade are sent without one, and they are
    the two actions that start and approve every trade."""
    req = parse_action({"type": "bot_action", "action": "accept_trade"})

    assert req is not None
    assert req.action == "accept_trade"
    assert req.message_id == ""


def test_missing_data_becomes_an_empty_dict() -> None:
    req = parse_action(_frame("accept_trade", None))
    assert req is not None and req.data == {}


def test_require_returns_a_present_field() -> None:
    req = ActionRequest("m", "send_trade_request", {"playerName": "opbloxbm"})
    assert req.require("playerName") == "opbloxbm"


@pytest.mark.parametrize("value", [None, ""])
def test_require_refuses_a_missing_field(value) -> None:
    req = ActionRequest("m", "send_trade_request", {"playerName": value})
    with pytest.raises(ActionError, match="requires 'playerName'"):
        req.require("playerName")


def test_dispatch_runs_the_handler_and_reports_success() -> None:
    req = ActionRequest("m", "accept_trade", {})
    out = dispatch(req, {"accept_trade": lambda r: {"tapped": True}})
    assert out.success
    assert out.data == {"tapped": True}
    assert out.error is None


def test_handler_returning_none_is_still_a_success() -> None:
    out = dispatch(ActionRequest("m", "cancel_trade", {}), {"cancel_trade": lambda r: None})
    assert out.success and out.data == {}


def test_unimplemented_action_is_refused_not_silently_succeeded() -> None:
    out = dispatch(ActionRequest("m", "add_items_to_trade", {}), {})
    assert not out.success
    assert "not implemented" in (out.error or "")


def test_non_trade_action_is_refused() -> None:
    """Lobby actions belong to the lobby bot; this one must not pretend."""
    out = dispatch(ActionRequest("m", "get_user_inventory", {}), {})
    assert not out.success
    assert "not a trade action" in (out.error or "")


def test_handler_refusal_becomes_a_failed_response() -> None:
    def refuse(_req):
        raise ActionError("not in a trade window")

    out = dispatch(ActionRequest("m", "accept_trade", {}), {"accept_trade": refuse})
    assert not out.success
    assert out.error == "not in a trade window"


def test_handler_crash_is_a_refusal_not_a_success() -> None:
    def boom(_req):
        raise RuntimeError("driver died")

    out = dispatch(ActionRequest("m", "accept_trade", {}), {"accept_trade": boom})
    assert not out.success
    assert "driver died" in (out.error or "")


def test_message_id_is_preserved_on_every_path() -> None:
    for handlers in ({}, {"accept_trade": lambda r: {}}):
        out = dispatch(ActionRequest("msg-42", "accept_trade", {}), handlers)
        assert out.message_id == "msg-42"


def test_every_trade_action_is_refused_cleanly_when_unimplemented() -> None:
    """No trade action may ever default to success."""
    from screen_trader.actions import TRADE_ACTIONS

    for action in TRADE_ACTIONS:
        out = dispatch(ActionRequest("m", action, {}), {})
        assert not out.success, action
