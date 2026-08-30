"""After cookie inject: select opbloxbm on account picker, then VIP-launch MM2.

Requires ROBLOX_LINK_CODE + ROBLOX_PLACE_ID from env (set by inject_from_db.js).
Never launches placeId-only (public matchmaking).
"""

from __future__ import annotations

import os
import subprocess
import tempfile
import time
from pathlib import Path

import cv2
from rapidocr_onnxruntime import RapidOCR

from screen_trader.driver_kotone import KotoneDriver, KotoneDriverConfig
from screen_trader.mumu_map import resolve_instance_id

OUT = Path(tempfile.gettempdir()) / "bloxswaps_live"
TARGET = "opbloxbm"
ADB_SERIAL = "127.0.0.1:16416"
INSTANCE = resolve_instance_id(ADB_SERIAL)
ADB = r"C:\Program Files\Netease\MuMuPlayer\nx_main\adb.exe"


def vip_launch(place_id: str, link_code: str) -> None:
    # Bare & inside quotes; -p pins Roblox. Do NOT use \&.
    remote = (
        f'am start -a android.intent.action.VIEW '
        f'-d "roblox://experiences/start?placeId={place_id}&linkCode={link_code}" '
        f"-p com.roblox.client"
    )
    cmd = [ADB, "-s", ADB_SERIAL, "shell", remote]
    completed = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if completed.returncode != 0:
        raise RuntimeError(completed.stderr or completed.stdout or "VIP launch failed")
    print(f"VIP launch placeId={place_id} linkCode={link_code} (-p com.roblox.client)")


def main() -> None:
    place = os.environ.get("ROBLOX_PLACE_ID") or "142823291"
    link = os.environ.get("ROBLOX_LINK_CODE") or ""
    if not link:
        raise SystemExit(
            "ROBLOX_LINK_CODE required (from bot.linkCode). Refusing public join."
        )

    OUT.mkdir(parents=True, exist_ok=True)
    print(f"connecting instance_id={INSTANCE} nemu_ipc", ADB_SERIAL)
    driver = KotoneDriver(
        KotoneDriverConfig(backend="nemu_ipc", serial=ADB_SERIAL)
    )
    engine = RapidOCR()

    # Do NOT monkey-launch Roblox alone — that skips VIP. Open VIP intent after picker.
    frame = driver.screenshot()
    cv2.imwrite(str(OUT / "account_picker.png"), frame)
    big = cv2.resize(frame, None, fx=2, fy=2)
    result, _ = engine(big)
    print("ocr:", [x[1] for x in result] if result else None)

    tapped = False
    if result:
        for box, text, score in result:
            if TARGET in text.lower().replace(" ", ""):
                xs = [p[0] for p in box]
                ys = [p[1] for p in box]
                cx = int((min(xs) + max(xs)) / 2 / 2.0)
                cy = int((min(ys) + max(ys)) / 2 / 2.0)
                print(f"tap {text!r} at ({cx},{cy}) score={score:.2f}")
                driver.tap(cx, cy)
                tapped = True
                break

    if not tapped:
        print("WARN: target account text not found; proceeding to VIP launch anyway")
    time.sleep(4)

    vip_launch(place, link)
    time.sleep(15)
    frame2 = driver.screenshot()
    cv2.imwrite(str(OUT / "after_vip.png"), frame2)
    print("pkg=", driver.current_package())
    driver.close()


if __name__ == "__main__":
    main()
