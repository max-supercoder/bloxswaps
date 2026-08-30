"""The agent's channel to the bot API."""

from __future__ import annotations

import json

import pytest

from screen_trader.resolver.bootstrap import resolver_status
from screen_trader.version import agent_version
from screen_trader.bus import RECONNECT_MAX_DELAY_S, BotBus, BusError
from screen_trader.clock import FakeClock


class FakeSocket:
    def __init__(self, incoming: list[str] | None = None) -> None:
        self.sent: list[dict] = []
        self.incoming = list(incoming or [])
        self.closed = False
        self.send_error: Exception | None = None
        self.receive_error: Exception | None = None

    def send(self, data: str) -> None:
        if self.send_error:
            raise self.send_error
        self.sent.append(json.loads(data))

    def receive(self, timeout: float | None = None):
        if self.receive_error:
            raise self.receive_error
        return self.incoming.pop(0) if self.incoming else None

    def close(self) -> None:
        self.closed = True


def _bus(socket: FakeSocket | None = None, clock: FakeClock | None = None) -> BotBus:
    sock = socket or FakeSocket()
    return BotBus(
        url="wss://example/bot",
        bot_id="11547314364",
        auth_token="token",
        connect_fn=lambda _url: sock,
        clock=clock or FakeClock(),
    )


def test_connect_authenticates_the_way_the_lua_does() -> None:
    sock = FakeSocket()
    bus = _bus(sock)
    bus.connect(job_id="job-1")

    assert bus.connected
    assert sock.sent == [
        {
            "id": "11547314364",
            "authToken": "token",
            "jobId": "job-1",
            "agentVersion": agent_version(),
            "resolver": resolver_status(),
            "type": "on_connect",
            "botId": "11547314364",
        }
    ]


def test_the_version_rides_every_reconnect_not_just_the_first_connect() -> None:
    """Reconnects call connect() bare, and they are the common path.

    A version captured when the bus was constructed would be on the first frame
    and missing from every one after a drop - which is exactly the frame the
    backend uses to decide whether this bot is running the build we shipped.
    """
    sock = FakeSocket()
    clock = FakeClock()
    bus = _bus(sock, clock)
    bus.connect(job_id="job-1")

    bus._drop()
    clock.sleep(RECONNECT_MAX_DELAY_S + 1)  # past the backoff a drop arms
    bus.connect()

    assert len(sock.sent) == 2, "the reconnect must actually send a frame"
    assert all(frame["agentVersion"] == agent_version() for frame in sock.sent)
    assert sock.sent[1]["jobId"] == "", "a reconnect carries no job id, and still carries a version"


def test_every_frame_carries_type_and_bot_id() -> None:
    sock = FakeSocket()
    bus = _bus(sock)
    bus.connect()
    sock.sent.clear()

    bus.send("trade_started", {"userId": "42"})
    assert sock.sent == [
        {"userId": "42", "type": "trade_started", "botId": "11547314364"}
    ]


def test_connect_is_idempotent() -> None:
    sock = FakeSocket()
    bus = _bus(sock)
    bus.connect()
    bus.connect()
    assert len(sock.sent) == 1


def test_send_while_disconnected_raises() -> None:
    with pytest.raises(BusError, match="while disconnected"):
        _bus().send("trade_started")


def test_respond_echoes_the_message_id() -> None:
    sock = FakeSocket()
    bus = _bus(sock)
    bus.connect()
    sock.sent.clear()

    bus.respond("msg-7", success=True, data={"quantities": {}})
    assert sock.sent[0]["messageId"] == "msg-7"
    assert sock.sent[0]["success"] is True
    assert sock.sent[0]["type"] == "bot_action_response"


def test_respond_carries_the_error_only_when_there_is_one() -> None:
    sock = FakeSocket()
    bus = _bus(sock)
    bus.connect()
    sock.sent.clear()

    bus.respond("msg-8", success=False, error="not in a trade window")
    assert sock.sent[0]["error"] == "not in a trade window"

    sock.sent.clear()
    bus.respond("msg-9", success=True)
    assert "error" not in sock.sent[0]


def test_poll_drains_everything_waiting() -> None:
    sock = FakeSocket(
        [json.dumps({"type": "bot_action", "action": "accept_trade"}),
         json.dumps({"type": "bot_state_update", "currentBotTradeId": 5})]
    )
    bus = _bus(sock)
    bus.connect()

    frames = bus.poll()
    assert [f["type"] for f in frames] == ["bot_action", "bot_state_update"]
    assert bus.poll() == []


def test_poll_while_disconnected_is_empty_not_an_error() -> None:
    assert _bus().poll() == []


def test_unparseable_frame_does_not_drop_a_working_socket() -> None:
    sock = FakeSocket(["{not json", json.dumps({"type": "bot_action"})])
    bus = _bus(sock)
    bus.connect()

    frames = bus.poll()
    assert [f["type"] for f in frames] == ["bot_action"]
    assert bus.connected


def test_receive_failure_drops_the_socket() -> None:
    sock = FakeSocket()
    bus = _bus(sock)
    bus.connect()
    sock.receive_error = OSError("reset")

    assert bus.poll() == []
    assert not bus.connected


def test_send_failure_drops_the_socket_and_raises() -> None:
    sock = FakeSocket()
    bus = _bus(sock)
    bus.connect()
    sock.send_error = OSError("broken pipe")

    with pytest.raises(BusError, match="failed"):
        bus.send("trade_started")
    assert not bus.connected


def test_connect_failure_backs_off_before_retrying() -> None:
    clock = FakeClock()

    def refuse(_url):
        raise OSError("refused")

    bus = BotBus(
        url="wss://example/bot",
        bot_id="b",
        auth_token="t",
        connect_fn=refuse,
        clock=clock,
    )
    with pytest.raises(BusError):
        bus.connect()

    # Inside the backoff window a retry is a silent no-op, not another attempt.
    bus.connect()
    assert not bus.connected


def test_backoff_is_capped() -> None:
    clock = FakeClock()

    def refuse(_url):
        raise OSError("refused")

    bus = BotBus(
        url="wss://example/bot", bot_id="b", auth_token="t", connect_fn=refuse, clock=clock
    )
    for _ in range(12):
        clock.sleep(RECONNECT_MAX_DELAY_S + 1)
        with pytest.raises(BusError):
            bus.connect()

    clock.sleep(RECONNECT_MAX_DELAY_S + 1)
    with pytest.raises(BusError):
        bus.connect()


def test_close_is_safe_twice() -> None:
    sock = FakeSocket()
    bus = _bus(sock)
    bus.connect()
    bus.close()
    bus.close()
    assert sock.closed
    assert not bus.connected
