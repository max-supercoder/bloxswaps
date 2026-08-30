"""The durable witness that a leg's items moved.

The backend TRUSTS a settled entry and credits the user off it, and never
auto-resolves a pending one. So the two properties worth pinning are that a
pending entry is written before the items can move - hard enough that failing to
write it stops the commit - and that a settled entry is only ever written from
the same evidence as trade_completed.
"""

from __future__ import annotations

import json

import pytest

from screen_trader.settlement import JournalWriteError, SettlementJournal
from screen_trader.trade_session import ExpectedItem, TradeSession


def _session(bot_trade_id: int | None = 77) -> TradeSession:
    session = TradeSession(
        target_username="opbloxbm",
        app_items=(ExpectedItem(in_game_name="Eternal II", quantity=1),),
        user_items=(ExpectedItem(in_game_name="Icebreaker", quantity=2),),
    )
    session.bot_trade_id = bot_trade_id
    session.roblox_user_id = "11547314364"
    return session


def test_a_pending_entry_names_both_sides_of_the_leg(tmp_path) -> None:
    journal = SettlementJournal(tmp_path)
    journal.write_pending(_session())

    entry = json.loads((tmp_path / "77.json").read_text(encoding="utf-8"))
    assert entry["state"] == "pending"
    assert entry["botTradeId"] == 77
    assert entry["username"] == "opbloxbm"
    assert entry["expectedBotItems"] == [{"name": "Eternal II", "quantity": 1}]
    assert entry["expectedUserItems"] == [{"name": "Icebreaker", "quantity": 2}]


def test_a_leg_with_no_id_cannot_be_witnessed_so_it_must_not_commit(tmp_path) -> None:
    """Nothing could reconcile it afterwards, so refusing is the safe half."""
    with pytest.raises(JournalWriteError, match="botTradeId"):
        SettlementJournal(tmp_path).write_pending(_session(bot_trade_id=None))


def test_a_write_that_fails_raises_so_the_caller_can_abort_the_commit(tmp_path) -> None:
    # A file where the directory must go: mkdir fails, so the witness cannot land.
    blocked = tmp_path / "journal"
    blocked.write_text("not a directory", encoding="utf-8")

    with pytest.raises(JournalWriteError):
        SettlementJournal(blocked).write_pending(_session())


def test_marking_settled_never_raises_because_the_items_are_already_gone(
    tmp_path,
) -> None:
    blocked = tmp_path / "journal"
    blocked.write_text("not a directory", encoding="utf-8")

    # No exception: aborting the caller here helps nobody, it only loses the log.
    SettlementJournal(blocked).mark_settled(_session(), [{"name": "Bat", "quantity": 1}])


def test_a_settled_entry_carries_what_the_bot_actually_received(tmp_path) -> None:
    journal = SettlementJournal(tmp_path)
    journal.write_pending(_session())
    journal.mark_settled(_session(), [{"name": "Icebreaker", "quantity": 2}])

    entry = json.loads((tmp_path / "77.json").read_text(encoding="utf-8"))
    assert entry["state"] == "settled"
    assert entry["receivedItems"] == [{"name": "Icebreaker", "quantity": 2}]


def test_replay_sends_a_baseline_only_for_a_pending_entry(tmp_path) -> None:
    """A settled entry is trusted without one; a pending entry is only ever a
    diagnostic, and the backend defaults the field."""
    journal = SettlementJournal(tmp_path)
    journal.write_pending(_session(1))
    journal.write_pending(_session(2))
    journal.mark_settled(_session(2))

    frames = {frame["botTradeId"]: frame for frame in journal.replay()}
    assert "botInventoryBaseline" in frames[1]
    assert "botInventoryBaseline" not in frames[2]
    assert frames[2]["state"] == "settled"


def test_an_unreadable_file_is_reported_not_skipped_and_not_deleted(tmp_path) -> None:
    """It may be the only witness of an irreversible move."""
    (tmp_path / "91.json").write_text("{tor", encoding="utf-8")

    (frame,) = list(SettlementJournal(tmp_path).replay())
    assert frame["_corrupt"] is True
    assert frame["botTradeId"] == 91
    assert (tmp_path / "91.json").exists(), "a corrupt witness must survive being read"


def test_an_entry_in_a_state_nobody_understands_is_corrupt(tmp_path) -> None:
    (tmp_path / "5.json").write_text(
        json.dumps({"botTradeId": 5, "state": "half"}), encoding="utf-8"
    )

    (frame,) = list(SettlementJournal(tmp_path).replay())
    assert frame["_corrupt"] is True
    assert "half" in frame["reason"]


def test_deleting_is_idempotent_because_the_backend_may_retry(tmp_path) -> None:
    journal = SettlementJournal(tmp_path)
    journal.write_pending(_session())

    journal.delete(77)
    journal.delete(77)
    assert not (tmp_path / "77.json").exists()


def test_replay_on_a_directory_that_does_not_exist_is_empty_not_an_error(
    tmp_path,
) -> None:
    assert list(SettlementJournal(tmp_path / "nothing-here").replay()) == []


def test_a_torn_write_never_replaces_a_good_entry(tmp_path) -> None:
    """The write goes to a temp file and is renamed, so a reader never sees half."""
    journal = SettlementJournal(tmp_path)
    journal.write_pending(_session())
    journal.mark_settled(_session())

    assert not list(tmp_path.glob("*.tmp")), "the temp file must not be left behind"
    entry = json.loads((tmp_path / "77.json").read_text(encoding="utf-8"))
    assert entry["state"] == "settled"
