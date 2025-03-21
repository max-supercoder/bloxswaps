import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ScrapedPrice } from './interfaces/price.interface';
import { ITEM_ENDPOINT_DETAILS } from 'src/constants/endpoints.constants';
import { PRICE_RANGES } from 'src/constants/price.constants';
import { ItemRarity } from '@bloxswaps/database';
import { Decimal } from '@bloxswaps/database/generated/client/runtime/library';
import * as cheerio from 'cheerio';

@Injectable()
export class ScraperService {
  constructor(private prisma: PrismaService) {}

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

    // Get all prices from items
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
                  .match(/\((.*?)\)/);

                return (match && match[1]) || undefined;
              },
            },
            marketPrice: {
              selector: '.itemvalue',
              value: (el) => Number($(el).text().replaceAll(',', '')) || undefined, // Remove commas then parse to number, sometimes is NaN, in that case make undefined
            },
            year: {
              selector: '.itemorigin',
              value: (el) => {
                const match = $(el)
                  .text()
                  .match(/(\d{4})/);

                return (match && Number(match[1])) || undefined;
              },
            },
          },
        },
      ],
    });

    return prices.map((price) => ({ ...price, rarity, chroma }));
  }

  private getPrices(marketPrice: number) {
    const range = PRICE_RANGES.find(({ min, max }) => marketPrice >= min && marketPrice <= max);
    // Fix prices here to 2 decimal places to avoid Postgres banker's rounding
    return range
      ? {
          buyPrice: new Decimal(marketPrice * range.buyMultiplier).toDP(2),
          sellPrice: new Decimal(marketPrice * range.sellMultiplier).toDP(2),
          marketPrice: new Decimal(marketPrice).toDP(2),
        }
      : undefined;
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async scrapePrices() {
    // Get each page of scraped prices by rarity
    const scrapedPrices = (
      await Promise.all(
        ITEM_ENDPOINT_DETAILS.map((endpointDetails) => this.getScrapedPrices(endpointDetails))
      )
    ).flat();

    // Match items in db with items in page
    await Promise.all(
      scrapedPrices.map(async (scrapedPrice) => {
        const { displayName, marketPrice, type, year, rarity, chroma } = scrapedPrice;

        if (!marketPrice || !displayName) {
          console.log('Could not scrape the price for ' + displayName);
          return;
        }

        try {
          // Get the item from our database with matching details
          const matchingItems = await this.prisma.itemDetails.findMany({
            where: {
              displayName,
              type,
              rarity,
              chroma,
              OR: [
                {
                  year: null,
                },
                { year },
              ],
            },
            include: {
              prices: {
                orderBy: {
                  createdAt: 'desc',
                },
                take: 1,
              },
            },
          });

          // If we can't find an item in our db with matching details, raise an error
          if (!matchingItems.length)
            throw new Error(
              `Could not find matching item details record for scraped price ${JSON.stringify(scrapedPrice)}`
            );
          // If we find multiple items with matching details, raise an error
          else if (matchingItems.length > 1) {
            console.log(matchingItems);
            throw new Error(
              `Found multiple matching item details for scraped price ${JSON.stringify(scrapedPrice)}. These are: ${matchingItems}`
            );
          }

          // Otherwise, get the new proposed prices for this item
          const newPrices = this.getPrices(marketPrice);
          const match = matchingItems[0];
          const matchPrices = match.prices[0];

          // Check if the new price is the same as the most price for the matched item details in the db
          // If it is, add a new price, otherwise just use current price
          if (
            newPrices &&
            (!matchPrices ||
              !matchPrices.marketPrice.equals(newPrices.marketPrice) ||
              !matchPrices.buyPrice.equals(newPrices.buyPrice) ||
              !matchPrices.sellPrice.equals(newPrices.sellPrice))
          ) {
            console.log(
              `Old price: ${JSON.stringify(matchPrices)}, new price: ${JSON.stringify(newPrices)}`
            );
            return await this.prisma.price.create({
              data: {
                itemDetailsId: match.id,
                ...newPrices,
              },
            });
          } else {
            console.log(
              `Price for ${JSON.stringify(scrapedPrice)} has not changed. Not adding new price.`
            );
          }
        } catch (e) {
          console.log(e);
        }
      })
    );
  }
}
