import { Role } from '@bloxswaps/database';
import { Controller, Post } from '@nestjs/common';
import { Roles } from '../auth/role.decorator';
import { ScraperService } from '../price/scraper.service';

@Controller('admin/prices')
@Roles(Role.ADMIN)
export class PriceAdminController {
  constructor(private scraperService: ScraperService) {}

  @Post('rescrape')
  private rescrape() {
    this.scraperService.scrapeAndUpdatePrices();
  }
}
