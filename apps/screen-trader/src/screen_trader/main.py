"""Agent entrypoint: thin poll loop over the Scene FSM (spec §18 / §36).

Fleet ADB serial comes from the Bot row (``--name`` / ``--bot-id``), never a
hardcoded port. Nest↔Python socket bus is not wired yet.

Usage:
  python -m screen_trader.main --name opbloxbm
  python -m screen_trader.main --bot-id <cuid> --max-ticks 30
"""

from __future__ import annotations

import tempfile

import argparse
import logging
import sys
from pathlib import Path

from screen_trader.clock import SystemClock
from screen_trader.join import launch_mm2
from screen_trader.state import StateMachine, tick

_PROJECT_ROOT = Path(__file__).resolve().parents[1]
_PHASE0 = _PROJECT_ROOT / "scripts" / "phase0"

logger = logging.getLogger(__name__)

DEFAULT_POLL_S = 1.0


def _import_bot_identity():
    if str(_PHASE0) not in sys.path:
        sys.path.insert(0, str(_PHASE0))
    from bot_identity import (  # noqa: WPS433
        add_bot_identity_args,
        bot_identity_from_args,
    )

    return add_bot_identity_args, bot_identity_from_args


def _build_driver(serial: str):
    """Prefer KotoneDriver when android extras are installed; else plain ADB."""
    try:
        from screen_trader.driver_kotone import KotoneDriver, KotoneDriverConfig

        return KotoneDriver(KotoneDriverConfig(backend="nemu_ipc", serial=serial))
    except Exception as exc:
        logger.warning("kotone_driver_unavailable reason=%s; using AdbShellDriver", exc)

    # Minimal ADB fallback for hosts without kotonebot.
    import subprocess

    import cv2
    import numpy as np

    adb = (
        Path(r"C:\Program Files\Netease\MuMuPlayer\nx_main\adb.exe")
        if Path(r"C:\Program Files\Netease\MuMuPlayer\nx_main\adb.exe").is_file()
        else Path("adb")
    )

    class AdbShellDriver:
        def screenshot(self) -> np.ndarray:
            remote = "/sdcard/bloxswaps_agent.png"
            subprocess.run(
                [str(adb), "-s", serial, "shell", "screencap", "-p", remote],
                check=False,
                capture_output=True,
            )
            local = Path(tempfile.gettempdir()) / "bloxswaps_agent.png"
            subprocess.run(
                [str(adb), "-s", serial, "pull", remote, str(local)],
                check=False,
                capture_output=True,
            )
            img = cv2.imread(str(local))
            if img is None:
                raise RuntimeError(f"adb screencap failed for {serial}")
            return img

        def tap(self, x: int, y: int) -> None:
            subprocess.run(
                [str(adb), "-s", serial, "shell", "input", "tap", str(x), str(y)],
                check=False,
                capture_output=True,
            )

    return AdbShellDriver()


def run_loop(
    driver,
    *,
    clock=None,
    policy: str = "accept",
    poll_s: float = DEFAULT_POLL_S,
    max_ticks: int | None = None,
    serial: str | None = None,
    unknown_dir: Path | str | None = None,
    rejoin=None,
) -> int:
    """Poll until kill / max_ticks. Returns 0."""
    clock = clock or SystemClock()
    sm = StateMachine()
    tick_count = 0
    while True:
        t0 = clock.now()
        result = tick(
            driver,
            policy=policy,  # type: ignore[arg-type]
            clock=clock,
            serial=serial,
            unknown_dir=unknown_dir,
            sm=sm,
            rejoin=rejoin,
        )
        logger.info(
            "main_tick n=%s scene=%s action=%s detail=%s ok=%s accepted=%s",
            tick_count,
            result.scene.value,
            result.action,
            result.detail,
            result.ok,
            result.transition_accepted,
        )
        tick_count += 1
        if max_ticks is not None and tick_count >= max_ticks:
            break
        elapsed = clock.now() - t0
        clock.sleep(max(0.0, poll_s - elapsed))
    return 0


def main(argv: list[str] | None = None) -> int:
    add_bot_identity_args, bot_identity_from_args = _import_bot_identity()
    parser = argparse.ArgumentParser(description=__doc__)
    add_bot_identity_args(parser)
    parser.add_argument(
        "--poll-s",
        type=float,
        default=DEFAULT_POLL_S,
        help="Seconds between ticks (default 1.0)",
    )
    parser.add_argument(
        "--max-ticks",
        type=int,
        default=None,
        help="Stop after N ticks (default: run forever)",
    )
    parser.add_argument(
        "--policy",
        choices=("accept", "decline"),
        default="accept",
        help="Trade-request policy",
    )
    parser.add_argument(
        "--serial",
        default=None,
        help="Override ADB serial (default: resolve from Bot row)",
    )
    parser.add_argument("-v", "--verbose", action="store_true")
    args = parser.parse_args(argv)

    logging.basicConfig(
        level=logging.DEBUG if args.verbose else logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
    )

    bot = bot_identity_from_args(args)
    serial = args.serial or bot.serial
    logger.info(
        "agent_start bot=%s id=%s serial=%s placeId=%s linkCodeLen=%s",
        bot.name,
        bot.id,
        serial,
        bot.place_id,
        len(bot.link_code),
    )

    driver = _build_driver(serial)
    return run_loop(
        driver,
        poll_s=args.poll_s,
        max_ticks=args.max_ticks,
        policy=args.policy,
        serial=serial,
        rejoin=lambda: launch_mm2(
            serial, link_code=bot.link_code, place_id=bot.place_id
        ),
    )


if __name__ == "__main__":
    raise SystemExit(main())
