import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Cron, CronExpression } from '@nestjs/schedule';
import * as cheerio from 'cheerio';

@Injectable()
export class ScraperService {
  constructor(private prisma: PrismaService) {}

  private getPage() {
    cheerio.
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  scrapePrices() {
    // Get each page of prices
    // Extract prices from each page
    // Match items in db with items in page
    // Check if the price is different from most recent price in db
    // If it is, add a new price - this then becomes the most recent price in the db
    // If it isn't, do nothing
  }
}
