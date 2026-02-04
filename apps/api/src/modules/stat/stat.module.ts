import { Module } from '@nestjs/common';
import { StatSnapshotService } from './stat-snapshot.service';

@Module({
  providers: [StatSnapshotService],
})
export class StatModule {}
