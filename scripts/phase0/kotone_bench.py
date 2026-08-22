"""Phase 0: kotonebot MuMu v5 — ADB vs nemu_ipc latency + OCR sample."""

from __future__ import annotations

import json
import os
import time
from pathlib import Path

import numpy as np

from agent.mumu_map import resolve_instance_id

OUT = Path(__file__).resolve().parents[2] / "tests" / "fixtures" / "phase0"
SERIAL = os.environ.get("MUMU_ADB_SERIAL", "127.0.0.1:16416")


def _bench(backend: str, rounds: int = 10) -> dict:
    from agent.driver_kotone import KotoneDriver, KotoneDriverConfig

    driver = KotoneDriver(
        KotoneDriverConfig(backend=backend, serial=SERIAL)  # type: ignore[arg-type]
    )
    times: list[float] = []
    last_shape = None
    for _ in range(rounds):
        t0 = time.perf_counter()
        frame = driver.screenshot()
        times.append((time.perf_counter() - t0) * 1000)
        last_shape = list(frame.shape)
    pkg = driver.current_package()
    size = driver.screen_size()
    driver.close()
    arr = np.asarray(times)
    return {
        "backend": backend,
        "rounds": rounds,
        "serial": SERIAL,
        "instance_id": resolve_instance_id(SERIAL),
        "ms_mean": float(arr.mean()),
        "ms_p50": float(np.percentile(arr, 50)),
        "ms_p95": float(np.percentile(arr, 95)),
        "ms_min": float(arr.min()),
        "ms_max": float(arr.max()),
        "shape": last_shape,
        "screen_size": list(size),
        "current_package": pkg,
    }


def _ocr_sample() -> dict:
    from agent.driver_kotone import KotoneDriver, KotoneDriverConfig
    from rapidocr_onnxruntime import RapidOCR

    driver = KotoneDriver(KotoneDriverConfig(backend="nemu_ipc", serial=SERIAL))
    frame = driver.screenshot()
    path = OUT / "kotone_nemu_frame.png"
    # BGR -> RGB for saving via cv2 or PIL
    import cv2

    cv2.imwrite(str(path), frame)
    engine = RapidOCR()
    # RapidOCR expects RGB/BGR ndarray or path
    result, elapse = engine(str(path))
    texts = []
    if result:
        for item in result:
            # item: [box, text, score]
            texts.append({"text": item[1], "score": float(item[2])})
    driver.close()
    return {
        "frame": str(path),
        "ocr_elapse": elapse,
        "texts": texts[:50],
        "text_count": len(texts),
    }


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    results: dict = {"benchmarks": [], "errors": []}
    for backend in ("adb", "nemu_ipc"):
        try:
            results["benchmarks"].append(_bench(backend))
        except Exception as exc:  # noqa: BLE001
            results["errors"].append({"backend": backend, "error": repr(exc)})
    try:
        results["ocr"] = _ocr_sample()
    except Exception as exc:  # noqa: BLE001
        results["errors"].append({"ocr": repr(exc)})

    path = OUT / "kotone_bench.json"
    path.write_text(json.dumps(results, indent=2), encoding="utf-8")
    print(path.read_text(encoding="utf-8"))


if __name__ == "__main__":
    main()
