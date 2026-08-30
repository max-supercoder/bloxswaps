"""The host launcher: what it reads, what it drives, and how it exits.

Every failure here is one the wrapper has to tell apart - a missing variable
must never be relaunched, a cold emulator always should - so the exit codes are
the contract and are asserted rather than the log lines.
"""

from __future__ import annotations

import pytest

from screen_trader import agent
from screen_trader.driver import DriverConnectionError

ENV = {
    "BLOXSWAPS_BOT_ID": "cmb0ka9v1000008l4h1v2q3r4",
    "BLOXSWAPS_BOT_NAME": "boxswap953",
    "BLOXSWAPS_ADB_PORT": "16416",
    "BLOXSWAPS_SOCKET_URL": "ws://10.0.0.7:3002",
    "BLOXSWAPS_AUTH_TOKEN": "token",
    "BLOXSWAPS_LINK_CODE": "cd0a1b2c",
    "BLOXSWAPS_PLACE_ID": "142823291",
}

# The host this bot answers on from the outside; the serial must never be it.
BOT_IP = "192.0.2.10"  # TEST-NET-1, never a real host


def _set_env(monkeypatch, **overrides) -> None:
    for name, value in {**ENV, **overrides}.items():
        if value is None:
            monkeypatch.delenv(name, raising=False)
        else:
            monkeypatch.setenv(name, value)
    monkeypatch.delenv("SCREEN_TRADER_BUILD", raising=False)


class _FakeDriver:
    def __init__(self, config) -> None:
        self.config = config


class _FakeRunner:
    def __init__(self, identity, driver, reader, **kwargs) -> None:
        self.identity = identity
        self.driver = driver
        self.reader = reader
        self.kwargs = kwargs
        self.ran = False

    def await_lobby(self) -> None:
        return None

    def run(self, **_) -> int:
        self.ran = True
        return 0


def _stub(monkeypatch, *, runner=_FakeRunner, driver=_FakeDriver, booted=True):
    """Everything that would touch a real emulator, replaced."""
    probed: list[str] = []

    def _boot(serial, *_args, **_kwargs):
        probed.append(serial)
        return booted

    built: list = []

    def _driver(config):
        built.append(config)
        return driver(config)

    made: list = []

    def _runner(*args, **kwargs):
        instance = runner(*args, **kwargs)
        made.append(instance)
        return instance

    monkeypatch.setattr(agent, "adb_sys_boot_completed", _boot)
    monkeypatch.setattr(agent, "KotoneDriver", _driver)
    monkeypatch.setattr(agent, "RapidOcrReader", lambda: object())
    monkeypatch.setattr(agent, "build_reader", lambda root, fallback: fallback)
    monkeypatch.setattr(agent, "AgentRunner", _runner)
    monkeypatch.setattr(agent, "BOOT_WAIT_S", 0.0)
    monkeypatch.setattr(agent, "BOOT_POLL_S", 0.0)
    return probed, built, made


def test_missing_env_var_exits_20_and_names_it(monkeypatch, caplog):
    _set_env(monkeypatch, BLOXSWAPS_AUTH_TOKEN=None)
    _stub(monkeypatch)

    with caplog.at_level("ERROR"):
        assert agent.main() == 20
    assert "BLOXSWAPS_AUTH_TOKEN" in caplog.text


def test_blank_env_var_is_missing(monkeypatch):
    _set_env(monkeypatch, BLOXSWAPS_PLACE_ID="   ")
    _stub(monkeypatch)

    assert agent.main() == 20


def test_serial_is_loopback_not_the_bots_ip(monkeypatch):
    _set_env(monkeypatch)
    probed, built, made = _stub(monkeypatch)

    assert agent.main() == 0
    assert probed == ["127.0.0.1:16416"]
    assert built[0].serial == "127.0.0.1:16416"
    assert BOT_IP not in built[0].serial
    assert made[0].ran


def test_unreachable_emulator_exits_30(monkeypatch):
    _set_env(monkeypatch)
    _stub(monkeypatch, booted=False)

    assert agent.main() == 30


def test_nemu_ipc_failure_falls_back_to_adb(monkeypatch, caplog):
    _set_env(monkeypatch)

    class _RefusesNemu(_FakeDriver):
        def __init__(self, config) -> None:
            if config.backend == "nemu_ipc":
                raise DriverConnectionError("nemu handle not exported")
            super().__init__(config)

    _, built, _ = _stub(monkeypatch, driver=_RefusesNemu)

    with caplog.at_level("WARNING"):
        assert agent.main() == 0
    assert [c.backend for c in built] == ["nemu_ipc", "adb"]
    assert "falling back to adb" in caplog.text


def test_adb_fallback_failure_is_not_swallowed(monkeypatch):
    _set_env(monkeypatch)

    class _RefusesBoth(_FakeDriver):
        def __init__(self, config) -> None:
            raise DriverConnectionError(f"{config.backend} refused")

    _, built, _ = _stub(monkeypatch, driver=_RefusesBoth)

    assert agent.main() == 1
    assert [c.backend for c in built] == ["nemu_ipc", "adb"]


def test_never_reaching_the_lobby_exits_40(monkeypatch):
    _set_env(monkeypatch)

    class _NoLobby(_FakeRunner):
        def await_lobby(self) -> None:
            raise RuntimeError(
                "never reached the lobby; not announcing this bot as live"
            )

    _stub(monkeypatch, runner=_NoLobby)

    assert agent.main() == 40


def test_identity_and_journal_reach_the_runner(monkeypatch):
    _set_env(monkeypatch)
    _, _, made = _stub(monkeypatch)

    assert agent.main() == 0
    identity = made[0].identity
    assert identity.id == ENV["BLOXSWAPS_BOT_ID"]
    assert identity.socket_url == ENV["BLOXSWAPS_SOCKET_URL"]
    assert identity.link_code == ENV["BLOXSWAPS_LINK_CODE"]
    assert identity.place_id == ENV["BLOXSWAPS_PLACE_ID"]
    assert made[0].kwargs["journal"] is not None


def test_read_env_names_the_first_missing_variable(monkeypatch):
    _set_env(monkeypatch, BLOXSWAPS_BOT_NAME=None)

    with pytest.raises(agent.ConfigError, match="BLOXSWAPS_BOT_NAME"):
        agent.read_env()
