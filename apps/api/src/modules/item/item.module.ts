import { Module } from '@nestjs/common';
import { PubSubModule } from '../pubsub/pubsub.module';
import { ItemController } from './item.controller';
import { ItemService } from './item.service';

@Module({
  controllers: [ItemController],
  providers: [ItemService],
  imports: [PubSubModule],
  exports: [ItemService],
})
export class ItemModule {}
