import { Controller, Get, Post, Session } from '@nestjs/common';
import { AuthenticatedSession } from 'src/common/types/session.types';
import { Public } from '../auth/public.decorator';
import { InventoryService } from './inventory.service';

@Controller('inventory')
export class InventoryController {
  constructor(private inventoryService: InventoryService) {}

  @Public()
  @Get()
  async getSiteInventory() {
    return await this.inventoryService.getSiteInventory();
  }

  @Get('user')
  async getUserInventory(@Session() session: AuthenticatedSession) {
    return await this.inventoryService.getUserInventory(session.user.id);
  }

  @Post('request')
  async makeInventoryRequest(@Session() session: AuthenticatedSession) {
    return await this.inventoryService.makeInventoryRequest(session.user.id);
  }
} 