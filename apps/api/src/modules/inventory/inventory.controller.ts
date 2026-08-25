import type { AuthenticatedUser } from "@api/src/modules/auth/auth.types";
import { CurrentUser } from "@api/src/modules/auth/current-user.decorator";
import { Role } from "@bloxswaps/database";
import {
  InventoryItemDetailsResponseDto,
  InventoryRequestBotResponseDto,
  InventoryRequestResponseDto,
} from "@bloxswaps/dto";
import { Controller, Get, Param, Post, SerializeOptions } from "@nestjs/common";
import { InventoryService } from "./inventory.service";

@Controller("inventory")
export class InventoryController {
  constructor(private userInventoryService: InventoryService) {}

  @Post("request")
  @SerializeOptions({ type: InventoryRequestBotResponseDto })
  async createInventoryRequest(@CurrentUser() user: AuthenticatedUser) {
    return await this.userInventoryService.createInventoryRequest(
      user.id,
      user.roles.includes(Role.ADMIN),
    );
  }

  @Get("request")
  @SerializeOptions({ type: InventoryRequestBotResponseDto })
  async getActiveInventoryRequest(@CurrentUser() user: AuthenticatedUser) {
    return await this.userInventoryService.getActiveInventoryRequest(user.id);
  }

  @Get("request/:requestId")
  @SerializeOptions({ type: InventoryRequestResponseDto })
  async getUserInventoryRequest(
    @Param("requestId") requestId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return await this.userInventoryService.getUserInventoryRequest(
      requestId,
      user.id,
    );
  }

  @Get()
  @SerializeOptions({ type: InventoryItemDetailsResponseDto })
  async getUserInventory(@CurrentUser() user: AuthenticatedUser) {
    return await this.userInventoryService.getUserInventory(user.id);
  }
}
