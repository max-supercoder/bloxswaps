"""ADB-only VIP wait + tablet/lobby (no Kotone).

Usage:
  python scripts/phase0/adb_lobby_after_vip.py --name opbloxbm
"""

from __future__ import annotations

import argparse
import subprocess
import sys
import time
from pathlib import Path

import cv2

from agent.hit_targets import point
from agent.lobby_flow import (
    detect_device_select,
    detect_lobby,
    detect_lobby_mode_active,
    run_join_entry,
)

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bot_identity import add_bot_identity_args, bot_identity_from_args  # noqa: E402

ADB = r"C:\Program Files\Netease\MuMuPlayer\nx_main\adb.exe"
OUT = Path(r"C:\Users\AIT\AppData\Local\Temp\bloxswaps_live")
OUT.mkdir(parents=True, exist_ok=True)
SERIAL = ""


def adb(*args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [ADB, "-s", SERIAL, *args],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )


def pull():
    adb("shell", "screencap", "-p", "/sdcard/status_now.png")
    adb("pull", "/sdcard/status_now.png", str(OUT / "status_now.png"))
    return cv2.imread(str(OUT / "status_now.png"))


def ocr_ascii(frame) -> list[str]:
    try:
        from rapidocr_onnxruntime import RapidOCR
    except ImportError:
        return []
    engine = RapidOCR()
    small = cv2.resize(frame, (800, 450))
    result, _ = engine(small)
    if not result:
        return []
    # ASCII-only for Windows consoles
    out = []
    for item in result:
        t = item[1]
        out.append("".join(ch if ord(ch) < 128 else "?" for ch in t))
    return out


class AdbDriver:
    def screenshot(self):
        img = pull()
        if img is None:
            raise RuntimeError("screencap failed")
        return img

    def tap(self, x: int, y: int) -> None:
        print(f"ADB_TAP ({x},{y})", flush=True)
        adb("shell", "input", "tap", str(x), str(y))


def main(argv: list[str] | None = None) -> int:
    global SERIAL
    parser = argparse.ArgumentParser(description=__doc__)
    add_bot_identity_args(parser)
    args = parser.parse_args(argv)
    bot = bot_identity_from_args(args)
    SERIAL = bot.serial
    print(f"bot={bot.name} serial={SERIAL}", flush=True)

    driver = AdbDriver()
    for i in range(36):
        frame = driver.screenshot()
        texts = ocr_ascii(frame)
        low = " ".join(texts).lower()
        ds = detect_device_select(frame) is not None
        lob = detect_lobby(frame)
        mode = detect_lobby_mode_active(frame)
        print(
            f"t={i * 5}s ds={ds} lobby={lob} mode={mode} ocr={texts[:12]}",
            flush=True,
        )
        cv2.imwrite(str(OUT / "status_now.png"), frame)

        if ds or ("tablet" in low and "choose" in low) or "choose your device" in low:
            x, y = point("tap_tablet")
            print(f"device_select -> tap_tablet {x},{y}", flush=True)
            driver.tap(x, y)
            time.sleep(4)
            continue

        if lob:
            print("lobby chrome detected -> run_join_entry", flush=True)
            result = run_join_entry(driver, lobby_timeout_s=90.0)
            print(
                "join_result",
                {
                    "ok": result.ok,
                    "tablet": None
                    if not result.tablet
                    else {
                        "ok": result.tablet.ok,
                        "detail": result.tablet.detail,
                        "taps": result.tablet.taps,
                    },
                    "lobby_mode": None
                    if not result.lobby_mode
                    else {
                        "ok": result.lobby_mode.ok,
                        "detail": result.lobby_mode.detail,
                        "taps": result.lobby_mode.taps,
                    },
                },
                flush=True,
            )
            final = driver.screenshot()
            cv2.imwrite(str(OUT / "final.png"), final)
            print(
                "FINAL",
                {
                    "lobby": detect_lobby(final),
                    "mode": detect_lobby_mode_active(final),
                    "ocr": ocr_ascii(final)[:15],
                },
                flush=True,
            )
            return 0 if result.ok else 2

        if any(k in low for k in ("joining", "loading", "murder mystery", "teleport")):
            time.sleep(5)
            continue
        if "home" in low and "charts" in low:
            print("still_on_roblox_home", flush=True)
        time.sleep(5)

    final = driver.screenshot()
    cv2.imwrite(str(OUT / "final.png"), final)
    print("TIMEOUT waiting for lobby", flush=True)
    print("final_ocr", ocr_ascii(final)[:20], flush=True)
    return 3


if __name__ == "__main__":
    sys.exit(main())
