"""Durable, on-disk record that a trade's items physically moved.

The Lua executor keeps one of these because it is the only party that witnesses
the move (``settlementJournal.luau``); a screen-reading agent is in exactly the
same position and had none, so a process that died between the commit tap and
``trade_completed`` left a leg IN_PROGRESS that ``player_left`` then cancelled,
with the user's items already gone.

The backend side already exists and is unchanged: ``settlement_replay`` frames
are reconciled by the handler the Lua bots feed, and only the backend ever
deletes an entry (``delete_settlement``).

Written on the HOST rather than on the device. The Lua has no choice - it runs
inside the executor's sandbox - but the agent runs beside the emulator, and a
host file survives an emulator restart, which is one of the ways a leg is lost.

Two states, and the difference decides whether a user is paid:

``pending``   we are about to commit and do not know whether the items moved.
              Never auto-credited; it raises an alert for a human.
``settled``   the trade completed. The backend TRUSTS this and credits the leg,
              so it is written from exactly the evidence, at exactly the moment,
              that ``trade_completed`` is emitted - never earlier, never from a
              weaker signal. The two are the same claim; the journal is the copy
              that survives the process dying.
"""

from __future__ import annotations

import json
import logging
import os
import tempfile
from pathlib import Path
from typing import Any, Iterator

logger = logging.getLogger(__name__)

# One file per leg, named for it, so a replay sweep needs no index.
JOURNAL_DIR_ENV = "SCREEN_TRADER_SETTLEMENTS"
DEFAULT_DIR_NAME = "bloxswaps_settlements"


class JournalWriteError(Exception):
    """The witness could not be written, so the items must not be moved."""


def default_dir(bot_name: str = "") -> Path:
    """Where this bot's witnesses live. One directory PER BOT.

    A host runs one agent per emulator against one shared temp dir, and the
    replay sweep globs the whole directory - so a shared directory means every
    bot replaying every other bot's legs, and a delete_settlement for one bot
    reaching another's file.
    """
    configured = os.environ.get(JOURNAL_DIR_ENV, "").strip()
    root = Path(configured) if configured else Path(tempfile.gettempdir()) / DEFAULT_DIR_NAME
    name = (bot_name or os.environ.get("BLOXSWAPS_BOT_NAME", "")).strip()
    return root / name if name else root


def _items(entries: Any) -> list[dict]:
    """Trade items in the shape TradeItemSchema parses."""
    out: list[dict] = []
    for item in entries or ():
        name = getattr(item, "in_game_name", None) or getattr(item, "name", None)
        if name is None and isinstance(item, dict):
            name = item.get("name") or item.get("inGameName")
        quantity = getattr(item, "quantity", None)
        if quantity is None and isinstance(item, dict):
            quantity = item.get("quantity")
        if not name:
            continue
        out.append({"name": str(name), "quantity": int(quantity or 1)})
    return out


class SettlementJournal:
    def __init__(self, directory: Path | None = None, *, bot_name: str = "") -> None:
        self.directory = Path(directory) if directory else default_dir(bot_name)

    def path_for(self, bot_trade_id: int) -> Path:
        return self.directory / f"{bot_trade_id}.json"

    def write_pending(self, session) -> None:
        """Record the intent to commit. RAISES, so a failure aborts the commit.

        Mirrors the Lua: if we cannot write the witness we must not move the
        items, because nothing would be able to reconcile them afterwards.
        """
        if session.bot_trade_id is None:
            raise JournalWriteError(
                "refusing to commit with no botTradeId - nothing could reconcile it"
            )
        self._write(self._entry(session, state="pending"))

    def mark_settled(self, session, received_items: Any = None) -> None:
        """Record that the items moved. NEVER raises - they are already gone."""
        if session.bot_trade_id is None:
            logger.error("settlement_unwitnessed reason=no_bot_trade_id")
            return
        entry = self._entry(session, state="settled")
        if received_items:
            entry["receivedItems"] = _items(received_items)
        try:
            self._write(entry)
        except Exception as exc:  # noqa: BLE001 - logging is all that is left
            logger.error(
                "settlement_unwitnessed leg=%s reason=%s", session.bot_trade_id, exc
            )

    def delete(self, bot_trade_id: int) -> None:
        """Drop an entry. Only ever called for the backend's delete_settlement."""
        self.path_for(bot_trade_id).unlink(missing_ok=True)

    def replay(self) -> Iterator[dict]:
        """Every entry still on disk, oldest first, in the frame's own shape.

        A file that will not decode is reported rather than skipped or deleted:
        it may be the only witness of an irreversible move.
        """
        if not self.directory.is_dir():
            return
        for path in sorted(self.directory.glob("*.json")):
            try:
                entry = json.loads(path.read_text(encoding="utf-8"))
            except (OSError, ValueError) as exc:
                yield {
                    "_corrupt": True,
                    "file": path.name,
                    "reason": str(exc),
                    "botTradeId": _leading_int(path.stem),
                }
                continue
            if not isinstance(entry, dict) or not isinstance(
                entry.get("botTradeId"), int
            ):
                yield {
                    "_corrupt": True,
                    "file": path.name,
                    "reason": "malformed entry",
                    "botTradeId": _leading_int(path.stem),
                }
                continue
            if entry.get("state") not in ("pending", "settled"):
                yield {
                    "_corrupt": True,
                    "file": path.name,
                    "reason": f"unknown state {entry.get('state')!r}",
                    "botTradeId": entry.get("botTradeId"),
                }
                continue
            yield _replay_frame(entry)

    def _entry(self, session, *, state: str) -> dict:
        return {
            "botTradeId": int(session.bot_trade_id),
            "state": state,
            "userId": str(session.roblox_user_id or ""),
            "username": str(session.target_username or ""),
            "expectedUserItems": _items(session.user_items),
            "expectedBotItems": _items(session.app_items),
            "ts": int(_now()),
        }

    def _write(self, entry: dict) -> None:
        path = self.path_for(entry["botTradeId"])
        try:
            self.directory.mkdir(parents=True, exist_ok=True)
            # Written beside the target and renamed: a torn file is a witness
            # nobody can read, and os.replace is atomic on the same volume.
            tmp = path.with_suffix(".json.tmp")
            tmp.write_text(json.dumps(entry), encoding="utf-8")
            os.replace(tmp, path)
        except OSError as exc:
            raise JournalWriteError(f"{path}: {exc}") from exc


def _leading_int(text: str) -> int | None:
    digits = ""
    for char in text:
        if not char.isdigit():
            break
        digits += char
    return int(digits) if digits else None


def _replay_frame(entry: dict) -> dict:
    """The entry as the backend's SettlementReplaySchema expects it."""
    frame = {
        "state": entry["state"],
        "botTradeId": entry["botTradeId"],
        "userId": entry.get("userId", ""),
        "username": entry.get("username", ""),
        "expectedUserItems": entry.get("expectedUserItems", []),
        "expectedBotItems": entry.get("expectedBotItems", []),
        "ts": entry.get("ts"),
    }
    # A settled entry is trusted without one, so only a pending entry carries it.
    if entry["state"] == "pending":
        frame["botInventoryBaseline"] = entry.get("botInventoryBaseline", [])
    if entry.get("receivedItems"):
        frame["receivedItems"] = entry["receivedItems"]
    return frame


def _now() -> float:
    import time

    return time.time()
