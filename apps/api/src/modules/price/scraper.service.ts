import { ITEM_ENDPOINT_DETAILS } from "@api/src/constants/endpoints.constants";
import {
  PAGE_SCRAPE_DELAY,
  PAGE_SCRAPE_RETRIES,
  USER_AGENTS,
} from "@api/src/modules/price/scraper.constants";
import { ItemRarity } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import * as cheerio from "cheerio";
import Decimal from "decimal.js";
import { SettingService } from "../setting/setting.service";
import { ScrapedPrice } from "./price.interface";
import { PriceService } from "./price.service";

@Injectable()
export class ScraperService {
  private readonly logger = new Logger(ScraperService.name);

  constructor(
    private prisma: PrismaService,
    private priceService: PriceService,
    private settingService: SettingService,
  ) {}

  private getRandomUserAgent() {
    const index = Math.floor(Math.random() * USER_AGENTS.length);
    return USER_AGENTS[index];
  }

  /**
   * Get dynamically generated cheerio request options. Generated to avoid fingerprint blocking.
   */
  private getCheerioRequestOptions(): cheerio.CheerioRequestOptions {
    return {
      requestOptions: {
        method: "GET",
        maxRedirections: 5,
        throwOnError: true,
        headers: {
          accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "accept-language": "en-US,en;q=0.9",
          connection: "close",
          referer: "https://www.google.com/",
          "user-agent": this.getRandomUserAgent(),
        },
      },
    };
  }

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
    try {
      this.logger.log(`Fetching ${endpoint}`);
      const $ = await cheerio.fromURL(
        endpoint,
        this.getCheerioRequestOptions(),
      );
      this.logger.log(`Fetched ${endpoint} successfully`);

      const { prices }: { prices: Partial<ScrapedPrice>[] } = $.extract({
        prices: [
          {
            selector: ".itemcell",
            value: {
              displayName: {
                selector: ".itemhead",
                value: (el) =>
                  $(el)
                    .text()
                    .replace(/\(.*\)/, "") // Remove type if in brackets
                    .replace(/\d{4}/, "") // Remove year if given
                    .replace(/Chroma\s|(C\.)/, "") // Remove chroma indicators to get just the display name
                    .trim(), // Remove trailing whitespace
              },
              type: {
                selector: ".itemhead",
                value: (el) => {
                  const match = $(el)
                    .text()
                    .match(/\((.*?)\)/); // Get type from brackets
                  return match ? match[1] : undefined;
                },
              },
              marketPrice: {
                selector: ".itemvalue",
                value: (el) => {
                  const price = Number($(el).text().replaceAll(",", "")); // Remove commas then parse to number, is sometimes NaN
                  return Number.isNaN(price) ? undefined : price;
                },
              },
              year: {
                selector: ".itemorigin",
                value: (el) => {
                  const match = $(el)
                    .text()
                    .match(/(\d{4})/);
                  return match ? Number(match[1]) : undefined;
                },
              },
              demand: {
                selector: ".itembody",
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
    } catch (error) {
      this.logger.error(`Error while fetching ${endpoint}\n ${error}`);
      throw error;
    }
  }

  /**
   * Calculates buy and sell prices based on market price using the admin-configured spread, then clamps.
   */
  private async getPrices(marketPrice: number) {
    const spread = await this.settingService.getSetting("price.spread");
    const spreadModifier = new Decimal(spread).div(2);
    const midPrice = new Decimal(marketPrice);
    return this.priceService.clampPrices({
      buyPrice: midPrice.times(new Decimal(1).minus(spreadModifier)),
      sellPrice: midPrice.times(new Decimal(1).plus(spreadModifier)),
      marketPrice: midPrice,
    });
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
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    if (matchingItems.length === 0) {
      throw new Error(
        `No matching item details found for: ${JSON.stringify(scrapedPrice)}`,
      );
    }
    if (matchingItems.length > 1) {
      throw new Error(
        `Multiple matching items found: ${JSON.stringify(matchingItems)}`,
      );
    }

    return {
      matchingItemDetails: matchingItems[0],
      mostRecentPrices: matchingItems[0].prices[0],
    };
  }

  /**
   * Updates database prices based on scraped data.
   */
  private async updateFromScrapedPrice(scrapedPrice: ScrapedPrice) {
    if (!scrapedPrice.marketPrice || !scrapedPrice.displayName) {
      this.logger.log(
        `Could not scrape price for: ${scrapedPrice.displayName}`,
      );
      return;
    }

    try {
      const { matchingItemDetails, mostRecentPrices } =
        await this.getMatchAndPrices(scrapedPrice);

      if (matchingItemDetails.manualPrice) {
        this.logger.log(
          `Skipping price update for manually priced item: ${scrapedPrice.displayName}`,
        );
        return;
      }

      const newPrices = await this.getPrices(scrapedPrice.marketPrice);

      // To update the price we must have new prices, and there must be either no existing prices
      // or the existing prices must not be equal to the new prices.
      if (
        newPrices &&
        (!mostRecentPrices ||
          !mostRecentPrices.marketPrice.equals(newPrices.marketPrice) ||
          !mostRecentPrices.buyPrice.equals(newPrices.buyPrice) ||
          !mostRecentPrices.sellPrice.equals(newPrices.sellPrice) ||
          mostRecentPrices.demand !== scrapedPrice.demand)
      ) {
        this.logger.log(
          `Updating price for: ${JSON.stringify(scrapedPrice)}
  Old Prices: ${JSON.stringify(mostRecentPrices)}
  Old Demand: ${mostRecentPrices ? mostRecentPrices.demand : "undefined"}
  New Prices: ${newPrices ? JSON.stringify(newPrices) : "undefined"}
  New Demand: ${scrapedPrice ? scrapedPrice.demand : "undefined"}`,
        );
        await this.priceService.createPrice({
          itemDetailsId: matchingItemDetails.id,
          demand: scrapedPrice.demand,
          ...newPrices,
        });
      } else {
        this.logger.log(`Price unchanged for: ${JSON.stringify(scrapedPrice)}`);
      }
    } catch (error) {
      this.logger.warn(error.message);
    }
  }

  private async sleep(delay: number) {
    return new Promise((resolve) => setTimeout(resolve, delay));
  }

  /**
   * Run a series of functions with some base delay (and randomness between delays) betweem them, instant retries if they fail.
   * Run the functions in order.
   */
  private async randomSequentialStaggerWithRetries<T>(
    funcs: Array<() => Promise<T>>,
    delay: number,
    retries: number = PAGE_SCRAPE_RETRIES,
  ): Promise<T[]> {
    const results: Array<T> = [];
    for (const fn of funcs) {
      let tries = 0;
      while (tries < retries) {
        try {
          results.push(await fn());
          await this.sleep(delay + ((Math.random() * 2 - 1) * delay) / 4);
          break;
        } catch {
          tries++;
        }
      }
    }
    return results;
  }

  /**
   * Scrapes and updates prices every day at midnight or if triggered manually
   */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async scrapeAndUpdatePrices() {
    const scrapedPrices = (
      await this.randomSequentialStaggerWithRetries(
        ITEM_ENDPOINT_DETAILS.map(
          (endpointDetails) => () => this.getScrapedPrices(endpointDetails),
        ),
        PAGE_SCRAPE_DELAY,
      )
    ).flat();

    await Promise.all(
      scrapedPrices.map((scrapedPrice) =>
        this.updateFromScrapedPrice(scrapedPrice),
      ),
    );
  }
}
