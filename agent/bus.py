"""The agent's channel to the bot API, speaking the executor's own protocol.

The backend has one way to know a bot exists: an ``on_connect`` frame on the
/bot WebSocket. Sending it is not merely how the agent receives commands — it is
what creates the bot's in-memory session, admits it to ``bots:live`` so trade
legs can be allocated to it, and stops the reconnect loop treating a bot with no
executor as a failing bot to power-cycle and eventually disable.

So this speaks exactly what the Lua speaks (websocket.luau): newline-free JSON
frames, every one carrying ``type`` and ``botId``, requests answered with
``bot_action_response`` echoing the request's ``messageId``.

Receiving is non-blocking by design. A tick that blocks on the socket is a tick
that cannot observe the screen, and the screen is the source of truth.
"""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from typing import Any, Protocol

from agent.clock import Clock, SystemClock

logger = logging.getLogger(__name__)

# Frames are polled, never waited on. Zero would busy-spin the socket; this is
# short enough to be invisible next to a 15-20 ms capture.
RECEIVE_TIMEOUT_S = 0.01

# Reconnect backoff, mirroring websocket.luau's ladder.
RECONNECT_BASE_DELAY_S = 2.0
RECONNECT_MAX_DELAY_S = 30.0


class BusError(Exception):
    """The channel to the API is unusable."""


class WebSocketClient(Protocol):
    """The slice of simple_websocket.Client this module needs."""

    def send(self, data: str) -> None: ...

    def receive(self, timeout: float | None = None) -> str | bytes | None: ...

    def close(self) -> None: ...


@dataclass
class BotBus:
    """A connection to the bot API on behalf of one bot.

    ``connect_fn`` builds the underlying socket; injecting it keeps this class
    testable without a server and without importing the transport at module
    import time.
    """

    url: str
    bot_id: str
    auth_token: str
    connect_fn: Any
    clock: Clock = field(default_factory=SystemClock)

    _socket: WebSocketClient | None = field(default=None, init=False, repr=False)
    _failures: int = field(default=0, init=False)
    _next_attempt_at: float = field(default=0.0, init=False)

    @property
    def connected(self) -> bool:
        return self._socket is not None

    def connect(self, job_id: str = "") -> None:
        """Open the socket and authenticate. Raises if the API refuses."""
        if self._socket is not None:
            return
        if self.clock.now() < self._next_attempt_at:
            return

        try:
            self._socket = self.connect_fn(self.url)
        except Exception as exc:  # noqa: BLE001 — normalize at the boundary
            self._note_failure()
            raise BusError(f"connect to {self.url} failed: {exc}") from exc

        # jobId identifies the exact server instance. The Lua reads it from
        # game.JobId; the agent cannot see it, so it sends empty rather than a
        # stale value — the backend treats absent as "unknown", not "unchanged".
        self.send(
            "on_connect", {"id": self.bot_id, "authToken": self.auth_token, "jobId": job_id}
        )
        self._failures = 0

    def send(self, message_type: str, data: dict[str, Any] | None = None) -> None:
        """Send one frame. Every frame carries its type and the bot it speaks for."""
        if self._socket is None:
            raise BusError(f"cannot send {message_type!r} while disconnected")

        frame = {**(data or {}), "type": message_type, "botId": self.bot_id}
        try:
            self._socket.send(json.dumps(frame))
        except Exception as exc:  # noqa: BLE001
            self._drop()
            raise BusError(f"send {message_type!r} failed: {exc}") from exc

    def respond(
        self,
        message_id: str,
        *,
        success: bool,
        data: dict[str, Any] | None = None,
        error: str | None = None,
    ) -> None:
        """Answer a bot_action, echoing its messageId so the API can match it."""
        payload: dict[str, Any] = {
            "messageId": message_id,
            "success": success,
            "data": data or {},
        }
        if error is not None:
            payload["error"] = error
        self.send("bot_action_response", payload)

    def poll(self) -> list[dict[str, Any]]:
        """Drain whatever has arrived. Never blocks the tick."""
        if self._socket is None:
            return []

        received: list[dict[str, Any]] = []
        while True:
            try:
                raw = self._socket.receive(timeout=RECEIVE_TIMEOUT_S)
            except Exception as exc:  # noqa: BLE001
                self._drop()
                logger.warning("bus_receive_failed reason=%s", exc)
                break
            if raw is None:
                break
            try:
                received.append(json.loads(raw))
            except (TypeError, ValueError):
                # A frame we cannot parse is the API's problem, not a reason to
                # drop a working socket.
                logger.warning("bus_frame_unparseable len=%s", len(raw or ""))
        return received

    def close(self) -> None:
        if self._socket is None:
            return
        try:
            self._socket.close()
        finally:
            self._socket = None

    def _drop(self) -> None:
        self._socket = None
        self._note_failure()

    def _note_failure(self) -> None:
        self._failures += 1
        delay = min(
            RECONNECT_BASE_DELAY_S * (2 ** (self._failures - 1)), RECONNECT_MAX_DELAY_S
        )
        self._next_attempt_at = self.clock.now() + delay
