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

# What the last build_reader call decided, so the bot can report it on connect. Degrading is silent
# by design - the bot keeps trading - which is exactly why it has to be visible from off the host:
# a stale or missing index costs item identification, and the only symptom is refused cards.
_status = "unbuilt"


def resolver_status() -> str:
    """``ready:<strings>:<icons>`` or ``degraded:<reason>``."""
    return _status


def build_reader(root: str | Path, fallback):
    """A ResolvingReader over ``root``, or ``fallback`` if it cannot be built.

    Returns the plain reader on ANY failure - a missing artifact, an unreadable
    index, `RESOLVER=off`. The bot identifying cards slightly worse is a bad
    day; the bot not starting is a worse one, and this is not a change worth
    taking the fleet down for.
    """
    global _status
    if os.environ.get("RESOLVER", "").lower() in ("off", "0", "false", "no"):
        logger.info("resolver_disabled by RESOLVER env")
        _status = "degraded:disabled"
        return fallback

    root = Path(root)
    try:
        import numpy as np

        from screen_trader.resolver import vocabulary
        from screen_trader.resolver.index import ResolverIndex
        from screen_trader.resolver.reading_adapter import ResolvingReader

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
        # The vocabulary and the index are loaded from separate artifacts and nothing else
        # compares them: a catalogue re-exported without rebuilding the index knows names the
        # index cannot render, and those items are simply never identified.
        missing = len(vocab.strings) - len(index) if hasattr(vocab, "strings") else 0
        if missing > 0:
            logger.warning("resolver_index_stale names=%d unrendered", missing)
            _status = f"stale:{missing}"
        else:
            _status = f"ready:{len(index)}:{len(icon_hashes)}"
        return ResolvingReader(index, vocab, fallback=fallback, icon_hashes=icon_hashes)
    except Exception as exc:
        logger.warning("resolver_unavailable falling back to the reader: %s", exc)
        _status = f"degraded:{type(exc).__name__}"
        return fallback
