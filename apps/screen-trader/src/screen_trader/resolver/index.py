"""The precomputed artifact: one canvas and one hash per plate string.

Built once and loaded at start. Rendering 710 strings costs seconds, which is
fine offline and not fine inside a trade tick.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from screen_trader.resolver import canvas
from screen_trader.resolver.render import RenderSpec, render
from screen_trader.resolver.vocabulary import Vocabulary

HASH_SIZE = 8


def phash_bits(image: np.ndarray) -> np.ndarray:
    import imagehash
    from PIL import Image

    return imagehash.phash(Image.fromarray(image), hash_size=HASH_SIZE).hash.flatten()


@dataclass
class ResolverIndex:
    strings: tuple[str, ...]
    canvases: np.ndarray  # (N, CANVAS_H, CANVAS_W) uint8
    aspects: np.ndarray  # (N,) float32
    hashes: np.ndarray  # (N, HASH_SIZE**2) bool
    spec: RenderSpec

    def __len__(self) -> int:
        return len(self.strings)

    def add(self, text: str) -> int:
        """Render one more string into the live index and return its position.

        Used when the catalogue grows under a running agent: a new item must be
        matchable on the next frame, not after a rebuild.
        """
        drawn = canvas.normalise(render(text, self.spec))
        if drawn is None:
            raise ValueError(f"{text!r} rendered to no ink")
        self.strings = (*self.strings, text)
        self.canvases = np.concatenate([self.canvases, drawn[None]], axis=0)
        self.aspects = np.concatenate(
            [self.aspects, np.float32([canvas.aspect(drawn) or 0.0])]
        )
        self.hashes = np.concatenate([self.hashes, phash_bits(drawn)[None]], axis=0)
        return len(self.strings) - 1

    def save(self, path: str | Path) -> None:
        path = Path(path)
        np.savez_compressed(
            path,
            strings=np.array(self.strings, dtype=object),
            canvases=self.canvases,
            aspects=self.aspects,
            hashes=self.hashes,
        )
        path.with_suffix(".spec.json").write_text(
            json.dumps(self.spec.__dict__, indent=2), encoding="utf-8"
        )

    @classmethod
    def load(cls, path: str | Path) -> ResolverIndex:
        path = Path(path)
        blob = np.load(path, allow_pickle=True)
        spec = RenderSpec(
            **json.loads(path.with_suffix(".spec.json").read_text(encoding="utf-8"))
        )
        return cls(
            strings=tuple(blob["strings"].tolist()),
            canvases=blob["canvases"],
            aspects=blob["aspects"],
            hashes=blob["hashes"],
            spec=spec,
        )


def build(vocab: Vocabulary, spec: RenderSpec) -> ResolverIndex:
    strings, canvases, aspects, hashes = [], [], [], []
    for text in vocab.strings:
        drawn = canvas.normalise(render(text, spec))
        if drawn is None:
            continue
        strings.append(text)
        canvases.append(drawn)
        aspects.append(canvas.aspect(drawn) or 0.0)
        hashes.append(phash_bits(drawn))
    return ResolverIndex(
        strings=tuple(strings),
        canvases=np.stack(canvases),
        aspects=np.float32(aspects),
        hashes=np.stack(hashes),
        spec=spec,
    )


def ensure(index: ResolverIndex, names) -> list[str]:
    """Render any of ``names`` the index has never seen, and return what was added.

    The catalogue grows without this process restarting. Every leg the API sends
    carries the display name of each item on it, so a name the index does not
    hold is a new catalogue item, and it has to be matchable on the NEXT frame
    rather than after an offline rebuild. Rendering one string costs about 5ms,
    which is affordable inside a tick; rebuilding all 710 is not.
    """
    known = set(index.strings)
    added: list[str] = []
    for name in names:
        if not name or name in known:
            continue
        try:
            index.add(name)
        except ValueError:
            continue
        known.add(name)
        added.append(name)
    return added
