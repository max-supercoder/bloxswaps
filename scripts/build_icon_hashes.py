"""Precompute a phash of every catalogue render, for the shared-name tiebreak.

    python scripts/build_icon_hashes.py <catalogue.json> <out.npz>

Only reachable from a machine that can fetch tr.rbxcdn.com. A render that fails
to fetch is left OUT rather than stored as a blank, because a blank would rank
against real candidates and win ties it should lose.
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import numpy as np  # noqa: E402

from agent.resolver import icons, vocabulary  # noqa: E402


def main(argv: list[str]) -> int:
    vocab = vocabulary.load(argv[1])
    shared = {n for n in vocab.strings if vocab.is_ambiguous(n)}
    wanted = [i for i in vocab.items if i.display_name in shared]
    print(f"catalogue {len(vocab.items)} items; {len(wanted)} sit on a shared name")

    hashes: dict[str, np.ndarray] = {}
    missed: list[str] = []
    for done, item in enumerate(wanted, 1):
        from agent import artwork

        render = artwork.reference(item.image) if item.image else None
        if render is None:
            missed.append(item.in_game_name)
            continue
        hashes[item.item_id] = icons.hash_render(render)
        if done % 100 == 0:
            print(f"  {done}/{len(wanted)} fetched, {len(missed)} missing", flush=True)

    ids = list(hashes)
    np.savez_compressed(
        argv[2],
        ids=np.array(ids, dtype=object),
        hashes=np.stack([hashes[i] for i in ids]) if ids else np.zeros((0, 64), bool),
    )
    print(f"wrote {argv[2]}: {len(ids)} renders hashed, {len(missed)} unfetchable")
    if missed:
        print("  missing:", ", ".join(missed[:20]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
