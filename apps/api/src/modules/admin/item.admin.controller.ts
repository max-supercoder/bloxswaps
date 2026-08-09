import { type ItemDetails, Role } from "@bloxswaps/database";
import {
  DaysRangeQueryDto,
  StockHistoryResponseDto,
  UpdateItemManualPriceRequestDto,
  UpdateItemStockLimitRequestDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { ItemService } from "../item/item.service";
import { StatService } from "../stat/stat.service";

@Controller("admin/items")
@Roles(Role.ADMIN)
export class ItemAdminController {
  constructor(
    private readonly itemService: ItemService,
    private readonly statService: StatService,
  ) {}

  @Get(":itemDetailsId/stock-history")
  @SerializeOptions({ type: StockHistoryResponseDto })
  async getItemStockHistory(
    @Param("itemDetailsId") itemDetailsId: ItemDetails["id"],
    @Query(new ValidationPipe({ transform: true })) query: DaysRangeQueryDto,
  ) {
    return await this.statService.getStockHistory(itemDetailsId, query.days);
  }

  @Patch(":itemDetailsId/manual-price")
  async updateItemManualPrice(
    @Param("itemDetailsId") itemDetailsId: ItemDetails["id"],
    @Body(new ValidationPipe()) args: UpdateItemManualPriceRequestDto,
  ) {
    await this.itemService.updateItemManualPrice(
      itemDetailsId,
      args.manualPrice,
    );
  }

  @Patch(":itemDetailsId/stock-limit")
  async updateItemStockLimit(
    @Param("itemDetailsId") itemDetailsId: ItemDetails["id"],
    @Body(new ValidationPipe()) args: UpdateItemStockLimitRequestDto,
  ) {
    await this.itemService.updateItemStockLimit(itemDetailsId, args.stockLimit);
  }
}
