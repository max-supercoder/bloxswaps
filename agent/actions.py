"""Routing for ``bot_action`` frames from the API.

The API sends ``{messageId, type: "bot_action", botId, action, data}`` and waits
for a ``bot_action_response`` echoing that messageId. It treats a successful
response as proof the bot did the thing.

So the one rule here: an action this agent cannot carry out answers
``success: false``. Never report success for work that did not happen — the
backend would then believe items moved and settle a leg against nothing.

This module only routes and validates. The screen work is injected, so an
unimplemented action fails loudly instead of quietly doing nothing.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any, Callable

logger = logging.getLogger(__name__)

# Actions the executor protocol defines for a trading bot. Anything outside this
# set is either a lobby action (the lobby bot's job) or unknown, and both are
# refused rather than guessed at.
TRADE_ACTIONS = frozenset(
    {
        "send_trade_request",
        "add_items_to_trade",
        "accept_trade",
        "cancel_trade",
        "decline_trade",
        "delete_settlement",
    }
)
# get_user_inventory is deliberately absent. A screen-reading bot cannot answer
# it: the panel shows an item's display name but never its type, and the API
# resolves inventory by (inGameName, type). Its lobby owner reads it instead,
# through updateBotInventory(bot, readerBotId).

# Handler returns the payload for a successful response, or raises.
ActionHandler = Callable[["ActionRequest"], dict[str, Any] | None]


class ActionError(Exception):
    """The action could not be carried out. Reported to the API verbatim."""


@dataclass(frozen=True)
class ActionRequest:
    message_id: str
    action: str
    data: dict[str, Any]

    def require(self, key: str) -> Any:
        """Fetch a required field, refusing rather than acting on a guess."""
        value = self.data.get(key)
        if value is None or value == "":
            raise ActionError(f"{self.action} requires {key!r}")
        return value


def parse_action(frame: dict[str, Any]) -> ActionRequest | None:
    """Read a bot_action frame. Returns None for anything that is not one."""
    if frame.get("type") != "bot_action":
        return None
    action = frame.get("action")
    if not action:
        logger.warning("bot_action_malformed action=%r", action)
        return None
    # send_trade_request and accept_trade are sent with no messageId, so the API
    # is not waiting on an answer. Refusing them for lacking one would drop the
    # two actions that start and approve every trade.
    message_id = frame.get("messageId") or ""
    data = frame.get("data")
    return ActionRequest(
        message_id=str(message_id),
        action=str(action),
        data=data if isinstance(data, dict) else {},
    )


@dataclass(frozen=True)
class ActionOutcome:
    message_id: str
    success: bool
    data: dict[str, Any]
    error: str | None = None


def dispatch(
    request: ActionRequest, handlers: dict[str, ActionHandler]
) -> ActionOutcome:
    """Run the handler for ``request``, converting any failure into a refusal."""
    if request.action not in TRADE_ACTIONS:
        return ActionOutcome(
            request.message_id,
            success=False,
            data={},
            error=f"{request.action!r} is not a trade action this bot performs",
        )

    handler = handlers.get(request.action)
    if handler is None:
        return ActionOutcome(
            request.message_id,
            success=False,
            data={},
            error=f"{request.action!r} is not implemented yet",
        )

    try:
        result = handler(request)
    except ActionError as exc:
        logger.info("action_refused action=%s reason=%s", request.action, exc)
        return ActionOutcome(request.message_id, success=False, data={}, error=str(exc))
    except Exception as exc:  # noqa: BLE001 — a handler crash is still a refusal
        logger.exception("action_failed action=%s", request.action)
        return ActionOutcome(
            request.message_id,
            success=False,
            data={},
            error=f"{request.action} failed: {exc}",
        )

    return ActionOutcome(request.message_id, success=True, data=result or {})
