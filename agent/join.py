"""Joining MM2, and re-joining when a join is lost.

The same deeplink ``AdbService.launchRoblox`` fires. The agent needs its own
copy because a lost join only shows up on screen.
"""

from __future__ import annotations

import logging
import subprocess
from pathlib import Path

logger = logging.getLogger(__name__)

MM2_PLACE_ID = "142823291"
ROBLOX_PACKAGE = "com.roblox.client"
# MM2's loading screen normally clears in seconds; past this the join is lost
LOADING_STALL_S = 30.0

_ADB_CANDIDATES = (
    Path(r"C:\Program Files\Netease\MuMuPlayer\nx_main\adb.exe"),
    Path(r"D:\MuMuPlayerGlobal\nx_main\adb.exe"),
)


def default_adb_path() -> str:
    for path in _ADB_CANDIDATES:
        if path.is_file():
            return str(path)
    return "adb"


def launch_mm2(
    serial: str,
    *,
    link_code: str,
    place_id: str = MM2_PLACE_ID,
    adb_path: str | None = None,
    force_stop: bool = True,
    timeout_s: float = 30.0,
) -> None:
    """Restart Roblox into the private server."""
    adb = adb_path or default_adb_path()

    def shell(*args: str) -> None:
        subprocess.run(
            [adb, "-s", serial, "shell", *args], capture_output=True, timeout=timeout_s
        )

    if force_stop:
        shell("am", "force-stop", ROBLOX_PACKAGE)

    url = f"roblox://experiences/start?placeId={place_id}\\&linkCode={link_code}"
    shell("am", "start", "-a", "android.intent.action.VIEW", "-d", url)
    logger.info("mm2_join serial=%s place=%s force_stop=%s", serial, place_id, force_stop)
