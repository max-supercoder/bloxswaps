import { Role } from "@bloxswaps/database";
import { UpdateItemManualPriceRequestDto } from "@bloxswaps/dto";
import { Body, Controller, Param, Patch, ValidationPipe } from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { ItemService } from "../item/item.service";

@Controller("admin/items")
@Roles(Role.ADMIN)
export class ItemAdminController {
  constructor(private readonly itemService: ItemService) {}

  @Patch(":itemDetailsId/manual-price")
  updateItemManualPrice(
    @Param("itemDetailsId") itemDetailsId: string,
    @Body(new ValidationPipe()) args: UpdateItemManualPriceRequestDto,
  ) {
    this.itemService.updateItemManualPrice(itemDetailsId, args.manualPrice);
  }
}
