"""The agent process: one loop, one emulator, one connection to the API.

The API is the only authority on whether a trade should happen. This module is
what lets it be: it opens the socket, answers the actions the API sends, keeps
the leg those actions describe, and hands each frame to the trade FSM.

Two API behaviours shape the code and are easy to get wrong:

- ``send_trade_request`` and ``accept_trade`` carry NO messageId. They are
  fire-and-forget, so they must not be answered, and ``accept_trade`` is not a
  request but the approval the trade FSM is waiting on.
- ``add_items_to_trade`` is answered inside 5s or the API aborts the trade.
  Adding items by tapping a grid takes longer than that, so the reply says what
  has happened so far rather than what will happen. Nothing rests on it: the API
  re-reads the offer at ``trade_accept_requested`` and refuses there if it is
  wrong.
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass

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

# The bot is admitted to bots:live by on_connect, and legs are allocated from
# that moment. Sending it before the lobby is on screen books trades against a
# bot that is still on a loading screen.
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
    ) -> None:
        self.identity = identity
        self.driver = driver
        self.reader = reader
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
        # Players the API has an approved trade with, by name. Nothing on screen
        # says whether the person who opened a window is owed anything, so
        # without this the agent can only guess on a timer - and guessing costs
        # either a held leaderboard or a refused trade.
        # None until the API has said anything. An EMPTY set means "nobody here
        # is owed a trade", which is a real answer; None means the question has
        # not been answered, and the two must not be confused - treating None as
        # empty declined a live trade whose leg arrived 1.3s after the window.
        self.expected_traders: frozenset[str] | None = None

    # ----------------------------------------------------------------- actions

    def handlers(self) -> dict:
        return {
            "send_trade_request": self._send_trade_request,
            "add_items_to_trade": self._add_items,
            "accept_trade": self._accept,
            "decline_trade": self._decline,
            "cancel_trade": self._cancel,
        }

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
        the bot does. The item list is a translation table as much as a
        contract: a card shows "Sandy" and 575 items share a display name, so
        without the candidates the bot reports a label the API cannot match to
        an in-game name and every deposit reads as missing.
        """
        self.session.user_items = self._expected(request.data.get("userItems"))
        # Without this the agent waited a fixed grace for add_items_to_trade and
        # gave up 3s before it arrived. Absent stays None: a request that does
        # not carry the count has not said the bot owes nothing.
        owed = request.data.get("botItemCount")
        self.session.expected_app_count = None if owed is None else int(owed)
        # Logged because a leg judged against the PREVIOUS leg's items refuses
        # every card in front of it, and the only way to tell that apart from a
        # matcher fault is to see what the agent was actually asked for.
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
        # Past the asking stage, so the trade is under way. The API keeps
        # re-sending until it sees trade_started, and starting again on one of
        # those would throw away a window that is already open.
        #
        # Returning here used to keep the whole old session, INCLUDING what the
        # user was expected to hand over. Measured live: a leg for `Reindeer`
        # was judged against the previous leg's `Stockings`, because that
        # session was still live and its request was dropped on the floor. The
        # window is worth keeping; the stale expectations are not, and the API
        # is the only authority on them - so they are refreshed either way.
        if live and self.session.state not in (
            TradeState.IDLE,
            TradeState.REQUESTING,
        ):
            self._expect_from(request)
            return done

        # One screen, one trade. A request naming a DIFFERENT player used to
        # replace the session outright, and the replacement then adopted
        # whatever window was on screen - which was still the FIRST player's.
        # Measured live: an item from one leg was tapped into another player's
        # window. Refusing is the honest answer, and the API is the side that
        # decides what happens next; a leg still only asking has nothing open
        # to lose, so it is replaced as before.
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

        # A window already up means an earlier ask landed and was accepted -
        # but only if it is THIS player's window. An unreadable header is no
        # evidence either way, so it is not adopted either: the API re-sends,
        # and by the next one the strip usually reads.
        #
        # Asked BEFORE anything is built, because a refusal that leaves a
        # session and a TradeDriver behind is not a refusal, it is a hang. IDLE
        # carries no deadline, and `state.tick` hands every window, claim and
        # lobby frame straight to the driver as soon as one exists - so the
        # stale-window closer never runs, the anti-AFK respawn never runs, and
        # the only line that clears a session wants DONE or ABORTING, which
        # nothing can now reach.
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
            )

        if window is not None:
            self.session.enter(TradeState.WINDOW_OPEN, self.clock.now())
            return done

        # Re-assert the request rather than sit behind an old one. Withdrawing
        # first is not optional: while a request is out, the player's row shows
        # Cancel where Trade would be, so asking again without cancelling finds
        # no Trade button at all.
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
            # could not be read back, and the next retry re-checks the screen
            # rather than trusting this reading.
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
                # name the API matches on, and for most of the catalogue they
                # differ: Rainbow_K reads "Rainbow". Searching for the in-game
                # name scrolls straight past an item the bot is holding.
                display_name=item.get("displayName") or None,
                rarity=item.get("rarity") or None,
                # A chroma card is the base item plus a rainbow chip and usually
                # carries the base item's display name, so without this the only
                # signal left is the word "chroma" in the name, which most chroma
                # items do not have. Guessing here gives away the wrong item.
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

        Cancelling is bot-scoped: it closes whichever window is on screen. If
        the API's view of which leg that is has gone stale - it was re-bound, or
        cleared and rebuilt - obeying blindly would decline a DIFFERENT user's
        live trade on this same bot. So the leg is checked here, where the
        answer is first-hand, and a cancel naming anything else is ignored.

        A request that names no leg at all is taken at face value: the older
        callers send none, and there is nothing to disagree with.

        A cancel that arrives BEFORE the leg is bound is neither obeyed nor
        thrown away. The id is kept, and honoured the moment the session learns
        it holds that leg - otherwise the API gives up on a leg and the bot sits
        in its window until the whole-window cap, which is the same hostage the
        cap exists to end.
        """
        if self.session is None:
            return False
        named = request.data.get("botTradeId")
        if named is None:
            return True
        if int(named) == int(self.session.bot_trade_id or -1):
            return True
        # Named a leg this session does not hold - which is not the same as
        # named nothing. A new session is seeded with the runner's last
        # remembered id, so "we already have an id" does not mean it is THIS
        # leg's, and the id is kept for either case: unbound, or bound to
        # something stale. If the session later turns out to hold that leg, the
        # cancel was ours all along.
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
            # The socket drops for reasons that have nothing to do with this bot:
            # the API restarts, a tunnel blips, a ping is missed. Connecting once
            # at startup left the agent ticking blind afterwards, unable to be
            # given a leg. BotBus already backs off, so this is safe to call
            # every tick.
            try:
                self.bus.connect()
                logger.info("bus_reconnected bot=%s", self.identity.id)
            except BusError as exc:
                logger.warning("bus_reconnect_failed reason=%s", exc)
                return

        for frame in self.bus.poll():
            if frame.get("type") == "bot_state_update":
                # The leg this bot is locked to. Every trade event has to carry
                # it, and no screen shows it.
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
                # carry, and left the id None so the guard below could never
                # see a change. It is remembered for the next session, not
                # written over the running one.
                if reported_leg is not None or self.session is None:
                    self.bot_trade_id = reported_leg
                if self.session is not None and reported_leg is not None:
                    # A session re-bound to a DIFFERENT leg is holding the last
                    # leg's expectations, and judging this leg's cards against
                    # them refuses every one: measured, a leg for the Sandy Gun
                    # was read against the Sandy Knife it had just traded, and
                    # the matcher correctly said the card was not a Knife.
                    # Nothing but the API can say what the new leg wants, so the
                    # old answer is dropped rather than reused.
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
                        # Everything that described the OLD leg goes: what the
                        # user owed, what was reported, and above all the API's
                        # yes - which is permission for one irreversible tap on
                        # one leg's offer, not a standing licence.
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
            # accept_trade are both fire-and-forget. Answering an id that does
            # not exist is noise the gateway drops anyway.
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
                    # answering it. The API will re-send; losing the answer is
                    # not a reason to lose the process.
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
        self.bus.connect()
        logger.info("bus_connected bot=%s url=%s", self.identity.id, self.bus.url)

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
            # A trade window counts: it means the client is in the game, which is
            # the thing being waited for. Insisting on the lobby specifically
            # would refuse to start a bot that is mid-trade after a restart.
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
