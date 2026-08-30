"""Clean restart: VIP join via DB linkCode, then tablet → lobby mode.

Uses Bot.linkCode from Prisma (same as inject_from_db.js). Never public join.
ADB serial from Bot.ip:Bot.adbPort via bot_identity.

Usage:
  python scripts/phase0/live_join_entry.py --name opbloxbm
"""

from __future__ import annotations

import argparse
import sys
import tempfile
import time
from pathlib import Path

import cv2

from screen_trader.driver_kotone import KotoneDriver, KotoneDriverConfig
from screen_trader.lobby_flow import (
    detect_device_select,
    detect_lobby,
    detect_lobby_mode_active,
    detect_server_settings_open,
    run_join_entry,
)
from screen_trader.mumu_map import resolve_instance_id
from screen_trader.templates_registry import list_templates, resolve_template_root
from screen_trader.vision import match_named

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bot_identity import add_bot_identity_args, bot_identity_from_args

OUT = Path(tempfile.gettempdir()) / "bloxswaps_live"
OUT.mkdir(parents=True, exist_ok=True)


def scene_label(frame) -> str:
    root = resolve_template_root()
    specs = list_templates(root)
    hits: list[str] = []
    for tid, thr in (
        ("device_select", 0.70),
        ("loading_1", 0.70),
        ("loading_2", 0.70),
        ("lobby", 0.65),
        ("server_setting_before_toggle", 0.70),
        ("server_setting_after_toggle", 0.70),
        ("disconnect", 0.70),
    ):
        spec = specs.get(tid)
        if spec is None or not spec.path.is_file():
            continue
        m = match_named(frame, spec, threshold=thr, color=False)
        if m:
            hits.append(f"{tid}:{m.score:.2f}")
    if detect_device_select(frame):
        hits.append("detect:device_select")
    if detect_lobby(frame):
        hits.append("detect:lobby")
    mode = detect_lobby_mode_active(frame)
    if mode is True:
        hits.append("lobby_mode:blue")
    elif mode is False:
        hits.append("lobby_mode:gray")
    if detect_server_settings_open(frame):
        hits.append("settings_open")
    return ", ".join(hits) if hits else "unknown"


def try_pick_account(driver: KotoneDriver, target: str) -> str:
    try:
        from rapidocr_onnxruntime import RapidOCR
    except ImportError:
        return "ocr_unavailable"
    engine = RapidOCR()
    frame = driver.screenshot()
    big = cv2.resize(frame, None, fx=2, fy=2)
    result, _ = engine(big)
    if not result:
        return "no_ocr"
    for box, text, score in result:
        if target in text.lower().replace(" ", ""):
            xs = [p[0] for p in box]
            ys = [p[1] for p in box]
            cx = int((min(xs) + max(xs)) / 2 / 2.0)
            cy = int((min(ys) + max(ys)) / 2 / 2.0)
            print(f"account_tap: {target!r} @ ({cx},{cy}) score={score:.2f}")
            driver.tap(cx, cy)
            time.sleep(4)
            return "tapped"
    return "not_on_picker"


def wait_for_mm2(driver: KotoneDriver, target: str, timeout_s: float = 120.0) -> str:
    deadline = time.time() + timeout_s
    last = "unknown"
    while time.time() < deadline:
        frame = driver.screenshot()
        last = scene_label(frame)
        print(f"poll scene={last}")
        if any(
            k in last
            for k in ("device_select", "loading", "lobby", "settings", "disconnect")
        ):
            return last
        pick = try_pick_account(driver, target)
        if pick == "tapped":
            time.sleep(2)
            continue
        time.sleep(3)
    return last


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    add_bot_identity_args(parser)
    args = parser.parse_args(argv)
    bot = bot_identity_from_args(args)
    serial = bot.serial
    instance = resolve_instance_id(serial)
    print(
        f"connecting instance_id={instance} nemu_ipc {serial} bot={bot.name}",
        flush=True,
    )
    driver = KotoneDriver(
        KotoneDriverConfig(backend="nemu_ipc", serial=serial)
    )
    try:
        frame0 = driver.screenshot()
        cv2.imwrite(str(OUT / "post_vip_launch.png"), frame0)
        print(
            "post_launch:",
            frame0.shape,
            scene_label(frame0),
            "pkg=",
            driver.current_package(),
        )

        pick = try_pick_account(driver, bot.name)
        print("account_pick:", pick)

        scene = wait_for_mm2(driver, bot.name, 120.0)
        print("pre_join_scene:", scene)

        print("run_join_entry lobby_timeout=150s…")
        result = run_join_entry(driver, lobby_timeout_s=150.0)
        print(
            "join_result:",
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
        )
        final = driver.screenshot()
        cv2.imwrite(str(OUT / "final.png"), final)
        print("final_scene:", scene_label(final))
        print("artifacts:", OUT)
        return 0 if result.ok else 2
    finally:
        driver.close()


if __name__ == "__main__":
    sys.exit(main())
