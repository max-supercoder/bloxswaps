"""Render every catalogue display name into the index the resolver matches against.

    python scripts/build_resolver_index.py <catalogue.json> <out.npz> --font <SourceSansPro-Bold.ttf>

Run this whenever an item is added, and ship the result with catalogue.json.

The two artifacts are loaded separately at runtime and only checked against each
other for COUNT, so a catalogue re-exported without rebuilding this index names
items whose plate has no template: they fall through to plain OCR and the name
gate refuses them, which shows up as a bot that quietly will not trade the new
item. bootstrap reports that as `stale:<n>` on connect.

The font is not optional and not interchangeable. Templates are matched whole
against the plate, so a different face changes every glyph's shape and the
scores stop meaning anything. It is the one Roblox itself draws with, pulled
out of the client APK.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from screen_trader.resolver import vocabulary
from screen_trader.resolver.index import build
from screen_trader.resolver.render import RenderSpec

# Sampled off real plate crops. Changing either changes what every template looks
# like, so an index built with different values cannot be compared with one that
# was not - which is why the spec is written out beside the index and read back.
PLATE_FG = (255, 255, 255)
PLATE_BG = (40, 40, 48)
PLATE_PX = 18


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("catalogue", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument(
        "--font",
        type=Path,
        required=True,
        help="SourceSansPro-Bold.ttf, as extracted from the Roblox client",
    )
    parser.add_argument("--px", type=int, default=PLATE_PX)
    args = parser.parse_args(argv)

    if not args.font.is_file():
        print(f"no font at {args.font}", file=sys.stderr)
        return 2

    vocab = vocabulary.load(args.catalogue)
    spec = RenderSpec(
        font_path=str(args.font.resolve()),
        px=args.px,
        fg=PLATE_FG,
        bg=PLATE_BG,
    )
    index = build(vocab, spec)

    # Every name must render. One that does not is silently unidentifiable forever, and the runtime
    # only sees a count mismatch, so the moment to notice is here.
    missing = set(vocab.strings) - set(index.strings)
    if missing:
        print(
            f"WARNING: {len(missing)} name(s) did not render: "
            f"{', '.join(sorted(missing)[:5])}",
            file=sys.stderr,
        )

    args.out.parent.mkdir(parents=True, exist_ok=True)
    index.save(args.out)
    print(
        f"wrote {args.out} ({len(index)} of {len(vocab.strings)} names) "
        f"and {args.out.with_suffix('.spec.json').name}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
