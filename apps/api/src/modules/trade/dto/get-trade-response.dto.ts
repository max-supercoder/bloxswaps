import { Bot, Trade, TradeItem } from '@bloxswaps/database';
import { NotFoundException } from '@nestjs/common';
import { Expose, Type } from 'class-transformer';
import { TradeItemDetailsDto } from './trade-item-details.dto';

// DTO for nested Trade details
class TradeInfo {
    @Expose()
    id: Trade['id'];

    @Expose()
    userId: Trade['userId'];

    @Expose()
    status: Trade['status'];

    @Expose()
    createdAt: Trade['createdAt'];

    @Expose()
    @Type(() => TradeItemDetailsDto)
    items?: TradeItemDetailsDto[];

    constructor(trade: Trade & { items?: TradeItem[] }) {
        this.id = trade.id;
        this.userId = trade.userId;
        this.status = trade.status;
        this.createdAt = trade.createdAt;

        this.items = trade.items?.map(item => {
            const dto = new TradeItemDetailsDto();
            dto.id = item.id;
            dto.quantity = item.quantity;
            dto.tradeId = item.tradeId;
            dto.itemDetailsId = item.itemDetailsId;
            dto.tradeRole = item.tradeRole;

            return dto;
        });
    }
}

// DTO for nested Bot details
class BotInfo {
    @Expose()
    id: Bot['id'];

    @Expose()
    name: Bot['name'];

    @Expose()
    linkCode: Bot['linkCode'];

    @Expose()
    image: Bot['image'];

    // Add other bot properties you want to expose here

    constructor(bot: Pick<Bot, 'id' | 'name' | 'linkCode' | 'image'>) {
        this.id = bot.id;
        this.name = bot.name;
        this.linkCode = bot.linkCode;
        this.image = bot.image;
    }
}

// Main Response DTO with nested objects
export class BaseTradeResponseDto {
    @Expose()
    @Type(() => TradeInfo)
    trade: TradeInfo;

    @Expose()
    @Type(() => BotInfo)
    bot: BotInfo;

    constructor(trade: Trade | null, bot: Pick<Bot, 'id' | 'name' | 'linkCode' | 'image'>) {
        if (!trade) {
            throw new NotFoundException('User has no active trades');
        }


        // Create instances of the nested DTOs
        this.trade = new TradeInfo(trade);
        this.bot = new BotInfo(bot);

    }
} 