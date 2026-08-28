"""Which items can a screen-reading bot never identify, whatever the frame shows.

The margin gate refuses when the winner does not beat the runner-up by
MIN_MARGIN. For some pairs that gap can never be reached: `Sandy_G_2024` fits its
own render at 0.978 with a `CandyCorn_G_2022` at 0.860, and the gap lands at
0.117 against a floor of 0.12 - on every frame, forever. Noise very nearly
cancels out of the comparison, so this is not a flaky refusal that a retry
recovers. It is an item the bot cannot serve.

Left alone, that fails in the worst possible place: the bot accepts the leg,
opens a window, walks its whole inventory, and dies BOT_MISSING_ITEMS with the
trade's clock spent. Measured here instead, so the API can decline the leg
before anyone is asked to wait for it.

What is NOT measured here: whether the artwork would name the WRONG item. That
is the orphan question and it is not what this answers. This only asks whether
the honest card, drawn from its own render, can clear its own field.

    python scripts/measure_servable.py <catalogue.json> <rivals.json> <out.json>
        [renders/]

``renders/`` is an optional folder of pre-fetched catalogue images plus an
``index.json`` mapping url -> filename. Without it every render is fetched over
the network, which is a few thousand requests and needs the machine to be able
to reach the CDN at all.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import numpy as np  # noqa: E402

from agent import artwork  # noqa: E402

# The two places a card is ever read, at the scales and offsets the live search
# settles on. A card that clears its field in EITHER is servable: the grid and
# the offer slot are different sizes and the item is drawn differently in each.
GEOMETRIES = (
    ("offer", 78, 78, (38, 25), ((1.04, 0, 1), (1.06, -1, 0))),
    ("grid", 78, 74, (30, 18), ((1.08, 0, -6), (1.06, 1, -5))),
)
# Capture noise. One value, because the bar barely moves with it - that is the
# point being made - but measuring at a clean draw would be a claim about a
# screen nobody sees.
NOISE = (5.0,)
BACKDROP = np.array([46.0, 42.0, 40.0], np.float32)


class _Candidate:
    def __init__(self, item: dict) -> None:
        self.in_game_name = item["inGameName"]
        self.image = item["image"]


def best_gap(item: dict, field: list[dict]) -> float:
    """The largest margin this item's own card reaches against its own field."""
    ref = artwork.reference(item["image"])
    if ref is None:
        return 0.0
    candidates = [_Candidate(row) for row in field]
    best = 0.0
    for _name, width, height, badge, transforms in GEOMETRIES:
        mask = artwork._keep_mask(height, width, badge, None)
        for seed, (scale, dx, dy) in enumerate(transforms):
            for noise in NOISE:
                drawn = artwork._draw(
                    ref.astype(np.float32), BACKDROP, scale, dx, dy, height, width
                )
                if drawn is None:
                    continue
                rng = np.random.default_rng(seed)
                crop = np.clip(
                    drawn + rng.normal(0, noise, drawn.shape), 0, 255
                ).astype(np.uint8)
                backdrop = artwork._backdrop(crop)
                scored = sorted(
                    (
                        artwork._best_fit(
                            crop,
                            artwork.reference(c.image),
                            backdrop,
                            mask,
                            artwork._around(
                                artwork._best_fit(
                                    crop,
                                    artwork.reference(c.image),
                                    backdrop,
                                    mask,
                                    artwork.PROBE,
                                )[1]
                            ),
                        )[0]
                        for c in candidates
                        if artwork.reference(c.image) is not None
                    ),
                    reverse=True,
                )
                if len(scored) < 2:
                    return 1.0
                best = max(best, scored[0] - scored[1])
    return best


def prime(folder: Path) -> int:
    """Load a folder of pre-fetched renders into the artwork cache."""
    import cv2

    index = json.loads((folder / "index.json").read_text(encoding="utf-8"))
    loaded = 0
    for url, name in index.items():
        path = folder / name
        if not path.is_file():
            continue
        image = cv2.imdecode(np.fromfile(path, dtype=np.uint8), cv2.IMREAD_UNCHANGED)
        if image is None:
            continue
        artwork._cache[url] = image
        loaded += 1
    return loaded


def main(argv: list[str]) -> int:
    if len(argv) > 4:
        print(f"primed {prime(Path(argv[4]))} renders from disk", flush=True)
    catalogue = {
        item["id"]: item
        for item in json.loads(Path(argv[1]).read_text(encoding="utf-8"))
    }
    rivals = json.loads(Path(argv[2]).read_text(encoding="utf-8"))
    target = Path(argv[3])

    unservable: list[str] = []
    measured = 0
    for index, (item_id, rival_ids) in enumerate(sorted(rivals.items())):
        item = catalogue.get(item_id)
        if item is None or not item.get("image"):
            continue
        field = [item] + [
            catalogue[r] for r in rival_ids if catalogue.get(r, {}).get("image")
        ]
        if len(field) < 2:
            continue
        measured += 1
        gap = best_gap(item, field)
        if gap < artwork.MIN_MARGIN:
            unservable.append(item_id)
            print(f"  UNSERVABLE {item['inGameName']:28s} best gap {gap:.4f}")
        if (index + 1) % 50 == 0:
            print(f"  ... {index + 1}/{len(rivals)}", flush=True)

    print(f"measured {measured}, unservable {len(unservable)}")
    target.write_text(json.dumps(sorted(unservable), indent=0), encoding="utf-8")
    print(f"wrote {target}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
