"""Build the live reader, or hand back the plain one.

Kept here rather than in the entry point so the decision is version-controlled
and can be read without logging into the host.
"""

from __future__ import annotations

import logging
import os
from pathlib import Path

logger = logging.getLogger(__name__)

# Everything the resolver needs, beside the agent package on the host.
INDEX = "resolver_index.npz"
ICONS = "icon_hashes.npz"
CATALOGUE = "catalogue.json"


def build_reader(root: str | Path, fallback):
    """A ResolvingReader over ``root``, or ``fallback`` if it cannot be built.

    Returns the plain reader on ANY failure - a missing artifact, an unreadable
    index, `RESOLVER=off`. The bot identifying cards slightly worse is a bad
    day; the bot not starting is a worse one, and this is not a change worth
    taking the fleet down for.
    """
    if os.environ.get("RESOLVER", "").lower() in ("off", "0", "false", "no"):
        logger.info("resolver_disabled by RESOLVER env")
        return fallback

    root = Path(root)
    try:
        import numpy as np

        from agent.resolver import vocabulary
        from agent.resolver.index import ResolverIndex
        from agent.resolver.reading_adapter import ResolvingReader

        vocab = vocabulary.load(root / CATALOGUE)
        index = ResolverIndex.load(root / INDEX)

        icon_hashes: dict[str, np.ndarray] = {}
        icons_path = root / ICONS
        if icons_path.exists():
            blob = np.load(icons_path, allow_pickle=True)
            icon_hashes = dict(zip(blob["ids"].tolist(), blob["hashes"]))

        logger.info(
            "resolver_ready strings=%d icons=%d font=%s",
            len(index),
            len(icon_hashes),
            Path(index.spec.font_path).name,
        )
        return ResolvingReader(index, vocab, fallback=fallback, icon_hashes=icon_hashes)
    except Exception as exc:  # noqa: BLE001 - any failure means "use the reader"
        logger.warning("resolver_unavailable falling back to the reader: %s", exc)
        return fallback
