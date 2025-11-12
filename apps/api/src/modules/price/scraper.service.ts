import { COSMIC_VALUES_API_ENDPOINT, COSMIC_VALUES_REFERER } from '@api/src/constants/endpoints.constants';
import { PRICE_RANGES } from '@api/src/constants/price.constants';
import { ItemRarity } from '@bloxswaps/database';
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import Decimal from 'decimal.js';
import { PrismaService } from '../prisma/prisma.service';
import { ScrapedPrice } from './interfaces/price.interface';

@Injectable()
export class ScraperService {
  private readonly logger = new Logger(ScraperService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Infers item type from name and category
   */
  private inferItemType(name: string, category: string): string | undefined {
    // Check category first
    if (category === 'Pet') return 'Pet';
    if (category === 'Misc') return 'Misc';

    // Extract type from parentheses (same as old scraper)
    const match = name.match(/\((.*?)\)/);

    return match ? match[1] : undefined;
  }

  /**
   * Maps API rarity string to ItemRarity enum
   */
  private mapRarity(rarityString: string): ItemRarity | undefined {
    const upperRarity = rarityString.toUpperCase();
    
    // Check if it's a valid ItemRarity enum value
    if (Object.values(ItemRarity).includes(upperRarity as ItemRarity)) {
      return upperRarity as ItemRarity;
    }

    return undefined;
  }

  /**
   * Fetches and extracts item prices from Cosmic Values API.
   */
  private async getScrapedPrices(): Promise<ScrapedPrice[]> {
    const response = await fetch(COSMIC_VALUES_API_ENDPOINT, {
      headers: {
        'Referer': COSMIC_VALUES_REFERER,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch from Cosmic Values API: ${response.status} ${response.statusText}`);
    }

    const data: CosmicValuesApi.CosmicValuesResponse = await response.json();
    const scrapedPrices: ScrapedPrice[] = [];

    for (const item of data.items) {
      // Skip Set category items and non-tradable items
      if (item.category === 'Set') {
        continue;
      }

      // Map rarity
      const rarity = this.mapRarity(item.rarity);

      // Infer type first (before modifying name)
      const type = this.inferItemType(item.name, item.category);

      // Detect chroma and strip prefix from name
      const isChroma = item.name.startsWith('Chroma ');
      let displayName = isChroma ? item.name.replace(/^Chroma\s+/, '') : item.name;
      
      // Remove type from parentheses
      displayName = displayName.replace(/\(.*\)/, '').trim();

      // Parse market price
      const marketPrice = Number(item.value);
      if (isNaN(marketPrice)) {
        this.logger.warn(`Invalid price for item: ${item.name} (${item.value})`);
        continue;
      }

      // Extract year from origin
      const yearMatch = item.metadata.origin.match(/(\d{4})/);
      const year = yearMatch ? Number(yearMatch[1]) : undefined;

      scrapedPrices.push({
        displayName,
        type,
        marketPrice,
        rarity,
        demand: item.demand,
        chroma: isChroma,
        year,
      });
    }

    return scrapedPrices;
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
    const scrapedPrices = await this.getScrapedPrices();

    await Promise.all(
      scrapedPrices.map((scrapedPrice) => this.updateFromScrapedPrice(scrapedPrice))
    );
  }
}
