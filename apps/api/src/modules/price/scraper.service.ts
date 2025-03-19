import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ScrapedPrice } from './interfaces/price.interface';
import * as cheerio from 'cheerio';
import { ITEM_ENDPOINTS } from 'src/constants/endpoints.constants';

@Injectable()
export class ScraperService {
  constructor(private prisma: PrismaService) {}

  private async getPageItems(url: string): Promise<ScrapedPrice[]> {
    const $ = await cheerio.fromURL(url);

    // Get all prices from items
    const { prices }: { prices: ScrapedPrice[] } = $.extract({
      prices: [
        {
          selector: '.itemcell',
          value: {
            inGameName: {
              selector: '.itemhead',
              value: (el) =>
                $(el)
                  .text()
                  .replace(/\(.*\)/, '') // Remove type if in brackets
                  .trim(), // Remove trailing whitespace
            },
            itemType: {
              selector: '.itemhead',
              value: (el) => {
                const match = $(el)
                  .text()
                  .match(/\((.*?)\)/);

                return (match && match[1]) ?? undefined;
              },
            },
            marketPrice: {
              selector: '.itemvalue',
              value: (el) => {
                return Number($(el).text().replaceAll(',', '')) || undefined; // Remove commas then parse to number, sometimes is NaN, in that case make undefined
              },
            },
          },
        },
      ],
    });

    return prices;
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async scrapePrices() {
    const scrapedPrices = (
      await Promise.all(ITEM_ENDPOINTS.flatMap((endpoint) => this.getPageItems(endpoint)))
    ).flat();
    console.log(scrapedPrices);
    // Get each page of prices
    // Extract prices from each page
    // Match items in db with items in page
    // Check if the price is different from most recent price in db
    // If it is, add a new price - this then becomes the most recent price in the db
    // If it isn't, do nothing
  }
}
