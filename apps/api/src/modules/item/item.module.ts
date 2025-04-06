import { Module } from '@nestjs/common';
import { ItemsController } from './item.controller';
import { ItemsService } from './item.service';
import { UserInventoryService } from './user-inventory.service';
import { UserInventoryController } from './user-inventory.controller';

@Module({
  controllers: [ItemsController, UserInventoryController],
  providers: [ItemsService, UserInventoryService],
})
export class ItemsModule {}
