import { AuthenticatedSession } from '@api/src/common/types/session.types';
import { Controller, Get, Post, SerializeOptions, Session } from '@nestjs/common';
import { InventoryRequestResponseDto } from './dto/inventory-request-response.dto';
import { InventoryResponseDto } from './dto/inventory-response.dto';
import { InventoryService } from './inventory.service';

@Controller('inventory')
export class InventoryController {
  constructor(private userInventoryService: InventoryService) {}

  @Post()
  @SerializeOptions({ type: InventoryRequestResponseDto })
  async createInventoryRequest(@Session() session: AuthenticatedSession) {
    return await this.userInventoryService.createInventoryRequest(session.user.id);
  }

  @Get()
  @SerializeOptions({ type: InventoryResponseDto })
  async getUserInventory(@Session() session: AuthenticatedSession) {
    return await this.userInventoryService.getUserInventory(session.user.id);
  }
}
