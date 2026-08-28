"""Groups of items the SHAPE cannot separate but the COLOUR can.

The ranker scores a normalised correlation, which by construction ignores
brightness and contrast - so a recolour of one model is invisible to it. 46 of
the 78 items it can never identify are exactly that: Bronze, Gold, Silver and
Red variants that a person tells apart instantly.

A colour test on its own has already been built and refuted once, and the way it
failed is the thing this file exists to prevent. It fired on the top two
candidates without knowing whether the true item was in the field at all, and
deleting the truth from a forced choice does not produce a tie - it produces a
confident wrong answer.

So the unit here is a FAMILY, not a pair, and a family is only usable when all
of these hold, measured:

  1. every member is structurally inseparable from the rest (that is WHY the
     ranker refuses, and it is what makes the field closed);
  2. every PAIR inside it is separable by colour, by a margin bigger than the
     distance one member moves when the capture is warmer or cooler;
  3. the family is complete - membership is by render, so the runtime can check
     that every member is in front of it before it decides anything.

A family failing any of those is dropped whole. `SnowDaggerRed` and
`SnowDaggerBronze` sit 11.1 apart in mean hue against a drift of 16.3, so the
Snow Dagger family is not usable and none of its members is rescued.

    python scripts/build_colour_families.py <catalogue.json> <rivals.json>
        <out.json> [renders/]
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import numpy as np  # noqa: E402

from agent import artwork  # noqa: E402

BACKDROP = np.array([46.0, 42.0, 40.0], np.float32)
SLOT = 78
BADGE = (38, 25)
PLACEMENT = (1.04, 0, 1)

# Two renders the ranker cannot get MIN_MARGIN between when it scores one
# against the other. Measured rather than assumed: this is the fit an item's own
# card reaches against the other member, at the placement the live search
# settles on.
STRUCT_TWIN = 0.86
# How much further apart in mean hue two members must sit than the distance one
# of them moves under a capture. Two, because one would mean "just outside the
# noise" and this only ever fires where the shape has already given up.
SEPARATION = 2.0
# What a capture does to a render and still leaves it the same item: a warm or
# cool cast, and a brightness change. Deliberately wide - the drift is the thing
# that has to be beaten, so it is given every chance to be large.
DRIFTS = (
    (1.06, 1.00, 0.94, 1.00),
    (0.94, 1.00, 1.06, 1.00),
    (1.00, 1.06, 1.00, 1.00),
    (1.00, 1.00, 1.00, 0.88),
    (1.00, 1.00, 1.00, 1.12),
    (1.04, 0.98, 0.96, 0.94),
)


def place(ref: np.ndarray):
    """The render at slot geometry, colour and coverage kept apart."""
    fitted = artwork._fit(ref, PLACEMENT[0], SLOT, SLOT)
    fit_h, fit_w = fitted.shape[:2]
    canvas = np.zeros((SLOT, SLOT, 4), np.float32)
    left = (SLOT - fit_w) // 2 + PLACEMENT[1]
    top = (SLOT - fit_h) // 2 + PLACEMENT[2]
    src_x, src_y = max(0, -left), max(0, -top)
    dst_x, dst_y = max(0, left), max(0, top)
    span_w = min(fit_w - src_x, SLOT - dst_x)
    span_h = min(fit_h - src_y, SLOT - dst_y)
    if span_w <= 0 or span_h <= 0:
        return None, None
    canvas[dst_y : dst_y + span_h, dst_x : dst_x + span_w] = fitted[
        src_y : src_y + span_h, src_x : src_x + span_w
    ]
    return canvas[:, :, :3], canvas[:, :, 3] / 255.0


def composite(rgb: np.ndarray, alpha: np.ndarray, drift=None) -> np.ndarray:
    if drift is not None:
        rgb = np.clip(rgb * (np.array(drift[:3], np.float32) * drift[3]), 0, 255)
    return rgb * alpha[:, :, None] + BACKDROP * (1 - alpha[:, :, None])


def hue(image: np.ndarray, weight: np.ndarray) -> np.ndarray:
    """Where this item's colour sits: mean red-green and blue-yellow.

    The MEAN, not the correlation. Bronze and Red are both warm over the same
    regions, so their colour patterns correlate at +0.996 while a person tells
    them apart at a glance - correlation is blind to the only thing being asked.
    """
    blue, green, red = (image[:, :, i].astype(np.float32) for i in range(3))
    total = weight.sum()
    return np.array(
        [
            ((red - green) * weight).sum() / total,
            ((blue - (red + green) / 2.0) * weight).sum() / total,
        ],
        np.float32,
    )


def main(argv: list[str]) -> int:
    if len(argv) > 4:
        sys.path.insert(0, str(Path(argv[4]).parent))
        index = json.loads((Path(argv[4]) / "index.json").read_text(encoding="utf-8"))
        import cv2

        for url, name in index.items():
            path = Path(argv[4]) / name
            if not path.is_file():
                continue
            image = cv2.imdecode(
                np.fromfile(path, dtype=np.uint8), cv2.IMREAD_UNCHANGED
            )
            if image is not None:
                artwork._cache[url] = image
        print(f"primed {len(artwork._cache)} renders", flush=True)

    catalogue = {
        item["id"]: item
        for item in json.loads(Path(argv[1]).read_text(encoding="utf-8"))
    }
    rivals = json.loads(Path(argv[2]).read_text(encoding="utf-8"))
    mask = artwork._keep_mask(SLOT, SLOT, BADGE, None)

    drawn: dict[str, tuple] = {}

    def prepared(item_id: str):
        if item_id in drawn:
            return drawn[item_id]
        item = catalogue.get(item_id)
        ref = artwork.reference(item["image"]) if item and item.get("image") else None
        if ref is None:
            drawn[item_id] = (None, None)
            return drawn[item_id]
        rgb, alpha = place(ref.astype(np.float32))
        drawn[item_id] = (rgb, alpha) if rgb is not None else (None, None)
        return drawn[item_id]

    # ---------------------------------------------------------------- edges
    # Structural twins, inside a rival group only: two items that never appear
    # in one field cannot be confused, so a family spanning them is meaningless.
    edges: set[tuple[str, str]] = set()
    for item_id, rival_ids in rivals.items():
        rgb_a, alpha_a = prepared(item_id)
        if rgb_a is None:
            continue
        crop = composite(rgb_a, alpha_a).astype(np.uint8)
        backdrop = artwork._backdrop(crop)
        for other_id in rival_ids:
            if (min(item_id, other_id), max(item_id, other_id)) in edges:
                continue
            rgb_b, _alpha_b = prepared(other_id)
            if rgb_b is None:
                continue
            ref = artwork.reference(catalogue[other_id]["image"])
            probe = artwork._best_fit(crop, ref, backdrop, mask, artwork.PROBE)[1]
            fit = artwork._best_fit(
                crop, ref, backdrop, mask, artwork._around(probe)
            )[0]
            if fit >= STRUCT_TWIN:
                edges.add((min(item_id, other_id), max(item_id, other_id)))
    print(f"structural twin edges: {len(edges)}", flush=True)

    # ------------------------------------------------------------- families
    parent: dict[str, str] = {}

    def root(node: str) -> str:
        while parent.setdefault(node, node) != node:
            parent[node] = parent[parent[node]]
            node = parent[node]
        return node

    for a, b in edges:
        ra, rb = root(a), root(b)
        if ra != rb:
            parent[ra] = rb

    groups: dict[str, list[str]] = {}
    for node in parent:
        groups.setdefault(root(node), []).append(node)
    families = [sorted(m) for m in groups.values() if len(m) > 1]
    print(f"families: {len(families)}", flush=True)

    # ------------------------------------------- colour, and whether it holds
    usable = []
    rejected = []
    for members in families:
        stats = {}
        ok = True
        for member in members:
            rgb, alpha = prepared(member)
            if rgb is None:
                ok = False
                break
            stats[member] = (rgb, alpha)
        if not ok:
            rejected.append((members, "a member has no render"))
            continue

        # Shared coverage: only pixels every member draws on can be compared.
        shared = mask.copy()
        for member in members:
            shared = shared * stats[member][1]
        if shared.sum() < 250:
            rejected.append((members, "too little shared coverage"))
            continue

        clean = {
            m: hue(composite(*stats[m]), shared) for m in members
        }
        drift = 0.0
        for member in members:
            for d in DRIFTS:
                moved = hue(composite(*stats[member], d), shared)
                drift = max(drift, float(np.linalg.norm(moved - clean[member])))

        # Per family, NOT per member. Keeping a member because it is far from
        # everything was tried and REFUTED: the runtime lead check uses ONE
        # drift, not SEPARATION x drift, so 11 of the 14 members it would have
        # marked unidentifiable can still be named. The flag was never read by
        # agent/artwork.py at all.
        closest = min(
            float(np.linalg.norm(clean[a] - clean[b]))
            for i, a in enumerate(members)
            for b in members[i + 1 :]
        )
        if drift <= 0 or closest < SEPARATION * drift:
            rejected.append(
                (
                    members,
                    f"closest pair {closest:.1f} apart, drift {drift:.1f}"
                    f" ({closest / drift:.2f}x)" if drift else "no drift",
                )
            )
            continue

        usable.append(
            {
                "members": [
                    {
                        "image": catalogue[m]["image"],
                        "name": catalogue[m]["inGameName"],
                        "hue": [round(float(v), 3) for v in clean[m]],
                    }
                    for m in members
                ],
                "drift": round(drift, 3),
                "closest": round(closest, 3),
            }
        )

    print(f"usable families: {len(usable)}  rejected: {len(rejected)}")
    for family in usable:
        names = ", ".join(m["name"] for m in family["members"])
        print(
            f"   {names}   closest {family['closest']:.1f}"
            f"  drift {family['drift']:.1f}"
            f"  ({family['closest'] / family['drift']:.1f}x)"
        )
    print()
    for members, why in rejected[:10]:
        print(f"   DROPPED {', '.join(catalogue[m]['inGameName'] for m in members)}: {why}")

    Path(argv[3]).write_text(
        json.dumps({"separation": SEPARATION, "families": usable}, indent=1),
        encoding="utf-8",
        newline="",
    )
    print(f"\nwrote {argv[3]}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
