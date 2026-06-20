import { type ItemDetails, Role } from "@bloxswaps/database";
import {
  UpdateItemManualPriceRequestDto,
  UpdateItemStockLimitRequestDto,
} from "@bloxswaps/dto";
import { Body, Controller, Param, Patch, ValidationPipe } from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { ItemService } from "../item/item.service";

@Controller("admin/items")
@Roles(Role.ADMIN)
export class ItemAdminController {
  constructor(private readonly itemService: ItemService) {}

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
