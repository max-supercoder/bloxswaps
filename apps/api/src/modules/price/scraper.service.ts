import { ITEM_ENDPOINT_DETAILS } from '@api/src/constants/endpoints.constants';
import { PRICE_RANGES } from '@api/src/constants/price.constants';
import { ItemRarity } from '@bloxswaps/database';
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import * as cheerio from 'cheerio';
import Decimal from 'decimal.js';
import { PrismaService } from '../prisma/prisma.service';
import { ScrapedPrice } from './interfaces/price.interface';

@Injectable()
export class ScraperService {
  private readonly logger = new Logger(ScraperService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Fetches and extracts item prices from a given webpage endpoint.
   */
  private async getScrapedPrices({
    endpoint,
    rarity,
    chroma,
  }: {
    endpoint: string;
    rarity?: ItemRarity;
    chroma: boolean;
  }): Promise<ScrapedPrice[]> {
    const $ = await cheerio.fromURL(endpoint);

    const { prices }: { prices: Partial<ScrapedPrice>[] } = $.extract({
      prices: [
        {
          selector: '.itemcell',
          value: {
            displayName: {
              selector: '.itemhead',
              value: (el) =>
                $(el)
                  .text()
                  .replace(/\(.*\)/, '') // Remove type if in brackets
                  .replace(/\d{4}/, '') // Remove year if given
                  .replace(/Chroma\s|(C\.)/, '') // Remove chroma indicators to get just the display name
                  .trim(), // Remove trailing whitespace
            },
            type: {
              selector: '.itemhead',
              value: (el) => {
                const match = $(el)
                  .text()
                  .match(/\((.*?)\)/); // Get type from brackets
                return match ? match[1] : undefined;
              },
            },
            marketPrice: {
              selector: '.itemvalue',
              value: (el) => {
                const price = Number($(el).text().replaceAll(',', '')); // Remove commas then parse to number, is sometimes NaN
                return isNaN(price) ? undefined : price;
              },
            },
            year: {
              selector: '.itemorigin',
              value: (el) => {
                const match = $(el)
                  .text()
                  .match(/(\d{4})/);
                return match ? Number(match[1]) : undefined;
              },
            },
            demand: {
              selector: '.itembody',
              value: (el) => {
                const match = $(el)
                  .text()
                  .match(/Demand - (\d)/);
                return match ? Number(match[1]) : undefined;
              },
            },
          },
        },
      ],
    });

    return prices.map((price) => ({ ...price, rarity, chroma }));
  }

  /**
   * Calculates buy and sell prices based on market price.
   */
  private getPrices(marketPrice: number) {
    const range = PRICE_RANGES.find(({ min, max }) => marketPrice >= min && marketPrice <= max);

    // Do DP conversion here to avoid Postgres Banker's rounding
    return range
      ? {
          buyPrice: new Decimal(marketPrice * range.buyMultiplier).toDP(2),
          sellPrice: new Decimal(marketPrice * range.sellMultiplier).toDP(2),
          marketPrice: new Decimal(marketPrice).toDP(2),
        }
      : undefined;
  }

  /**
   * Fetches matching item details from the database and the associated most recent prices.
   */
  private async getMatchAndPrices(scrapedPrice: ScrapedPrice) {
    const { displayName, type, year, rarity, chroma } = scrapedPrice;

    const matchingItems = await this.prisma.itemDetails.findMany({
      where: {
        displayName,
        type,
        rarity,
        chroma,
        // Year can sometimes be null for items grabbed from the API, so include this in db query
        OR: [{ year: null }, { year }],
      },
      include: {
        prices: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (matchingItems.length === 0) {
      throw new Error(`No matching item details found for: ${JSON.stringify(scrapedPrice)}`);
    }
    if (matchingItems.length > 1) {
      throw new Error(`Multiple matching items found: ${JSON.stringify(matchingItems)}`);
    }

    return { matchingItemDetails: matchingItems[0], mostRecentPrices: matchingItems[0].prices[0] };
  }

  /**
   * Updates database prices based on scraped data.
   */
  private async updateFromScrapedPrice(scrapedPrice: ScrapedPrice) {
    if (!scrapedPrice.marketPrice || !scrapedPrice.displayName) {
      this.logger.log(`Could not scrape price for: ${scrapedPrice.displayName}`);
      return;
    }

    try {
      const { matchingItemDetails, mostRecentPrices } = await this.getMatchAndPrices(scrapedPrice);
      const newPrices = this.getPrices(scrapedPrice.marketPrice);

      // To update the price we must have new prices, and there must be either no existing prices
      // or the existing prices must not be equal to the new prices.
      if (
        newPrices &&
        (!mostRecentPrices ||
          !mostRecentPrices.marketPrice.equals(newPrices.marketPrice) ||
          !mostRecentPrices.buyPrice.equals(newPrices.buyPrice) ||
          !mostRecentPrices.sellPrice.equals(newPrices.sellPrice) ||
          mostRecentPrices.demand != scrapedPrice.demand)
      ) {
        this.logger.log(
          `Updating price for: ${JSON.stringify(scrapedPrice)}
  Old Prices: ${JSON.stringify(mostRecentPrices)}
  Old Demand: ${mostRecentPrices ? mostRecentPrices.demand : 'undefined'}
  New Prices: ${newPrices ? JSON.stringify(newPrices) : 'undefined'}
  New Demand: ${scrapedPrice ? scrapedPrice.demand : 'undefined'}`
        );
        await this.prisma.price.create({
          data: {
            itemDetails: { connect: { id: matchingItemDetails.id } },
            demand: scrapedPrice.demand,
            ...newPrices,
          },
        });
      } else {
        this.logger.log(`Price unchanged for: ${JSON.stringify(scrapedPrice)}.`);
      }
    } catch (error) {
      this.logger.warn(error);
    }
  }

  /**
   * Scrapes and updates prices every day at midnight or if triggered manually
   */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async scrapeAndUpdatePrices() {
    const scrapedPrices = (
      await Promise.all(
        ITEM_ENDPOINT_DETAILS.map((endpointDetails) => this.getScrapedPrices(endpointDetails))
      )
    ).flat();

    await Promise.all(
      scrapedPrices.map((scrapedPrice) => this.updateFromScrapedPrice(scrapedPrice))
    );
  }
}
