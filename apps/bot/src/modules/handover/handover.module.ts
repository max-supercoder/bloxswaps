import { Module } from "@nestjs/common";
import { BotModule } from "../bot/bot.module";
import { InventoryModule } from "../inventory/inventory.module";
import { WebSocketModule } from "../websocket/websocket.module";
import { HandoverService } from "./handover.service";
import { HandoverRegistryModule } from "./handover-registry.module";

@Module({
  imports: [
    HandoverRegistryModule,
    WebSocketModule,
    BotModule,
    InventoryModule,
  ],
  providers: [HandoverService],
  exports: [HandoverService],
})
export class HandoverModule {}
