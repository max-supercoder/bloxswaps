import { Controller, Post } from '@nestjs/common';
import { ScraperService } from './scraper.service';
import { Role } from '@bloxswaps/database';
import { Roles } from '../auth/role.decorator';

@Controller('prices')
export class PriceController {
  constructor(private scraperService: ScraperService) {}

  @Post('rescrape')
  @Roles(Role.ADMIN)
  private rescrape() {
    this.scraperService.scrapeAndUpdatePrices();
  }
}
