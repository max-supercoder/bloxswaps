import { PrismaModule } from "@bloxswaps/nest";
import { Module } from "@nestjs/common";
import { PriceService } from "./price.service";
import { ScraperService } from "./scraper.service";

@Module({
  imports: [PrismaModule],
  providers: [ScraperService, PriceService],
  exports: [ScraperService, PriceService],
})
export class PriceModule {}
