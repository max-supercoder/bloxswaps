"""Rejoining the game. Both failures here are silent, which is why they are tested.

An unescaped ``&`` joins a PUBLIC server instead of the private one and nothing
on screen says so. A deeplink without a force-stop looks like it worked, returns
success, and leaves the client exactly where it was.
"""

from __future__ import annotations

import screen_trader.join as join
from screen_trader.join import MM2_PLACE_ID, ROBLOX_PACKAGE, launch_mm2


def _record(monkeypatch) -> list[list[str]]:
    calls: list[list[str]] = []

    def fake_run(args, **_kwargs):
        calls.append(args)
        return None

    monkeypatch.setattr(join.subprocess, "run", fake_run)
    return calls


def test_the_ampersand_is_escaped(monkeypatch) -> None:
    """adb runs the argument through a second device shell.

    A bare ``&`` there truncates the URL at placeId, so the bot joins a public
    server. Nothing reports it: the join succeeds, on the wrong server.
    """
    calls = _record(monkeypatch)

    launch_mm2("127.0.0.1:16417", link_code="abc123", force_stop=False)

    url = calls[0][-1]
    assert "\\&linkCode=abc123" in url
    assert f"placeId={MM2_PLACE_ID}" in url


def test_a_rejoin_kills_the_client_first(monkeypatch) -> None:
    """Measured live: two emulators wedged on "Loading Character..." took the
    deeplink, kept the same resumed activity, and sat there for five more
    minutes. Android routes the intent to the running task."""
    calls = _record(monkeypatch)

    launch_mm2("127.0.0.1:16417", link_code="abc123")

    assert calls[0][-3:] == ["am", "force-stop", ROBLOX_PACKAGE]
    assert "start" in calls[1]
    assert len(calls) == 2


def test_the_serial_reaches_adb(monkeypatch) -> None:
    """One agent drives one emulator; a join sent to the wrong one moves the
    wrong bot."""
    calls = _record(monkeypatch)

    launch_mm2("127.0.0.1:16448", link_code="abc123", adb_path="adb.exe")

    for call in calls:
        assert call[:3] == ["adb.exe", "-s", "127.0.0.1:16448"]
