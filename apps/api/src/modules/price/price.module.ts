import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module";
import { PriceService } from "./price.service";
import { ScraperService } from "./scraper.service";

@Module({
  imports: [PrismaModule],
  providers: [ScraperService, PriceService],
  exports: [ScraperService, PriceService],
})
export class PriceModule {}
