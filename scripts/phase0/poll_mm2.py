"""Poll Roblox/MM2 until UI has OCR-able text or timeout.

Usage:
  python scripts/phase0/poll_mm2.py --name opbloxbm
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import cv2
import numpy as np
from rapidocr_onnxruntime import RapidOCR

from agent.driver_kotone import KotoneDriver, KotoneDriverConfig

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bot_identity import add_bot_identity_args, bot_identity_from_args  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / "tests" / "fixtures" / "phase0"


def ocr_frame(engine: RapidOCR, frame: np.ndarray) -> list[dict]:
    # Upscale dark UI text
    big = cv2.resize(frame, None, fx=1.5, fy=1.5, interpolation=cv2.INTER_CUBIC)
    result, _ = engine(big)
    texts: list[dict] = []
    if result:
        for item in result:
            texts.append({"text": item[1], "score": float(item[2])})
    return texts


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    add_bot_identity_args(parser)
    args = parser.parse_args(argv)
    bot = bot_identity_from_args(args)
    serial = bot.serial
    print(f"bot={bot.name} serial={serial}", flush=True)

    OUT.mkdir(parents=True, exist_ok=True)
    engine = RapidOCR()
    driver = KotoneDriver(KotoneDriverConfig(backend="nemu_ipc", serial=serial))
    samples: list[dict] = []
    deadline = time.time() + 90
    i = 0
    while time.time() < deadline:
        frame = driver.screenshot()
        mean = float(frame.mean())
        path = OUT / f"poll_{i:02d}.png"
        cv2.imwrite(str(path), frame)
        texts = ocr_frame(engine, frame)
        # center crop OCR (dialog region)
        h, w = frame.shape[:2]
        crop = frame[h // 4 : 3 * h // 4, w // 4 : 3 * w // 4]
        crop_texts = ocr_frame(engine, crop)
        entry = {
            "i": i,
            "path": str(path),
            "mean": mean,
            "pkg": driver.current_package(),
            "texts": texts[:30],
            "crop_texts": crop_texts[:30],
            "text_count": len(texts),
            "crop_count": len(crop_texts),
        }
        samples.append(entry)
        print(
            f"i={i} mean={mean:.1f} texts={len(texts)} crop={len(crop_texts)} "
            f"sample={[t['text'] for t in (texts or crop_texts)[:5]]}"
        )
        if texts or crop_texts:
            # keep polling a few more for lobby transition
            if any(
                "murder" in t["text"].lower()
                or "trade" in t["text"].lower()
                or "inventory" in t["text"].lower()
                or "lobby" in t["text"].lower()
                for t in texts + crop_texts
            ):
                break
        i += 1
        time.sleep(5)

    driver.close()
    report = OUT / "mm2_poll.json"
    report.write_text(json.dumps(samples, indent=2), encoding="utf-8")
    print(f"wrote {report} samples={len(samples)}")


if __name__ == "__main__":
    main()
