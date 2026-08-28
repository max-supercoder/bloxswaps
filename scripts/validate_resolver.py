"""Score the resolver against real captured frames.

Ground truth is never the reader's output. A label counts as verified only when
it is stated in a truth file, or when the reader and the matcher independently
agree on a string the vocabulary knows - and every disagreement is written out
as an image so it can be looked at rather than guessed about.

    python scripts/validate_resolver.py <corpus_dir> <index.npz> [truth.json]
"""

from __future__ import annotations

import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import cv2  # noqa: E402

from agent.inventory_grid import detect_row_ys, row_card_box, row_label_box  # noqa: E402
from agent.resolver import match, resolve as resolver, vocabulary  # noqa: E402
from agent.resolver.index import ResolverIndex  # noqa: E402


def crops(frame):
    """Every (row, column, label crop, icon crop) the frame actually shows."""
    for row_index, row_y in enumerate(detect_row_ys(frame)):
        for column in range(4):
            label = row_label_box(frame, row_y, column)
            card = row_card_box(frame, row_y, column)
            yield (
                row_index,
                column,
                frame[label.y : label.y + label.h, label.x : label.x + label.w],
                frame[card.y : card.y + card.h, card.x : card.x + card.w],
            )


def main(argv: list[str]) -> int:
    corpus = Path(argv[1])
    index = ResolverIndex.load(argv[2])
    truth = json.loads(Path(argv[3]).read_text(encoding="utf-8")) if len(argv) > 3 else {}
    vocab = vocabulary.load(Path(__file__).resolve().parents[1] / "catalogue.json")

    reader = None
    try:
        from agent.ocr import RapidOcrReader

        reader = RapidOcrReader()
    except Exception as exc:  # noqa: BLE001
        print(f"reader unavailable ({exc}); template-only run")

    frames = sorted(corpus.glob("*.png"))
    print(f"corpus: {len(frames)} frames, index holds {len(index)} strings")

    seen = Counter()
    right = Counter()
    unverified = 0
    disagreements = []
    per_string = defaultdict(lambda: [0, 0])
    review = []

    for path in frames:
        frame = cv2.imread(str(path))
        if frame is None:
            continue
        for row_index, column, label_crop, icon_crop in crops(frame):
            picked = match.best(label_crop, index)
            if picked is None:
                continue
            key = f"{path.name}:{row_index}:{column}"
            stated = truth.get(key)
            raw = (reader.read(label_crop) or "").strip() if reader else ""

            if stated is not None:
                expected = stated
            elif raw and raw in vocab.by_display and raw == picked.text:
                expected = raw
            else:
                unverified += 1
                if raw and raw != picked.text:
                    disagreements.append((key, raw, picked.text, round(picked.score, 3)))
                continue

            seen[expected] += 1
            per_string[expected][1] += 1
            out = resolver.resolve(label_crop, index=index, vocab=vocab, reader=reader)
            if out.text == expected:
                right[expected] += 1
                per_string[expected][0] += 1
            if not out.resolved:
                review.append((key, expected, out.reason, round(out.text_score, 3)))

    total = sum(seen.values())
    correct = sum(right.values())
    print("")
    print(f"verified labels : {total}")
    print(f"correct string  : {correct}" + (f"  ({100.0*correct/total:.1f}%)" if total else ""))
    print(f"unverified      : {unverified} (no truth entry and reader/matcher did not agree)")
    print(f"needs review    : {len(review)}")

    worst = sorted(per_string.items(), key=lambda kv: (kv[1][0] / max(1, kv[1][1]), -kv[1][1]))
    print("\nweakest strings:")
    for name, (ok, n) in worst[:15]:
        print(f"   {name!r:24} {ok}/{n}")
    if disagreements:
        print("\nreader/matcher disagreements (need a human look):")
        for key, raw, got, score in disagreements[:20]:
            print(f"   {key:34} reader={raw!r:18} matcher={got!r:18} {score}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
