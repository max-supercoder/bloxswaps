import type {
  Bot,
  BotHandover,
  BotTradeStatus,
  BotTransfer,
} from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import { TRANSFER_SETTLE_TIMEOUT_MS } from "../../constants/handover.constants";
import { Resolvable } from "../websocket/resolvable";
import type { TradeItem } from "../websocket/schemas";

/**
 * One in-flight inter-bot transfer, indexed by BOTH participants. Both clients report the same
 * in-game trade as their own `trade_started` with the other as counterparty, so the two directions
 * have to land on one object — otherwise each side resolves a different row and the outgoing bot's
 * offer is verified against nothing.
 */
export interface TransferSession {
  transferId: BotTransfer["id"];
  handoverId: BotHandover["id"];
  fromBotId: Bot["id"];
  toBotId: Bot["id"];
  items: TradeItem[];
  itemsAdded: boolean;
  acceptedBots: Set<Bot["id"]>;
  settled: Resolvable<BotTradeStatus>;
}

@Injectable()
export class HandoverRegistryService {
  private readonly byTransfer = new Map<BotTransfer["id"], TransferSession>();
  private readonly byBot = new Map<Bot["id"], TransferSession>();

  open(
    session: Pick<
      TransferSession,
      "transferId" | "handoverId" | "fromBotId" | "toBotId" | "items"
    >,
  ): TransferSession {
    if (this.byBot.has(session.fromBotId) || this.byBot.has(session.toBotId))
      throw new Error(
        `Bot ${session.fromBotId} or ${session.toBotId} is already in a transfer`,
      );

    const opened: TransferSession = {
      ...session,
      itemsAdded: false,
      acceptedBots: new Set(),
      settled: new Resolvable<BotTradeStatus>(
        TRANSFER_SETTLE_TIMEOUT_MS,
        `transfer-${session.transferId}`,
      ),
    };
    this.byTransfer.set(opened.transferId, opened);
    this.byBot.set(opened.fromBotId, opened);
    this.byBot.set(opened.toBotId, opened);
    return opened;
  }

  get(transferId: BotTransfer["id"]): TransferSession | undefined {
    return this.byTransfer.get(transferId);
  }

  getByBot(botId: Bot["id"]): TransferSession | undefined {
    return this.byBot.get(botId);
  }

  // The counterparty a bot's client reports is a roblox id, and Bot.id is that same roblox id.
  getByCounterparty(
    botId: Bot["id"],
    counterpartyId: Bot["id"],
  ): TransferSession | undefined {
    const session = this.byBot.get(botId);
    if (!session) return undefined;
    const other =
      session.fromBotId === botId ? session.toBotId : session.fromBotId;
    return other === counterpartyId ? session : undefined;
  }

  close(transferId: BotTransfer["id"]): void {
    const session = this.byTransfer.get(transferId);
    if (!session) return;

    session.settled.destroy();
    this.byTransfer.delete(transferId);
    this.byBot.delete(session.fromBotId);
    this.byBot.delete(session.toBotId);
  }
}
