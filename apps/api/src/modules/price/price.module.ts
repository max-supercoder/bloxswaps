import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ScraperService } from './scraper.service';
import { PriceController } from './price.controller';

@Module({
  imports: [PrismaModule],
  controllers: [PriceController],
  providers: [ScraperService],
})
export class PriceModule {}
