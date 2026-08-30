"""How a process gets something to drive the emulator with.

One ladder, in one place. Two entry points used to answer this separately and
differently - the production launcher fell back from nemu_ipc to adb, the manual
one fell back to a hand-rolled shell driver on ANY exception - so a fault
reproduced by hand was not necessarily driving the emulator the way production
does.
"""

from __future__ import annotations

import logging
import subprocess
import tempfile
from pathlib import Path

import numpy as np

from screen_trader.driver_kotone import (
    DriverConnectionError,
    KotoneDriver,
    KotoneDriverConfig,
)

logger = logging.getLogger(__name__)


def build_driver(serial: str) -> KotoneDriver:
    """nemu_ipc, or adb when the shared-memory handle is not there.

    Raises if neither works: a process that cannot see the screen cannot trade,
    and starting one that silently cannot is worse than not starting.
    """
    try:
        return KotoneDriver(KotoneDriverConfig(backend="nemu_ipc", serial=serial))
    except DriverConnectionError as exc:
        logger.warning("nemu_ipc_unavailable reason=%s; falling back to adb", exc)
    return KotoneDriver(KotoneDriverConfig(backend="adb", serial=serial))


class AdbShellDriver:
    """Screenshots and taps by shelling out to adb. DEV ONLY.

    It satisfies the two methods the scene loop calls and nothing else, so it is
    not a Driver: no swipe, no hierarchy, no screen size. It exists so the manual
    entry point still runs on a machine without the android extras installed,
    which is the one case build_driver cannot serve.
    """

    def __init__(self, serial: str, adb: Path | None = None) -> None:
        self.serial = serial
        self.adb = adb or _adb_path()

    def screenshot(self) -> np.ndarray:
        import cv2

        remote = "/sdcard/bloxswaps_agent.png"
        local = Path(tempfile.gettempdir()) / "bloxswaps_agent.png"
        self._run("shell", "screencap", "-p", remote)
        self._run("pull", remote, str(local))
        img = cv2.imread(str(local))
        if img is None:
            raise RuntimeError(f"adb screencap failed for {self.serial}")
        return img

    def tap(self, x: int, y: int) -> None:
        self._run("shell", "input", "tap", str(x), str(y))

    def _run(self, *args: str) -> None:
        subprocess.run(
            [str(self.adb), "-s", self.serial, *args],
            check=False,
            capture_output=True,
        )


def _adb_path() -> Path:
    from screen_trader.driver_kotone import _default_adb_path

    return Path(_default_adb_path())
