from pathlib import Path

from PIL import Image

from screen_trader.verify import calibrate_thresholds, hash_distances


def test_hash_distances_identical_images_near_zero(tmp_path: Path) -> None:
    a = tmp_path / "fang.png"
    b = tmp_path / "fang_copy.png"
    img = Image.new("RGB", (64, 64), color=(200, 40, 40))
    img.save(a)
    img.save(b)
    d = hash_distances(a, b)
    assert d.phash == 0
    assert d.dhash == 0


def test_calibrate_chroma_pair_flags(tmp_path: Path) -> None:
    fang = tmp_path / "fang.png"
    chroma = tmp_path / "chroma_fang.png"
    Image.new("RGB", (64, 64), color=(180, 180, 180)).save(fang)
    Image.new("RGB", (64, 64), color=(40, 200, 220)).save(chroma)
    report = calibrate_thresholds(
        [fang, chroma], chroma_pairs=[("chroma_fang", "fang")]
    )
    assert report["pair_count"] == 1
    assert report["chroma_pairs"][0]["chroma"] == "chroma_fang"
    assert "colorhash" in report["chroma_pairs"][0]
