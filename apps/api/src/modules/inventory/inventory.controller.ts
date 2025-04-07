import { Controller, Get, Post, SerializeOptions, Session } from '@nestjs/common';
import { AuthenticatedSession } from 'src/common/types/session.types';
import { InventoryResponseDto } from './dto/inventory-response.dto';
import { InventoryService } from './inventory.service';

@Controller('inventory')
export class InventoryController {
  constructor(private userInventoryService: InventoryService) {}

  @Post()
  async createInventoryRequest(@Session() session: AuthenticatedSession) {
    await this.userInventoryService.createInventoryRequest(session.user.id);
  }

  @Get()
  @SerializeOptions({ type: InventoryResponseDto })
  async getUserInventory(@Session() session: AuthenticatedSession) {
    return await this.userInventoryService.getUserInventory(session.user.id);
  }
}
