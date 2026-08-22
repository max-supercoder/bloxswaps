"""Live ADB join + short trade poll (no Scene FSM module yet).

Uses lobby_flow + trade_flow directly. Screenshots under %TEMP%/bloxswaps_live.

ADB serial / VIP fields come from the Bot row (see bot_identity.py), not a hardcoded port.

Usage:
  python scripts/phase0/live_fsm_poll.py --name opbloxbm
  python scripts/phase0/live_fsm_poll.py --bot-id <cuid>
"""

from __future__ import annotations

import argparse
import subprocess
import sys
import time
from pathlib import Path

import cv2

from agent.cooldown import AcceptCooldown
from agent.clock import SystemClock
from agent.hit_targets import point
from agent.lobby_flow import (
    detect_device_select,
    detect_lobby,
    detect_lobby_mode_active,
    run_join_entry,
)
from agent.trade_flow import (
    classify_trade_scene,
    detect_disconnect,
    run_trade_step,
)
from agent.unknown_scene import capture_unknown

# Allow `python scripts/phase0/live_fsm_poll.py` without installing phase0 as a package.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from bot_identity import add_bot_identity_args, bot_identity_from_args  # noqa: E402

ADB = r"C:\Program Files\Netease\MuMuPlayer\nx_main\adb.exe"
OUT = Path(r"C:\Users\AIT\AppData\Local\Temp\bloxswaps_live")
OUT.mkdir(parents=True, exist_ok=True)
POLL_TRADE_S = 90.0

# Set in main() after DB resolve.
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


def pull(name: str):
    adb("shell", "screencap", "-p", "/sdcard/status_now.png")
    dest = OUT / name
    adb("pull", "/sdcard/status_now.png", str(dest))
    img = cv2.imread(str(dest))
    if img is None:
        raise RuntimeError(f"screencap failed: {dest}")
    return img


class AdbDriver:
    def screenshot(self):
        return pull("status_now.png")

    def tap(self, x: int, y: int) -> None:
        print(f"ADB_TAP ({x},{y})", flush=True)
        adb("shell", "input", "tap", str(x), str(y))


def label(frame) -> str:
    parts: list[str] = []
    if detect_disconnect(frame) is not None:
        parts.append("disconnect")
    trade = classify_trade_scene(frame)
    if trade != "none":
        parts.append(f"trade:{trade}")
    if detect_device_select(frame) is not None:
        parts.append("device_select")
    if detect_lobby(frame):
        parts.append("lobby")
    mode = detect_lobby_mode_active(frame)
    if mode is True:
        parts.append("lobby_mode:blue")
    elif mode is False:
        parts.append("lobby_mode:gray")
    return ",".join(parts) or "unknown"


def wait_joinable(driver: AdbDriver, timeout_s: float = 180.0) -> str:
    deadline = time.time() + timeout_s
    i = 0
    last = "unknown"
    while time.time() < deadline:
        frame = pull(f"02_wait_{i:02d}.png")
        last = label(frame)
        print(f"wait t={i * 5}s scene={last}", flush=True)
        if "device_select" in last or "lobby" in last or "disconnect" in last:
            return last
        # tablet OCR fallback
        try:
            from rapidocr_onnxruntime import RapidOCR

            engine = RapidOCR()
            small = cv2.resize(frame, (800, 450))
            result, _ = engine(small)
            texts = []
            if result:
                for item in result:
                    t = "".join(ch if ord(ch) < 128 else "?" for ch in item[1])
                    texts.append(t.lower())
            joined = " ".join(texts)
            if "tablet" in joined and ("choose" in joined or "device" in joined):
                print(f"ocr_device_select texts={texts[:10]}", flush=True)
                x, y = point("tap_tablet")
                driver.tap(x, y)
                time.sleep(4)
                i += 1
                continue
            if any(k in joined for k in ("joining", "loading", "teleport", "murder")):
                print(f"loading_ocr={texts[:8]}", flush=True)
        except Exception as e:  # noqa: BLE001
            print(f"ocr_skip {e}", flush=True)
        time.sleep(5)
        i += 1
    return last


def main(argv: list[str] | None = None) -> int:
    global SERIAL
    parser = argparse.ArgumentParser(description=__doc__)
    add_bot_identity_args(parser)
    args = parser.parse_args(argv)
    bot = bot_identity_from_args(args)
    SERIAL = bot.serial
    print(
        f"bot={bot.name} id={bot.id} serial={bot.serial} "
        f"placeId={bot.place_id} linkCodeLen={len(bot.link_code)}",
        flush=True,
    )

    driver = AdbDriver()
    clock = SystemClock()
    cooldown = AcceptCooldown(clock=clock)

    frame0 = pull("02_post_vip.png")
    print(f"post_vip shape={frame0.shape} scene={label(frame0)}", flush=True)

    scene = wait_joinable(driver)
    print(f"joinable scene={scene}", flush=True)

    frame = pull("03_before_join_entry.png")
    print(f"before_join scene={label(frame)}", flush=True)

    if detect_device_select(frame) is not None or "device_select" in scene:
        x, y = point("tap_tablet")
        print(f"pre_tablet_tap {x},{y}", flush=True)
        driver.tap(x, y)
        time.sleep(4)
        frame = pull("03b_after_tablet.png")
        print(f"after_tablet scene={label(frame)}", flush=True)

    if detect_lobby(frame) or detect_device_select(frame) is not None:
        print("run_join_entry ...", flush=True)
        result = run_join_entry(driver, lobby_timeout_s=120.0)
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
    else:
        print("skip_join_entry: not device_select/lobby yet", flush=True)
        result = None

    after = pull("04_after_join.png")
    print(f"after_join scene={label(after)}", flush=True)

    # Short trade poll window
    print(f"trade_poll {POLL_TRADE_S}s ...", flush=True)
    deadline = time.time() + POLL_TRADE_S
    n = 0
    acted = []
    while time.time() < deadline:
        frame = pull(f"05_poll_{n:02d}.png")
        scene_now = label(frame)
        trade = classify_trade_scene(frame)
        print(f"poll n={n} scene={scene_now} trade={trade}", flush=True)
        if scene_now == "unknown":
            cap = capture_unknown(
                frame,
                reason="live_fsm_poll_unmapped",
                scene_label=scene_now,
                serial=SERIAL,
            )
            print(f"unknown_captured {cap.png_path}", flush=True)
        if trade != "none":
            step = run_trade_step(driver, cooldown=cooldown, clock=clock, policy="accept")
            info = {
                "ok": step.ok,
                "action": step.action,
                "detail": step.detail,
                "taps": step.taps,
            }
            print("trade_step", info, flush=True)
            acted.append(info)
            pull(f"05_poll_{n:02d}_after_action.png")
        time.sleep(3)
        n += 1

    final = pull("06_final.png")
    print(
        "FINAL",
        {
            "bot": bot.name,
            "serial": bot.serial,
            "scene": label(final),
            "lobby": detect_lobby(final),
            "mode": detect_lobby_mode_active(final),
            "trade": classify_trade_scene(final),
            "join_ok": None if result is None else result.ok,
            "trade_actions": acted,
            "out": str(OUT),
        },
        flush=True,
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
