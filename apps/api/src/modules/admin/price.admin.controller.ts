import { Role } from "@bloxswaps/database";
import { Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { ScraperService } from "../price/scraper.service";

@Controller("admin/prices")
@Roles(Role.ADMIN)
export class PriceAdminController {
  constructor(private readonly scraperService: ScraperService) {}

  @Post("rescrape")
  @HttpCode(HttpStatus.NO_CONTENT)
  async rescrape() {
    await this.scraperService.scrapeAndUpdatePrices();
  }
}
