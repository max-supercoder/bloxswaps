import { Role } from '@bloxswaps/database';
import { Controller, Post } from '@nestjs/common';
import { Roles } from '../auth/role.decorator';
import { ScraperService } from './scraper.service';

@Controller('prices')
export class PriceController {
  constructor(private scraperService: ScraperService) {}

  @Post('rescrape')
  @Roles(Role.ADMIN)
  private rescrape() {
    this.scraperService.scrapeAndUpdatePrices();
  }
}
