import { /*ClassSerializerInterceptor,*/ Controller, Get, Post, Session /*, UseInterceptors*/ } from '@nestjs/common';
import { AuthenticatedSession } from 'src/common/types/session.types';
import { Public } from '../auth/public.decorator';
import { InventoryItemDto } from './dto/inventory-item.dto';
import { InventoryService } from './inventory.service';

@Controller('inventory')
export class InventoryController {
  constructor(private inventoryService: InventoryService) {}

  @Public()
  @Get()
  async getSiteInventory(): Promise<InventoryItemDto[]> {
    return await this.inventoryService.getSiteInventory();
  }

  @Get('user')
  async getUserInventory(@Session() session: AuthenticatedSession): Promise<InventoryItemDto[]> {
    return await this.inventoryService.getUserInventory(session.user.id);
  }

  @Post('request')
  async makeInventoryRequest(@Session() session: AuthenticatedSession): Promise<{ success: boolean }> {
    return await this.inventoryService.makeInventoryRequest(session.user.id);
  }
} 