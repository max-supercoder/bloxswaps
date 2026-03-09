import { Module } from '@nestjs/common';
import { ItemModule } from '../item/item.module';
import { StatSnapshotService } from './stat-snapshot.service';
import { StatService } from './stat.service';
import { StatController } from './stat.controller';

@Module({
  controllers: [StatController],
  providers: [StatSnapshotService, StatService],
  imports: [ItemModule],
})
export class StatModule {}
