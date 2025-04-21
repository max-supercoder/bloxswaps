import { Controller, Get, Post, SerializeOptions, Session } from '@nestjs/common';
import { AuthenticatedSession } from 'src/common/types/session.types';
import { InventoryService } from './inventory.service';
import { InventoryRequestResponseDto, InventoryResponseDto } from '@bloxswaps/dto';

@Controller('inventory')
export class InventoryController {
  constructor(private userInventoryService: InventoryService) {}

  @Post('request')
  async createInventoryRequest(@Session() session: AuthenticatedSession) {
    await this.userInventoryService.createInventoryRequest(session.user.id);
  }

  @Get('request')
  @SerializeOptions({ type: InventoryRequestResponseDto })
  async getActiveInventoryRequest(@Session() session: AuthenticatedSession) {
    return await this.userInventoryService.getActiveInventoryRequest(session.user.id);
  }

  @Get()
  @SerializeOptions({ type: InventoryResponseDto })
  async getUserInventory(@Session() session: AuthenticatedSession) {
    return await this.userInventoryService.getUserInventory(session.user.id);
  }
}
