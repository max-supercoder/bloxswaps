import { PrismaModule } from "@bloxswaps/nest";
import { Module } from "@nestjs/common";
import { SettingModule } from "../setting/setting.module";
import { PriceService } from "./price.service";
import { ScraperService } from "./scraper.service";

@Module({
  imports: [PrismaModule, SettingModule],
  providers: [ScraperService, PriceService],
  exports: [ScraperService, PriceService],
})
export class PriceModule {}
