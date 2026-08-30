"""The agent process: one loop, one emulator, one connection to the API.

The API is the only authority on whether a trade should happen. This module
opens the socket, answers the actions the API sends, keeps the leg those actions
describe, and hands each frame to the trade FSM.

Two API behaviours are easy to get wrong:

- ``send_trade_request`` and ``accept_trade`` carry NO messageId: they are
  fire-and-forget and must not be answered. ``accept_trade`` is not a request
  but the approval the trade FSM is waiting on.
- ``add_items_to_trade`` must be answered inside 5s or the API aborts the trade,
  which is less time than tapping the grid takes - so the reply says what has
  happened so far. Nothing rests on it: the API re-reads the offer at
  ``trade_accept_requested``.
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass

from screen_trader.settlement import SettlementJournal
from screen_trader.actions import ActionError, ActionRequest, dispatch, parse_action
from screen_trader.bus import BotBus, BusError
from screen_trader.clock import Clock, SystemClock
from screen_trader.evidence import Evidence
from screen_trader.lobby_flow import (
    cancel_request,
    detect_lobby,
    detect_request_pending,
    send_trade_request,
)
from screen_trader.state import StateMachine, tick
from screen_trader.trade_flow import detect_trade_window
from screen_trader.trade_window import partner_on_screen, same_player
from screen_trader.trade_driver import TradeDriver
from screen_trader.trade_session import ExpectedItem, TradeSession, TradeState

logger = logging.getLogger(__name__)

# The bot is admitted to bots:live by on_connect and legs are allocated from
# that moment, so connecting before the lobby is on screen books trades against
# a bot still sitting on a loading screen.
LOBBY_WAIT_S = 180.0


@dataclass
class BotIdentity:
    id: str
    name: str
    auth_token: str
    socket_url: str
    link_code: str
    place_id: str


class AgentRunner:
    """Owns the process: the socket, the leg, and the loop."""

    def __init__(
        self,
        identity: BotIdentity,
        driver,
        reader,
        *,
        bus: BotBus | None = None,
        clock: Clock | None = None,
        tab: str = "weapons",
        journal: SettlementJournal | None = None,
    ) -> None:
        self.identity = identity
        self.driver = driver
        self.reader = reader
        # The durable witness that a leg's items moved. Every trade this runner
        # drives gets it, so no commit is ever taken unwitnessed.
        self.journal = journal or SettlementJournal()
        self.clock = clock or SystemClock()
        self.tab = tab
        self.bus = bus or BotBus(
            url=identity.socket_url,
            bot_id=identity.id,
            auth_token=identity.auth_token,
            connect_fn=_websocket_client,
            clock=self.clock,
        )
        self.session: TradeSession | None = None
        self.trade: TradeDriver | None = None
        self.sm = StateMachine()
        self.bot_trade_id: int | None = None
        # Players the API has an approved trade with, by name; nothing on screen
        # says whether whoever opened a window is owed anything. None until the
        # API has said anything - an EMPTY set means "nobody here is owed a
        # trade", and treating None as empty declined a live trade whose leg
        # arrived 1.3s after the window.
        self.expected_traders: frozenset[str] | None = None

    # ----------------------------------------------------------------- actions

    def handlers(self) -> dict:
        return {
            "send_trade_request": self._send_trade_request,
            "add_items_to_trade": self._add_items,
            "accept_trade": self._accept,
            "decline_trade": self._decline,
            "cancel_trade": self._cancel,
            "delete_settlement": self._delete_settlement,
        }

    def _delete_settlement(self, request: ActionRequest) -> dict:
        """Drop a journal entry the backend has finished reconciling.

        The backend is the only party allowed to delete one, which is why this
        exists as an action rather than as a rule the agent applies itself.
        """
        leg = request.data.get("botTradeId")
        if leg is None:
            raise ActionError("delete_settlement needs a botTradeId")
        self.journal.delete(int(leg))
        return {"deleted": int(leg)}

    @staticmethod
    def _expected(items) -> tuple[ExpectedItem, ...]:
        """The wire's item rows as the card reader needs them."""
        return tuple(
            ExpectedItem(
                item["name"],
                int(item.get("quantity", 1)),
                display_name=item.get("displayName") or None,
                rarity=item.get("rarity") or None,
                chroma=bool(item.get("chroma", False)),
                item_details_id=item.get("itemDetailsId") or None,
                image=item.get("image") or None,
                lookalikes=tuple(item.get("lookalikes") or ()),
                category=str(item.get("category", "")),
            )
            for item in items or ()
        )

    def _expect_from(self, request: ActionRequest) -> None:
        """Take what this leg expects from the request, whatever state we are in.

        The API is the only authority on what the user owes and how many items
        the bot does. The item list doubles as a translation table: a card shows
        "Sandy" and 575 items share that display name, so without the candidates
        every deposit reads as missing.
        """
        self.session.user_items = self._expected(request.data.get("userItems"))
        # Absent stays None: a request that does not carry the count has not
        # said the bot owes nothing.
        owed = request.data.get("botItemCount")
        self.session.expected_app_count = None if owed is None else int(owed)
        # Logged because a leg judged against the PREVIOUS leg's items refuses
        # every card in front of it, and only this tells that apart from a
        # matcher fault.
        logger.info(
            "leg_expects user=%s owes=%s",
            [i.in_game_name for i in self.session.user_items],
            self.session.expected_app_count,
        )

    def _send_trade_request(self, request: ActionRequest) -> dict:
        player = str(request.require("playerName"))
        done = {"action": "send_trade_request", "playerName": player}

        live = (
            self.session is not None
            and self.session.target_username == player
            and self.session.state not in (TradeState.DONE, TradeState.ABORTING)
        )
        # Past the asking stage, so the trade is under way: the API keeps
        # re-sending until it sees trade_started, and starting again would throw
        # away a window that is already open. The stale expectations are not
        # worth keeping though - a leg for `Reindeer` was measured being judged
        # against the previous leg's `Stockings` - so they are refreshed.
        if live and self.session.state not in (
            TradeState.IDLE,
            TradeState.REQUESTING,
        ):
            self._expect_from(request)
            return done

        # One screen, one trade. Replacing the session on a request naming a
        # DIFFERENT player made the replacement adopt the FIRST player's open
        # window - measured, an item from one leg tapped into another player's.
        # A leg still only asking has nothing open to lose, so it is replaced.
        if (
            self.session is not None
            and not live
            and self.session.state
            not in (
                TradeState.IDLE,
                TradeState.REQUESTING,
                TradeState.DONE,
                TradeState.ABORTING,
            )
        ):
            raise ActionError(
                f"already trading {self.session.target_username} "
                f"({self.session.state.name}), cannot start {player}"
            )

        frame = self.driver.screenshot()
        window = detect_trade_window(frame)

        # A window already up means an earlier ask landed and was accepted - but
        # only if it is THIS player's. An unreadable header is no evidence either
        # way, so it is not adopted; the API re-sends.
        #
        # Asked BEFORE anything is built, because a refusal that leaves a session
        # and a TradeDriver behind is a hang, not a refusal: IDLE carries no
        # deadline, `state.tick` hands every frame to the driver as soon as one
        # exists, and the only line that clears a session wants DONE or ABORTING.
        if window is not None:
            seen = partner_on_screen(frame, self.reader)
            if not same_player(seen, player):
                raise ActionError(
                    f"the open window is {seen or 'unreadable'}, not {player}"
                )

        if not live:
            self.session = TradeSession(
                target_username=player,
                app_items=(),
                user_items=(),
                bot_trade_id=self.bot_trade_id,
                # trade_started is resolved on the roblox id, and no screen
                # shows one. It comes with the request or nothing can be bound.
                roblox_user_id=str(request.data.get("robloxUserId", "")),
            )
            self._expect_from(request)
            self.trade = TradeDriver(
                self.session,
                clock=self.clock,
                tab=self.tab,
                evidence=Evidence(f"{self.identity.name}-{int(time.time())}"),
                journal=self.journal,
            )

        if window is not None:
            self.session.enter(TradeState.WINDOW_OPEN, self.clock.now())
            return done

        # Re-assert the request rather than sit behind an old one. Withdrawing
        # first is not optional: while a request is out the player's row shows
        # Cancel where Trade would be, so asking again finds no Trade button.
        if detect_request_pending(frame) is not None:
            cancelled = cancel_request(self.driver, clock=self.clock)
            if not cancelled.ok:
                self.session.enter(TradeState.REQUESTING, self.clock.now())
                raise ActionError(
                    f"could not withdraw the outstanding request: {cancelled.detail}"
                )

        result = send_trade_request(self.driver, self.reader, player, clock=self.clock)
        self.session.enter(TradeState.REQUESTING, self.clock.now())
        if not result.ok:
            # Keep the session: the tap may have landed even though the panel
            # could not be read back, and the next retry re-checks the screen.
            raise ActionError(f"could not confirm the request to {player}: {result.detail}")
        return done

    def _add_items(self, request: ActionRequest) -> dict:
        if self.session is None:
            raise ActionError("no trade in progress to add items to")
        items = request.require("items")
        self.session.app_items = tuple(
            ExpectedItem(
                item["name"],
                int(item["quantity"]),
                # The card in the grid shows the display name, never the in-game
                # name the API matches on: Rainbow_K reads "Rainbow", so
                # searching the in-game name scrolls past an item we hold.
                display_name=item.get("displayName") or None,
                rarity=item.get("rarity") or None,
                # A chroma card is the base item plus a rainbow chip and usually
                # carries the base item's display name; most chroma items do not
                # have "chroma" in the name, and guessing gives the wrong item.
                chroma=bool(item.get("chroma", False)),
                item_details_id=item.get("itemDetailsId") or None,
                image=item.get("image") or None,
                lookalikes=tuple(item.get("lookalikes") or ()),
                category=str(item.get("category", "")),
            )
            for item in items
        )
        # Truthfully zero: the grid has not been tapped yet. The count that
        # decides anything is the one read back off the offer at accept time.
        return {
            "action": "add_items_to_trade",
            "itemsAdded": 0,
            "itemsFailed": 0,
            "totalItems": len(self.session.app_items),
        }

    def _accept(self, request: ActionRequest) -> dict:
        if self.session is None:
            raise ActionError("no trade in progress to accept")
        self.session.accept_approved = True
        # Stamped with the leg it was granted for, so a later leg cannot inherit it.
        self.session.approved_for_leg = self.session.bot_trade_id
        return {"action": "accept_trade"}

    def _is_for_this_leg(self, request: ActionRequest) -> bool:
        """Whether a cancel names the leg this bot actually has open.

        Cancelling is bot-scoped - it closes whichever window is on screen - so
        obeying a stale leg id would decline a DIFFERENT user's live trade on
        this same bot. A request naming no leg at all is taken at face value;
        the older callers send none.

        A cancel that arrives BEFORE the leg is bound is kept and honoured the
        moment the session learns it holds that leg, rather than leaving the bot
        in its window until the whole-window cap.
        """
        if self.session is None:
            return False
        named = request.data.get("botTradeId")
        if named is None:
            return True
        if int(named) == int(self.session.bot_trade_id or -1):
            return True
        # Named a leg this session does not hold, which is not the same as named
        # nothing: a new session is seeded with the runner's last remembered id,
        # so having an id does not mean it is THIS leg's. Kept either way - if
        # the session turns out to hold that leg, the cancel was ours all along.
        self.session.cancel_named_leg = int(named)
        return False

    def _decline(self, request: ActionRequest) -> dict:
        if self._is_for_this_leg(request):
            self.session.declined = True
        else:
            logger.info(
                "decline_ignored named=%s open=%s",
                request.data.get("botTradeId"),
                self.session.bot_trade_id if self.session else None,
            )
        return {"action": "decline_trade"}

    def _cancel(self, request: ActionRequest) -> dict:
        started = self.clock.now()
        if self._is_for_this_leg(request):
            self.session.declined = True
        else:
            logger.info(
                "cancel_ignored named=%s open=%s",
                request.data.get("botTradeId"),
                self.session.bot_trade_id if self.session else None,
            )
        return {"action": "cancel_trade", "executionTime": self.clock.now() - started}

    # -------------------------------------------------------------------- loop

    def pump_bus(self) -> None:
        """Answer whatever the API has sent. Never blocks the tick."""
        if not self.bus.connected:
            # The socket drops for reasons unrelated to this bot: an API restart,
            # a tunnel blip, a missed ping. Connecting only at startup left the
            # agent ticking blind and unable to be given a leg. BotBus already
            # backs off, so this is safe to call every tick.
            try:
                self.bus.connect()
                logger.info("bus_reconnected bot=%s", self.identity.id)
            except BusError as exc:
                logger.warning("bus_reconnect_failed reason=%s", exc)
                return

        for frame in self.bus.poll():
            if frame.get("type") == "bot_state_update":
                # Neither the expected traders nor the leg can be read off a
                # screen, and every trade event has to carry the leg.
                names = frame.get("expectedTraders")
                if names is not None:
                    self.expected_traders = frozenset(
                        str(name) for name in names if name
                    )
                    logger.info(
                        "expected_traders n=%d", len(self.expected_traders)
                    )
                reported_leg = frame.get("currentBotTradeId")
                # A null is "this bot holds no leg", which the backend sends
                # routinely - including as the FIRST half of moving from one leg
                # to the next (clear, then set). Letting it overwrite a live
                # session's id lost the very thing every trade event has to
                # carry, so it is remembered for the next session rather than
                # written over the running one.
                if reported_leg is not None or self.session is None:
                    self.bot_trade_id = reported_leg
                if self.session is not None and reported_leg is not None:
                    # A session re-bound to a DIFFERENT leg still holds the last
                    # leg's expectations, and judging this leg's cards against
                    # them refuses every one - measured, a Sandy Gun leg read
                    # against the Sandy Knife it had just traded.
                    if (
                        self.session.bot_trade_id is not None
                        and reported_leg != self.session.bot_trade_id
                    ):
                        logger.info(
                            "leg_rebound from=%s to=%s, dropping the old leg's"
                            " expectations and approval",
                            self.session.bot_trade_id,
                            reported_leg,
                        )
                        # Everything describing the OLD leg goes, above all the
                        # API's yes: permission for one irreversible tap on one
                        # leg's offer, not a standing licence.
                        self.session.user_items = ()
                        self.session.reported_offers = None
                        self.session.reported_partner_accepted = None
                        self.session.accept_approved = False
                        self.session.approved_for_leg = None
                    self.session.bot_trade_id = reported_leg
                    if self.session.cancel_named_leg == reported_leg:
                        # It was cancelled before we knew we had it.
                        logger.info(
                            "cancel_honoured_late leg=%s", reported_leg
                        )
                        self.session.declined = True
                        self.session.cancel_named_leg = None
                continue

            request = parse_action(frame)
            if request is None:
                continue

            outcome = dispatch(request, self.handlers())
            # No messageId means the API is not waiting: send_trade_request and
            # accept_trade are both fire-and-forget.
            if request.message_id:
                try:
                    self.bus.respond(
                        request.message_id,
                        success=outcome.success,
                        data=outcome.data,
                        error=outcome.error,
                    )
                except BusError as exc:
                    # The socket can drop between reading an action and
                    # answering it. The API re-sends; losing the answer is not a
                    # reason to lose the process.
                    logger.warning(
                        "response_not_sent action=%s reason=%s", request.action, exc
                    )
            elif not outcome.success:
                logger.warning(
                    "action_failed_unacked action=%s error=%s",
                    request.action,
                    outcome.error,
                )

    def step(self) -> None:
        self.pump_bus()
        # Once, on the first tick the socket is actually up. The witness of an
        # irreversible move is worth more than one wasted call per tick.
        if not self._settlements_replayed and self.bus.connected:
            self.replay_settlements()
            self._settlements_replayed = True
        result = tick(
            self.driver,
            clock=self.clock,
            sm=self.sm,
            reader=self.reader,
            trade=self.trade,
            rejoin=self._rejoin,
            expected_traders=self.expected_traders,
        )
        for name, data in result.events:
            try:
                self.bus.send(name, data)
            except BusError as exc:
                logger.warning("event_not_sent name=%s reason=%s", name, exc)

        if self.session is not None and self.session.state in (
            TradeState.DONE,
            TradeState.ABORTING,
        ):
            logger.info(
                "trade_finished state=%s reason=%s",
                self.session.state.value,
                self.session.cancel_reason,
            )
            self.session = self.trade = None

    def run(self, *, poll_s: float = 1.0, max_ticks: int | None = None) -> int:
        self.await_lobby()
        # Not fatal. pump_bus retries every tick with the same backoff, so a backend that
        # is down at start is a bot that joins late — where raising here would take out
        # every bot on every host at once the moment the API blinked.
        try:
            self.bus.connect()
            logger.info("bus_connected bot=%s url=%s", self.identity.id, self.bus.url)
        except BusError as exc:
            logger.warning("bus_connect_deferred reason=%s", exc)
        # Not inside the try, and retried by the loop: a restart is exactly when
        # there are entries to replay AND when the API is most likely to be
        # unreachable, so tying the replay to the first connect succeeding is
        # tying it to the case that needs it least.
        self._settlements_replayed = False

        ticks = 0
        while max_ticks is None or ticks < max_ticks:
            started = self.clock.now()
            self.step()
            ticks += 1
            self.clock.sleep(max(0.0, poll_s - (self.clock.now() - started)))
        return 0

    def await_lobby(self) -> None:
        """Hold the socket until the game is actually playable."""
        deadline = self.clock.now() + LOBBY_WAIT_S
        while self.clock.now() < deadline:
            frame = self.driver.screenshot()
            # A trade window counts: it means the client is in the game, and
            # insisting on the lobby would refuse to start a bot that is
            # mid-trade after a restart.
            if detect_lobby(frame) or detect_trade_window(frame) is not None:
                return
            tick(
                self.driver,
                clock=self.clock,
                sm=self.sm,
                reader=self.reader,
                rejoin=self._rejoin,
                expected_traders=self.expected_traders,
            )
            self.clock.sleep(2.0)
        raise RuntimeError("never reached the lobby; not announcing this bot as live")

    def replay_settlements(self) -> int:
        """Hand the backend every witness still on disk, and count them.

        Fire-and-forget, exactly as the lua does it: entries are deleted only
        when the backend says so, so a frame lost in flight is retried by the
        next sweep rather than tracked here.
        """
        sent = 0
        for frame in self.journal.replay():
            corrupt = frame.pop("_corrupt", False)
            try:
                self.bus.send(
                    "settlement_corrupt" if corrupt else "settlement_replay", frame
                )
            except BusError as exc:
                logger.warning("settlement_replay_not_sent reason=%s", exc)
                break
            sent += 1
        if sent:
            logger.info("settlements_replayed n=%d", sent)
        return sent

    def _rejoin(self) -> None:
        from screen_trader.join import launch_mm2

        launch_mm2(
            self.driver.serial,
            link_code=self.identity.link_code,
            place_id=self.identity.place_id,
        )


def _websocket_client(url: str):
    """The raw socket the API speaks. Imported here so tests never need it."""
    import simple_websocket

    return simple_websocket.Client(url)
