import { sseKeepalive$ } from "@api/src/constants/sse.constants";
import type { User } from "@bloxswaps/database";
import {
  BotLobbyResponseDto,
  InventoryRequestResponseDto,
  TradeResponseDto,
  UserBalanceResponseDto,
} from "@bloxswaps/dto";
import type { BotLobbyMessage } from "@bloxswaps/pubsub";
import { Injectable, NotFoundException } from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import Decimal from "decimal.js";
import {
  catchError,
  concat,
  defer,
  EMPTY,
  filter,
  from,
  map,
  merge,
  mergeMap,
  type Observable,
} from "rxjs";
import { BotService } from "../bot/bot.service";
import { InventoryService } from "../inventory/inventory.service";
import { TradeService } from "../trade/trade.service";
import { UserService } from "../user/user.service";
import type { RealtimeEvent } from "./realtime-event.interface";

type TradeSource = Awaited<ReturnType<TradeService["getUserTrade"]>>;
type RequestSource = Awaited<
  ReturnType<InventoryService["getUserInventoryRequest"]>
>;

@Injectable()
export class RealtimeService {
  constructor(
    private readonly trade: TradeService,
    private readonly inventory: InventoryService,
    private readonly user: UserService,
    private readonly bot: BotService,
  ) {}

  getRealtimeUpdates(userId: User["id"]): Observable<RealtimeEvent> {
    return concat(
      defer(() => from(this.replayInitialState(userId))).pipe(
        mergeMap((events) => from(events)),
      ),
      merge(
        this.tradeEvents$(userId),
        this.inventoryEvents$(userId),
        this.balanceEvents$(userId),
        this.botLobbyEvents$(),
        sseKeepalive$,
      ),
    );
  }

  private async replayInitialState(
    userId: User["id"],
  ): Promise<RealtimeEvent[]> {
    const [trade, request, lobby] = await Promise.all([
      this.nullIfNotFound(
        this.trade.getUserActiveTrade(userId).then((t) => this.toTradeEvent(t)),
      ),
      this.nullIfNotFound(
        this.inventory
          .findActiveInventoryRequest(userId)
          .then((request) => this.toRequestEvent(request)),
      ),
      // A lobby snapshot failure must not sink the trade/inventory replay with it.
      this.bot.getLobbySnapshot().catch(() => []),
    ]);

    return [
      trade,
      request,
      ...lobby.map((message) => this.toBotLobbyEvent(message)),
    ].filter((event): event is RealtimeEvent => event !== null);
  }

  private async nullIfNotFound<T>(promise: Promise<T>): Promise<T | null> {
    try {
      return await promise;
    } catch (error) {
      if (error instanceof NotFoundException) return null;
      throw error;
    }
  }

  private tradeEvents$(userId: User["id"]): Observable<RealtimeEvent> {
    return this.trade.tradeStatusUpdates$.pipe(
      filter((msg) => msg.userId === userId),
      mergeMap((msg) =>
        from(this.trade.getUserTrade(msg.tradeId, userId)).pipe(
          map((trade) => this.toTradeEvent(trade)),
          catchError(() => EMPTY),
        ),
      ),
    );
  }

  private inventoryEvents$(userId: User["id"]): Observable<RealtimeEvent> {
    return this.inventory.inventoryRequestUpdates$.pipe(
      filter((msg) => msg.userId === userId),
      mergeMap((msg) =>
        from(
          this.inventory.getUserInventoryRequest(msg.requestId, userId),
        ).pipe(
          map((request) => this.toRequestEvent(request)),
          catchError(() => EMPTY),
        ),
      ),
    );
  }

  private balanceEvents$(userId: User["id"]): Observable<RealtimeEvent> {
    return this.user
      .getBalanceUpdates(userId)
      .pipe(map((balance) => this.toBalanceEvent(balance)));
  }

  private botLobbyEvents$(): Observable<RealtimeEvent> {
    return this.bot.lobbyUpdates$.pipe(
      map((message) => this.toBotLobbyEvent(message)),
      catchError(() => EMPTY),
    );
  }

  private toTradeEvent(trade: TradeSource): RealtimeEvent {
    return {
      type: "trade",
      data: plainToInstance(TradeResponseDto, trade, {
        excludeExtraneousValues: true,
      }),
    };
  }

  private toRequestEvent(request: RequestSource): RealtimeEvent {
    return {
      type: "inventory-request",
      data: plainToInstance(InventoryRequestResponseDto, request, {
        excludeExtraneousValues: true,
      }),
    };
  }

  private toBalanceEvent(siteBalance: Decimal): RealtimeEvent {
    return {
      type: "balance",
      data: plainToInstance(
        UserBalanceResponseDto,
        { siteBalance },
        { excludeExtraneousValues: true },
      ),
    };
  }

  private toBotLobbyEvent(message: BotLobbyMessage): RealtimeEvent {
    return {
      type: "bot-lobby",
      data: plainToInstance(BotLobbyResponseDto, message, {
        excludeExtraneousValues: true,
      }),
    };
  }
}
