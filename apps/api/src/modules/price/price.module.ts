import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ScraperService } from './scraper.service';

@Module({
  imports: [PrismaModule],
  providers: [ScraperService],
})
export class PriceModule {}
