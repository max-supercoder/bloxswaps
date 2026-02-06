import { Controller, Get } from '@nestjs/common';
import { StatService } from './stat.service';

@Controller('stats')
export class StatController {
  constructor(private statService: StatService) {}

  @Get('top-items')
  async getTopItems() {
    return await this.statService.getTopItems();
  }
}
