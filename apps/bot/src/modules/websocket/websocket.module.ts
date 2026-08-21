import { forwardRef, Module } from "@nestjs/common";
import { BotModule } from "../bot/bot.module";
import { HandoverRegistryModule } from "../handover/handover-registry.module";
import { InventoryModule } from "../inventory/inventory.module";
import { RobloxModule } from "../roblox/roblox.module";
import { SocialModule } from "../social/social.module";
import { TaskModule } from "../task/task.module";
import { TradeModule } from "../trade/trade.module";
import { UserModule } from "../user/user.module";
import { BotCommunicationManagerService } from "./bot-communication-manager.service";
import { BotStatePublisherService } from "./bot-state-publisher.service";
import { EventManagerService } from "./event-manager.service";
import { GameSessionManagerService } from "./game-session-manager.service";
import { ConnectionHandler } from "./handlers/connection/connection.handler";
import { DisconnectModalHandler } from "./handlers/connection/disconnect-modal.handler";
import { DebugLogHandler } from "./handlers/debug/debug-log.handler";
import { HandlerContext } from "./handlers/handler-context.service";
import { UpdateItemDetailsHandler } from "./handlers/inventory/update-item-details.handler";
import { PlayerJoinedHandler } from "./handlers/player/player-joined.handler";
import { PlayerLeftHandler } from "./handlers/player/player-left.handler";
import { SettlementCorruptHandler } from "./handlers/settlement/settlement-corrupt.handler";
import { SettlementReplayHandler } from "./handlers/settlement/settlement-replay.handler";
import { TradeAcceptRequestedHandler } from "./handlers/trade/trade-accept-requested.handler";
import { TradeCancelledHandler } from "./handlers/trade/trade-cancelled.handler";
import { TradeCompletedHandler } from "./handlers/trade/trade-completed.handler";
import { TradeIdTimeoutHandler } from "./handlers/trade/trade-id-timeout.handler";
import { TradeStartedHandler } from "./handlers/trade/trade-started.handler";
import { TradeUpdatedHandler } from "./handlers/trade/trade-updated.handler";
import { TransferSessionService } from "./transfer-session.service";
import { WebSocketGateway } from "./websocket.gateway";
import { WebSocketManagerService } from "./websocket-manager.service";

@Module({
  imports: [
    forwardRef(() => BotModule),
    forwardRef(() => TradeModule),
    forwardRef(() => InventoryModule),
    UserModule,
    forwardRef(() => SocialModule),
    TaskModule,
    forwardRef(() => RobloxModule),
    HandoverRegistryModule,
  ],
  providers: [
    WebSocketGateway,
    WebSocketManagerService,
    BotCommunicationManagerService,
    GameSessionManagerService,
    TransferSessionService,
    EventManagerService,
    BotStatePublisherService,
    // Handler context (shared deps for all handlers)
    HandlerContext,
    // All handlers
    ConnectionHandler,
    TradeStartedHandler,
    TradeUpdatedHandler,
    TradeAcceptRequestedHandler,
    TradeCompletedHandler,
    TradeCancelledHandler,
    TradeIdTimeoutHandler,
    PlayerJoinedHandler,
    PlayerLeftHandler,
    UpdateItemDetailsHandler,
    DisconnectModalHandler,
    DebugLogHandler,
    SettlementReplayHandler,
    SettlementCorruptHandler,
  ],
  exports: [
    WebSocketManagerService,
    GameSessionManagerService,
    TransferSessionService,
    BotCommunicationManagerService,
  ],
})
export class WebSocketModule {}
