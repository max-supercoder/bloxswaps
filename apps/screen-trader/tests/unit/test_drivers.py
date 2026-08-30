"""How a process gets something to drive the emulator with.

One ladder, shared by both entry points. Two of them used to answer this
separately and differently, so a fault reproduced by hand was not necessarily
driving the emulator the way production does.
"""

from __future__ import annotations

import pytest

from screen_trader import drivers
from screen_trader.driver_kotone import DriverConnectionError


class _Fake:
    def __init__(self, config) -> None:
        self.config = config


def _refusing(*backends: str, monkeypatch) -> list[str]:
    """Record every backend tried, refusing the ones named."""
    tried: list[str] = []

    def _build(config):
        tried.append(config.backend)
        if config.backend in backends:
            raise DriverConnectionError(f"{config.backend} refused")
        return _Fake(config)

    monkeypatch.setattr(drivers, "KotoneDriver", _build)
    return tried


def test_nemu_ipc_is_preferred(monkeypatch) -> None:
    """It is 16.7ms a frame against 551.6ms for adb, so adb is a fallback only."""
    tried = _refusing(monkeypatch=monkeypatch)

    drivers.build_driver("127.0.0.1:16416")

    assert tried == ["nemu_ipc"], "adb must not be tried when the fast path works"


def test_a_missing_shared_memory_handle_falls_back_to_adb(monkeypatch, caplog) -> None:
    tried = _refusing("nemu_ipc", monkeypatch=monkeypatch)

    with caplog.at_level("WARNING"):
        driver = drivers.build_driver("127.0.0.1:16416")

    assert tried == ["nemu_ipc", "adb"]
    assert driver.config.backend == "adb"
    assert "falling back to adb" in caplog.text


def test_refusing_both_raises_rather_than_returning_something_blind(monkeypatch) -> None:
    """A process that cannot see the screen cannot trade, and one that starts
    anyway is worse than one that does not start."""
    _refusing("nemu_ipc", "adb", monkeypatch=monkeypatch)

    with pytest.raises(DriverConnectionError):
        drivers.build_driver("127.0.0.1:16416")


def test_the_shell_stub_carries_its_serial(monkeypatch) -> None:
    """It is not a Driver - it has screenshot and tap and nothing else - but the
    runner relaunches the game on driver.serial, so that much it must have."""
    stub = drivers.AdbShellDriver("127.0.0.1:16416", adb="adb")

    assert stub.serial == "127.0.0.1:16416"
    assert hasattr(stub, "screenshot") and hasattr(stub, "tap")
