"""The launcher the host runs: environment in, one agent out, one exit code out.

The emulator host has no database and no node, so everything this process needs
about the bot arrives as environment variables. Each way it can fail gets its
own exit code, because the wrapper has to tell a bad config - which relaunching
can never fix - from a cold emulator, where relaunching is exactly the answer.
"""

from __future__ import annotations

import logging
import os
from pathlib import Path

from screen_trader.clock import Clock, SystemClock
from screen_trader.driver import DriverConnectionError
from screen_trader.driver_kotone import (
    KotoneDriver,
    KotoneDriverConfig,
    adb_sys_boot_completed,
)
from screen_trader.ocr import RapidOcrReader
from screen_trader.resolver.bootstrap import build_reader
from screen_trader.runner import AgentRunner, BotIdentity
from screen_trader.settlement import SettlementJournal

logger = logging.getLogger(__name__)

EXIT_BAD_CONFIG = 20
EXIT_NO_EMULATOR = 30
EXIT_NO_LOBBY = 40
EXIT_FAILED = 1

# A cold MuMu boot takes ~90s on the slowest host; past this the emulator is not
# coming and the wrapper should restart it rather than the agent.
BOOT_WAIT_S = 180.0
BOOT_POLL_S = 5.0

# The resolver's artifacts are deployed beside the package on the host.
ASSETS_ROOT = Path(__file__).resolve().parents[2]

REQUIRED_ENV = (
    "BLOXSWAPS_BOT_ID",
    "BLOXSWAPS_BOT_NAME",
    "BLOXSWAPS_ADB_PORT",
    "BLOXSWAPS_SOCKET_URL",
    "BLOXSWAPS_AUTH_TOKEN",
    "BLOXSWAPS_LINK_CODE",
    "BLOXSWAPS_PLACE_ID",
)


class ConfigError(Exception):
    """A missing environment variable. Relaunching cannot fix it."""


class EmulatorUnreachable(Exception):
    """The guest never answered adb."""


def read_env() -> dict[str, str]:
    """Every required variable, or a failure naming the first one missing."""
    values: dict[str, str] = {}
    for name in REQUIRED_ENV:
        value = (os.environ.get(name) or "").strip()
        if not value:
            raise ConfigError(f"{name} is missing or empty")
        values[name] = value
    return values


def await_boot(serial: str, *, clock: Clock) -> None:
    deadline = clock.now() + BOOT_WAIT_S
    while True:
        if adb_sys_boot_completed(serial):
            return
        if clock.now() >= deadline:
            raise EmulatorUnreachable(
                f"{serial} never reported sys.boot_completed=1 in {BOOT_WAIT_S:.0f}s"
            )
        clock.sleep(BOOT_POLL_S)


def build_driver(serial: str) -> KotoneDriver:
    """nemu_ipc, or plain adb once when the shared-memory handle is not there."""
    try:
        return KotoneDriver(KotoneDriverConfig(backend="nemu_ipc", serial=serial))
    except DriverConnectionError as exc:
        logger.warning("nemu_ipc_unavailable reason=%s; falling back to adb", exc)
    return KotoneDriver(KotoneDriverConfig(backend="adb", serial=serial))


def main() -> int:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
    )

    try:
        env = read_env()
    except ConfigError as exc:
        logger.error("agent_config_invalid %s", exc)
        return EXIT_BAD_CONFIG

    # The agent runs ON the emulator host, so the guest is always loopback - the
    # bot's ip addresses the host from the outside and would reach nothing here.
    serial = f"127.0.0.1:{env['BLOXSWAPS_ADB_PORT']}"
    journal = SettlementJournal()
    logger.info(
        "agent_start bot=%s id=%s serial=%s build=%s journal=%s",
        env["BLOXSWAPS_BOT_NAME"],
        env["BLOXSWAPS_BOT_ID"],
        serial,
        os.environ.get("SCREEN_TRADER_BUILD") or "unknown",
        journal.directory,
    )

    clock = SystemClock()
    try:
        await_boot(serial, clock=clock)
    except EmulatorUnreachable as exc:
        logger.error("agent_no_emulator %s", exc)
        return EXIT_NO_EMULATOR

    try:
        runner = AgentRunner(
            BotIdentity(
                id=env["BLOXSWAPS_BOT_ID"],
                name=env["BLOXSWAPS_BOT_NAME"],
                auth_token=env["BLOXSWAPS_AUTH_TOKEN"],
                socket_url=env["BLOXSWAPS_SOCKET_URL"],
                link_code=env["BLOXSWAPS_LINK_CODE"],
                place_id=env["BLOXSWAPS_PLACE_ID"],
            ),
            build_driver(serial),
            build_reader(ASSETS_ROOT, RapidOcrReader()),
            clock=clock,
            journal=journal,
        )
    except Exception as exc:  # noqa: BLE001 - the process boundary
        logger.exception("agent_start_failed %s", exc)
        return EXIT_FAILED

    try:
        # run() asks again; asked here first so the one failure the wrapper
        # treats differently gets its own exit code instead of a bare 1.
        runner.await_lobby()
    except RuntimeError as exc:
        logger.error("agent_no_lobby %s", exc)
        return EXIT_NO_LOBBY
    except Exception as exc:  # noqa: BLE001 - the process boundary
        logger.exception("agent_start_failed %s", exc)
        return EXIT_FAILED

    try:
        return runner.run()
    except Exception as exc:  # noqa: BLE001 - the process boundary
        logger.exception("agent_stopped %s", exc)
        return EXIT_FAILED


if __name__ == "__main__":
    raise SystemExit(main())
