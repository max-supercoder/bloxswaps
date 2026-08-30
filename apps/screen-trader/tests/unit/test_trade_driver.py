"""One tick of a trade, and the two taps that must never be confused.

The frames are real captures from live trades between two emulators.

The driver does not decide whether an offer is acceptable — the API does, and
these tests hold it to that: it reports, it waits, and it acts only on an
approval that still describes the screen in front of it.
"""

from __future__ import annotations

import json

import cv2
import pytest

from screen_trader.clock import FakeClock
from screen_trader.trade_driver import UNREADABLE_GRACE_S, TradeDriver
from screen_trader.trade_window import status_line_box
from screen_trader.trade_session import (
    USER_ITEMS_TIMEOUT_S,
    CancelReason,
    ExpectedItem,
    TradeSession,
    TradeState,
)

FRAMES = {
    "ready": "live1.png",
    # A REAL commit frame, kept by the evidence module on the tick the bot was
    # about to tap. probe_confirm1.png was an exploratory capture in which the
    # partner had never accepted, a screen the bot cannot legitimately reach:
    # the API only approves an offer the partner has accepted, and 377 of the
    # 381 recorded commits carry the notice (the four that do not all predate
    # the approval gate).
    "confirm": "commit_partner_accepted800.png",
    "committed": "probe_accepted1.png",
    "empty": "sw/sw_00_start.png",
    "cooldown": "sw/sw_03_ready.png",
    "lobby": "shots/s2_16417.png",
    "claim_single": "shots/give_user_t4.png",
    "pending": "shots/pending_dpi120.png",
}


@pytest.fixture(scope="module")
def frames(pytestconfig):
    root = pytestconfig.rootpath / "tests" / "fixtures" / "live800"
    if not root.is_dir():
        pytest.skip("live 800x450 frames not vendored")
    out = {}
    for name, rel in FRAMES.items():
        path = root / rel.replace("/", "_")
        img = cv2.imread(str(path))
        if img is None:
            pytest.skip(f"missing frame fixture: {path}")
        out[name] = img
    return out


class Recorder:
    """A driver that serves one frame and records taps."""

    def __init__(self, frame):
        self.frame = frame
        self.taps: list[tuple[int, int]] = []

    def screenshot(self):
        return self.frame

    def tap(self, x, y):
        self.taps.append((x, y))


class NullReader:
    """Reads nothing. An occupied slot then has no identity, which the driver
    must treat as an unidentified item rather than an absent one."""

    def read(self, image):
        return ""


class ScriptedReader:
    """Returns label/badge text in call order, as read_offer walks the slots.

    read_offer asks for a label then a badge, per occupied slot, in slot order.
    """

    def __init__(self, *values):
        self.values = list(values)
        self.calls = 0

    def read(self, image):
        value = self.values[self.calls] if self.calls < len(self.values) else ""
        self.calls += 1
        return value


# What the live frames actually hold, in slot order.
READY_BOT = ("Frostflame", "", "Luger", "")
CONFIRM_BOT = ("Harvester", "")

# Where the two buttons sit. They share a box, so which one was tapped is the
# whole difference between committing a trade and calling it off.
CONFIRM_BUTTON = (576, 353)
DECLINE_BUTTON = (577, 413)

FROSTFLAME = ExpectedItem("Frostflame", 1, category="knife")
LUGER = ExpectedItem("Luger", 1, category="gun")
HARVESTER = ExpectedItem("Harvester", 1, category="knife")


def _session(state: TradeState, clock: FakeClock, *, app=(), user=()) -> TradeSession:
    session = TradeSession(
        target_username="opbloxbm",
        app_items=tuple(app),
        user_items=tuple(user),
        # The API binds the leg before any offer is reported; a session without
        # one cannot report at all.
        bot_trade_id=287,
    )
    session.enter(state, clock.now())
    return session


def _ready_session(clock, *, approved: bool = False) -> TradeSession:
    """A leg holding what the live READY frame actually shows."""
    session = _session(TradeState.READY, clock, app=(FROSTFLAME, LUGER))
    # Reaching READY means the window was already filled from the grid.
    session.offered.extend(("Frostflame", "Luger"))
    if approved:
        session.reported_offers = {
            "botItems": [
                {"name": "Frostflame", "quantity": 1, "category": "knife"},
                {"name": "Luger", "quantity": 1, "category": "gun"},
            ],
            "userItems": [],
        }
        # What live1.png shows. The agent taps on the API's approval whatever
        # this says: the partner's accept is reported, not acted on.
        session.reported_partner_accepted = False
        session.accept_approved = True
        # Stamped the way the runner stamps it: an approval is for ONE leg.
        session.approved_for_leg = session.bot_trade_id
    return session


def _step(session, driver, reader, clock):
    return TradeDriver(session, clock=clock).step(driver, reader)


def test_an_unapproved_offer_is_reported_not_accepted(frames) -> None:
    """The first sight of a filled window is a question, never an action."""
    clock = FakeClock()
    driver = Recorder(frames["ready"])
    session = _ready_session(clock)

    out = _step(session, driver, ScriptedReader(*READY_BOT), clock)

    assert driver.taps == []
    assert out.action == "report"
    assert [name for name, _ in out.events] == ["trade_accept_requested"]
    assert session.state is TradeState.READY


def test_the_report_names_items_the_way_the_api_does(frames) -> None:
    """The card reads a display name; the API matches on the in-game name."""
    clock = FakeClock()
    session = _session(
        TradeState.READY,
        clock,
        app=(
            ExpectedItem("Frostflame", 1, display_name="Frostflame", category="knife"),
            ExpectedItem("Luger", 1, display_name="Luger", category="gun"),
        ),
    )
    session.offered.extend(("Frostflame", "Luger"))

    out = _step(session, Recorder(frames["ready"]), ScriptedReader(*READY_BOT), clock)

    (_name, payload), = out.events
    assert payload["tradeItems"]["botItems"] == [
        {"name": "Frostflame", "quantity": 1, "category": "knife"},
        {"name": "Luger", "quantity": 1, "category": "gun"},
    ]


def test_an_item_that_is_not_in_the_leg_is_never_reported_under_a_real_name(frames) -> None:
    """Never bend an unexpected item onto an expected one, and never hand the
    API a name it can match either.

    The raw plate text used to go straight into the `name` field the API matches
    identity on. For 35 of the 152 colliding groups one member's in-game name IS
    the text the card prints - `Santa2017` and `Santa` both read "Santa" - so a
    refusal became a confident wrong identification: the slot held the 2017, the
    matcher declined to name it, "Santa" went out, and the API matched its
    expected `Santa` and accepted. No catalogue name contains a colon.
    """
    clock = FakeClock()
    session = _session(TradeState.READY, clock, app=(HARVESTER,))
    session.offered.append("Harvester")

    out = _step(session, Recorder(frames["ready"]), ScriptedReader(*READY_BOT), clock)

    (_name, payload), = out.events
    reported = [i["name"] for i in payload["tradeItems"]["botItems"]]
    assert reported == ["unidentified:Frostflame", "unidentified:Luger"]
    assert all(":" in name for name in reported), "must not be matchable as an item"
    assert all(i["category"] == "" for i in payload["tradeItems"]["botItems"])


def test_an_approved_offer_taps_accept_once(frames) -> None:
    clock = FakeClock()
    driver = Recorder(frames["ready"])
    session = _ready_session(clock, approved=True)

    out = _step(session, driver, ScriptedReader(*READY_BOT), clock)

    assert out.action == "accept"
    assert len(driver.taps) == 1
    assert out.state is TradeState.ACCEPTED


def test_accepting_is_not_committing(frames) -> None:
    """The dangerous confusion: ACCEPT and ARE YOU SURE share a box."""
    clock = FakeClock()
    session = _ready_session(clock, approved=True)

    out = _step(session, Recorder(frames["ready"]), ScriptedReader(*READY_BOT), clock)

    assert out.state is TradeState.ACCEPTED
    assert out.events == []


def test_an_approval_for_a_different_screen_is_void(frames) -> None:
    """The partner can edit their side until they commit. Re-ask, do not tap."""
    clock = FakeClock()
    driver = Recorder(frames["ready"])
    session = _ready_session(clock, approved=True)
    session.reported_offers = {
        "botItems": [{"name": "Harvester", "quantity": 1, "category": "knife"}],
        "userItems": [],
    }

    out = _step(session, driver, ScriptedReader(*READY_BOT), clock)

    assert driver.taps == []
    assert out.action == "report"
    assert session.accept_approved is False


def test_a_confirm_screen_is_needed_before_committing(frames) -> None:
    """In ACCEPTED, a screen that is not the commit prompt must not be tapped."""
    clock = FakeClock()
    driver = Recorder(frames["ready"])
    session = _session(TradeState.ACCEPTED, clock)

    out = _step(session, driver, NullReader(), clock)

    assert driver.taps == []
    assert session.state is TradeState.ACCEPTED
    assert "expected confirm" in out.detail


def test_confirm_commits_when_the_screen_still_matches(frames) -> None:
    clock = FakeClock()
    driver = Recorder(frames["confirm"])
    session = _session(TradeState.ACCEPTED, clock, app=(HARVESTER,))
    session.reported_offers = {
        "botItems": [{"name": "Harvester", "quantity": 1, "category": "knife"}],
        "userItems": [],
    }
    session.accept_approved = True
    session.approved_for_leg = session.bot_trade_id

    out = _step(session, driver, ScriptedReader(*CONFIRM_BOT), clock)

    assert out.action == "confirm"
    assert len(driver.taps) == 1
    assert out.state is TradeState.CONFIRMING


def test_a_commit_is_refused_when_no_witness_can_be_written(frames, tmp_path) -> None:
    """The commit tap is the moment the items can move.

    Past it, only the journal can tell the backend the move happened - so a
    journal that cannot be written means the leg would strand IN_PROGRESS and be
    cancelled uncredited. Refusing the tap costs one trade; taking it costs the
    user's items.
    """
    from screen_trader.settlement import SettlementJournal

    blocked = tmp_path / "journal"
    blocked.write_text("a file where the directory must go", encoding="utf-8")

    clock = FakeClock()
    driver = Recorder(frames["confirm"])
    session = _session(TradeState.ACCEPTED, clock, app=(HARVESTER,))
    session.reported_offers = {
        "botItems": [{"name": "Harvester", "quantity": 1, "category": "knife"}],
        "userItems": [],
    }
    session.accept_approved = True
    session.approved_for_leg = session.bot_trade_id

    out = TradeDriver(
        session, clock=clock, journal=SettlementJournal(blocked)
    ).step(driver, ScriptedReader(*CONFIRM_BOT))

    assert driver.taps == [], "nothing may be tapped without a witness"
    assert out.state is not TradeState.CONFIRMING
    assert not session.has_committed


def test_a_committed_trade_writes_the_witness_before_it_taps(frames, tmp_path) -> None:
    """Order matters: a witness written after the tap is written after the items
    can already have moved."""
    from screen_trader.settlement import SettlementJournal

    clock = FakeClock()
    driver = Recorder(frames["confirm"])
    session = _session(TradeState.ACCEPTED, clock, app=(HARVESTER,))
    session.reported_offers = {
        "botItems": [{"name": "Harvester", "quantity": 1, "category": "knife"}],
        "userItems": [],
    }
    session.accept_approved = True
    session.approved_for_leg = session.bot_trade_id

    journal = SettlementJournal(tmp_path)
    out = TradeDriver(session, clock=clock, journal=journal).step(
        driver, ScriptedReader(*CONFIRM_BOT)
    )

    assert out.state is TradeState.CONFIRMING
    entry = json.loads(
        (tmp_path / f"{session.bot_trade_id}.json").read_text(encoding="utf-8")
    )
    assert entry["state"] == "pending", "pending until the trade is seen to finish"


def test_it_refuses_to_commit_when_the_offer_changed_since_the_accept(frames) -> None:
    """This tap is final, so a screen that moved since approval ends the trade."""
    clock = FakeClock()
    driver = Recorder(frames["confirm"])
    session = _session(TradeState.ACCEPTED, clock, app=(HARVESTER,))
    session.reported_offers = {
        "botItems": [{"name": "Harvester", "quantity": 1, "category": "knife"}],
        "userItems": [{"name": "Corrupt", "quantity": 1, "category": "knife"}],
    }
    session.accept_approved = True

    out = _step(session, driver, ScriptedReader(*CONFIRM_BOT), clock)

    assert CONFIRM_BUTTON not in driver.taps, (
        "must not commit against an offer nobody approved"
    )
    assert DECLINE_BUTTON in driver.taps, "and must not leave the window open"
    assert session.cancel_reason is CancelReason.BOT_ITEMS_MISMATCHED
    assert any(name == "trade_cancelled" for name, _ in out.events)


def test_it_refuses_to_commit_when_the_partner_is_no_longer_accepted(
    frames,
) -> None:
    """The partner's notice is re-read on the frame the bot commits on.

    The API only ever approves an offer the partner had accepted, but that
    reading is seconds old by the time the tap lands, and the notice is live: a
    partner who takes their acceptance back leaves the window open with the
    strip gone and the offers looking exactly as they did when approved.

    It is worth more than it looks, because the strip does not appear on the
    partner's FIRST tap. MEASURED live: a partner sat on their first tap for six
    seconds and this read False throughout, so the strip being up means they are
    already fully committed and this bot is the one closing the trade.
    """
    clock = FakeClock()
    frame = frames["confirm"].copy()
    # Blank the partner's status strip, leaving everything else untouched.
    box = status_line_box("partner").scaled((frame.shape[1], frame.shape[0]))
    frame[box.y : box.y + box.h, box.x : box.x + box.w] = 0
    driver = Recorder(frame)
    session = _session(TradeState.ACCEPTED, clock, app=(HARVESTER,))
    session.reported_offers = {
        "botItems": [{"name": "Harvester", "quantity": 1, "category": "knife"}],
        "userItems": [],
    }
    session.accept_approved = True
    session.approved_for_leg = session.bot_trade_id

    out = _step(session, driver, ScriptedReader(*CONFIRM_BOT), clock)

    assert CONFIRM_BUTTON not in driver.taps, (
        "must not commit once the partner has backed out"
    )
    assert DECLINE_BUTTON in driver.taps, "and must not leave the window open"
    assert session.cancel_reason is CancelReason.DECLINED_IN_GAME
    assert any(name == "trade_cancelled" for name, _ in out.events)


def test_an_already_committed_window_is_not_tapped_again(frames) -> None:
    """CANCEL sits where ACCEPT was; tapping it would withdraw our commit."""
    clock = FakeClock()
    driver = Recorder(frames["committed"])

    out = _step(_session(TradeState.ACCEPTED, clock), driver, NullReader(), clock)

    assert driver.taps == []
    assert out.state is TradeState.CONFIRMING


def test_a_cooldown_window_is_not_accepted(frames) -> None:
    clock = FakeClock()
    driver = Recorder(frames["cooldown"])

    _step(_ready_session(clock, approved=True), driver, NullReader(), clock)

    assert driver.taps == []


def test_window_closing_before_commit_is_a_cancel(frames) -> None:
    clock = FakeClock()
    session = _session(TradeState.READY, clock)

    out = _step(session, Recorder(frames["lobby"]), NullReader(), clock)

    assert session.state is TradeState.ABORTING
    assert session.cancel_reason is CancelReason.DECLINED_IN_GAME
    assert any(name == "trade_cancelled" for name, _ in out.events)


def test_a_partner_taking_their_time_is_not_treated_as_gone(frames) -> None:
    """A partner still choosing items looks exactly like one who left.

    The game resolves it: it closes the window itself 20-40s after a client
    dies. A timer here would only abort trades that were going to succeed.
    """
    clock = FakeClock()
    session = _ready_session(clock, approved=True)
    clock.sleep(30)

    out = _step(session, Recorder(frames["ready"]), ScriptedReader(*READY_BOT), clock)

    assert out.action == "accept"
    assert session.cancel_reason is None


def test_request_that_stops_pending_without_a_window_is_a_decline(frames) -> None:
    clock = FakeClock()
    session = _session(TradeState.REQUESTING, clock)

    out = _step(session, Recorder(frames["lobby"]), NullReader(), clock)

    assert session.state is TradeState.ABORTING
    assert any(name == "trade_cancelled" for name, _ in out.events)


def test_a_still_pending_request_keeps_waiting(frames) -> None:
    clock = FakeClock()
    session = _session(TradeState.REQUESTING, clock)
    driver = Recorder(frames["pending"])

    out = _step(session, driver, NullReader(), clock)

    assert session.state is TradeState.REQUESTING
    assert driver.taps == []
    assert out.events == []


def test_request_becoming_a_window_advances(frames) -> None:
    clock = FakeClock()
    session = _session(TradeState.REQUESTING, clock)

    driver = Recorder(frames["ready"])
    _step(session, driver, NullReader(), clock)
    assert session.state is TradeState.WINDOW_OPEN

    # trade_started belongs to entering the window, whichever path got there.
    out = _step(session, driver, NullReader(), clock)

    assert any(name == "trade_started" for name, _ in out.events)


def test_an_unreadable_slot_is_an_unidentified_item_not_an_absent_one(frames) -> None:
    """A slot with something in it that cannot be named must stop the trade.

    Nothing is reported and nothing is tapped, so the READY deadline ends it
    rather than an offer being sent up with an item silently missing from it.
    """
    clock = FakeClock()
    session = _ready_session(clock, approved=True)
    driver = Recorder(frames["ready"])

    out = _step(session, driver, NullReader(), clock)

    assert driver.taps == []
    assert out.events == []
    assert "cannot be read" in out.detail


def test_an_unbound_leg_is_not_reported(frames) -> None:
    """The API binds the leg on trade_started and answers with its id in a
    bot_state_update. Reporting before that sends botTradeId: null, which the
    gateway rejects outright — so the offer never gets judged at all."""
    clock = FakeClock()
    session = _ready_session(clock)
    session.bot_trade_id = None
    driver = Recorder(frames["ready"])

    out = _step(session, driver, ScriptedReader(*READY_BOT), clock)

    assert out.events == []
    assert driver.taps == []
    assert "leg to be bound" in out.detail


def test_a_declined_trade_closes_the_window(frames) -> None:
    """The API sends decline_trade and expects the bot to leave. Filing the flag
    and carrying on leaves a window covering the leaderboard the next request
    has to be sent from — seen live, the bot sat in one for ten minutes."""
    clock = FakeClock()
    session = _ready_session(clock)
    session.declined = True
    driver = Recorder(frames["ready"])

    out = _step(session, driver, NullReader(), clock)

    assert len(driver.taps) == 1, "it must actually tap DECLINE"
    assert out.action == "decline"
    assert session.state is TradeState.ABORTING
    assert any(name == "trade_cancelled" for name, _ in out.events)


def test_a_committed_trade_is_never_declined(frames) -> None:
    """Once our commit has landed the items may already have moved. Tapping
    anything then cannot un-move them, and would only strand the payout.

    It must also keep being HANDLED. Returning early on `declined` meant the
    confirming handler was never reached again: no claim, no trade_completed,
    and a session that never cleared. Seen live - the bot repeated "committed,
    too late to leave" every tick while its items had already moved and the leg
    was cancelled underneath it.
    """
    clock = FakeClock()
    session = _session(TradeState.CONFIRMING, clock)
    session.declined = True
    driver = Recorder(frames["confirm"])

    out = _step(session, driver, NullReader(), clock)

    assert driver.taps == [], "a committed trade must not be tapped"
    assert session.state is TradeState.CONFIRMING
    # Reached the confirming handler rather than the decline short-circuit.
    assert "waiting on partner" in out.detail


def test_a_committed_trade_that_the_partner_abandons_is_reported(frames) -> None:
    """Nothing can divert a committed session any more, so the wait is bounded:
    a partner who never commits would otherwise hold the bot for the life of the
    process with the backend hearing nothing."""
    from screen_trader.trade_session import CONFIRM_TIMEOUT_S, MAX_COMMIT_TAPS

    clock = FakeClock()
    session = _session(TradeState.CONFIRMING, clock)
    session.declined = True
    clock.sleep(CONFIRM_TIMEOUT_S + 1)
    driver = Recorder(frames["confirm"])
    trade = TradeDriver(session, clock=clock)

    # ARE YOU SURE is still on screen, so the commit is re-tapped first - a
    # swallowed tap is far likelier than a partner who vanished. Bounded, so it
    # cannot keep pressing a button that moves items.
    outs = []
    for _ in range(MAX_COMMIT_TAPS + 1):
        outs.append(trade.step(driver, NullReader()))
        # Each retry re-enters CONFIRMING, which restarts the session clock.
        clock.sleep(CONFIRM_TIMEOUT_S + 1)

    assert driver.taps.count(CONFIRM_BUTTON) == MAX_COMMIT_TAPS, (
        "retries must be bounded"
    )
    # Giving up is not the same as taking it back. The items may already have
    # moved on the commit tap, so the window is left exactly as it is and the
    # backend is told - a decline here deallocates the leg out from under a
    # trade that may have already paid.
    assert DECLINE_BUTTON not in driver.taps, "a committed window must not be declined"
    assert session.state is TradeState.ABORTING
    assert any(name == "trade_cancelled" for name, _ in outs[-1].events)


def test_a_timed_out_trade_also_closes_its_window(frames) -> None:
    """A window left open blocks the leaderboard, so every later request fails
    to send. The timeout path has to leave the screen as clean as a decline."""
    clock = FakeClock()
    session = _ready_session(clock)
    clock.sleep(USER_ITEMS_TIMEOUT_S + 1)
    driver = Recorder(frames["ready"])

    _step(session, driver, NullReader(), clock)

    assert len(driver.taps) == 1, "it must tap DECLINE, not just give up"
    assert session.state is TradeState.ABORTING
    assert session.cancel_reason is CancelReason.USER_MISSING_ITEMS


def test_the_grid_is_searched_by_display_name_not_in_game_name() -> None:
    """The API addresses items by in-game name; a card only ever shows the
    display name, and for most of the catalogue they differ — Rainbow_K reads
    "Rainbow". Searching for the in-game name scrolls past an item the bot is
    demonstrably holding and calls it missing."""
    from screen_trader.trade_driver import plan_item

    leg = ExpectedItem("Rainbow_K", 2, display_name="Rainbow", category="Knife")

    plan = plan_item(leg)

    assert plan.display_name == "Rainbow"
    assert plan.quantity == 2


def test_an_item_whose_names_match_still_works() -> None:
    """Luger is called Luger either way; the fallback must not break it."""
    from screen_trader.trade_driver import plan_item

    assert plan_item(ExpectedItem("Luger", 1)).display_name == "Luger"


def test_a_slot_nothing_can_identify_is_given_up_on_by_name(frames) -> None:
    """A refusal the agent reached in under a second must not be reported as a
    timeout an hour of bot availability later.

    An unidentified slot goes out under its raw on-card label, which the API has
    no in-game name for, so it can never approve the offer. Left alone the leg
    sits out the 75-90s trade timeout and is recorded as BOT_TIMEOUT - which
    reads as "the user was slow" about a decision the bot already made.
    """
    clock = FakeClock()
    session = _session(TradeState.READY, clock, app=(HARVESTER,))
    session.offered.append("Harvester")
    driver = TradeDriver(session, clock=clock)
    screen = Recorder(frames["ready"])

    # The live READY frame holds Frostflame and Luger; the leg says Harvester,
    # so neither slot resolves.
    first = driver.step(screen, ScriptedReader(*READY_BOT))
    assert first.action != "abort", "a slot mid-animation must be given a moment"

    clock.sleep(UNREADABLE_GRACE_S + 1)
    out = driver.step(screen, ScriptedReader(*READY_BOT))

    assert out.action == "abort"
    (name, payload), = out.events
    assert name == "trade_cancelled"
    assert payload["reason"] == CancelReason.BOT_ITEMS_MISMATCHED.value


def test_a_slot_that_becomes_readable_again_does_not_cancel(frames) -> None:
    """The grace exists for cards still animating in, so a slot that resolves
    on a later frame must reset it rather than carry its stopwatch forward."""
    clock = FakeClock()
    session = _ready_session(clock)
    driver = TradeDriver(session, clock=clock)
    screen = Recorder(frames["ready"])

    # Reads as something the leg does not name, then as what it really holds.
    driver.step(screen, ScriptedReader("Nonsense", "", "Luger", ""))
    clock.sleep(UNREADABLE_GRACE_S - 1)
    driver.step(screen, ScriptedReader(*READY_BOT))
    clock.sleep(UNREADABLE_GRACE_S - 1)
    out = driver.step(screen, ScriptedReader(*READY_BOT))

    assert out.action != "abort"
