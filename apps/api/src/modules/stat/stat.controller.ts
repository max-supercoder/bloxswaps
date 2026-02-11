import { HomepageStatsResponseDto, ItemDetailsResponseDto } from '@bloxswaps/dto';
import { Controller, Get, SerializeOptions } from '@nestjs/common';
import { StatService } from './stat.service';

@Controller('stats')
export class StatController {
  constructor(private statService: StatService) {}

  @Get('top-items')
  @SerializeOptions({ type: ItemDetailsResponseDto })
  async getTopItems() {
    return await this.statService.getTopItems();
  }

  @Get('homepage')
  @SerializeOptions({ type: HomepageStatsResponseDto })
  async getHomepageStats() {
    return await this.statService.getHomePageStats();
  }
}
