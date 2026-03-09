import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ScraperService } from './scraper.service';

@Module({
  imports: [PrismaModule],
  providers: [ScraperService],
  exports: [ScraperService],
})
export class PriceModule {}
