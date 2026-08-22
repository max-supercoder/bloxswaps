"""Phase 0 transport spike via adbutils (kotonebot blocked on cp313)."""

from __future__ import annotations

import time
from pathlib import Path

import numpy as np
from adbutils import adb

OUT = Path(__file__).resolve().parents[2] / "tests" / "fixtures" / "phase0"


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    d = adb.device("127.0.0.1:16384")

    t0 = time.perf_counter()
    img = d.screenshot()
    t1 = time.perf_counter()
    arr = np.asarray(img)
    bgr = arr[:, :, ::-1].copy()
    path = OUT / "adb_screenshot.png"
    img.save(path)

    wm = d.shell("wm size")
    focus = d.shell("dumpsys window displays")
    # keep short
    focus_snip = "\n".join(focus.splitlines()[:30]) if focus else ""
    packages = d.shell("pm path com.roblox.client")

    report = OUT / "adb_spike.txt"
    report.write_text(
        "\n".join(
            [
                f"screenshot_ms={(t1 - t0) * 1000:.1f}",
                f"pil_shape={arr.shape} dtype={arr.dtype}",
                f"bgr_shape={bgr.shape}",
                f"wm_size={wm!r}",
                f"roblox_path={packages!r}",
                f"saved={path}",
                "focus_snip:",
                focus_snip,
            ]
        ),
        encoding="utf-8",
    )
    print(report.read_text(encoding="utf-8"))


if __name__ == "__main__":
    main()
