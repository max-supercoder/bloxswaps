import { DataCache } from '@api/src/common/utils/data-cache';
import { ItemDetails } from '@bloxswaps/database';
import { Injectable } from '@nestjs/common';
import { ItemService } from '../item/item.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class StatService {
  private TOP_ITEMS_COUNT = 30;
  private DAY_MS = 24 * 60 * 60 * 1000;
  private topItemIdsCache = new DataCache<ItemDetails['id'][]>(
    async () => this.getTopItemIds(),
    this.DAY_MS,
    true
  );

  constructor(private prisma: PrismaService, private itemService: ItemService) {}

  /**
   * Get the top traded item ids
   */
  private async getTopItemIds() {
    const rows = await this.prisma.$queryRaw<{ item_details_id: string }[]>`
        SELECT 
            ti.item_details_id
        FROM trade_item ti
        JOIN bot_trade bt ON bt.id = ti.bot_trade_id
        WHERE bt.status = 'COMPLETED'
        GROUP BY ti.item_details_id
        ORDER BY SUM(ti.quantity) DESC
        LIMIT ${this.TOP_ITEMS_COUNT};
    `;

    return rows.map((r) => r.item_details_id);
  }

  /**
   * Get the top traded items with their prices
   */
  async getTopItems() {
    const topItemIds = await this.topItemIdsCache.get();
    return await this.itemService.getItemsWithPricesByIds(topItemIds);
  }
}
