"""Unit tests for unknown-scene capture helper."""

from __future__ import annotations

from pathlib import Path

import numpy as np

from screen_trader.unknown_scene import capture_unknown


def test_capture_unknown_writes_png_and_sidecar(tmp_path: Path) -> None:
    frame = np.zeros((90, 160, 3), dtype=np.uint8)
    frame[:, :] = (40, 80, 120)

    result = capture_unknown(
        frame,
        reason="classifier_miss",
        out_dir=tmp_path,
        scene_label="unknown",
        serial="127.0.0.1:16416",
    )

    assert result.png_path.is_file()
    assert result.png_path.suffix == ".png"
    assert result.png_path.parent == tmp_path
    assert result.sidecar_path is not None
    assert result.sidecar_path.is_file()
    text = result.sidecar_path.read_text(encoding="utf-8")
    assert "classifier_miss" in text
    assert "unknown" in text
    assert "127.0.0.1:16416" in text
    loaded = __import__("cv2").imread(str(result.png_path))
    assert loaded is not None
    assert loaded.shape == frame.shape
