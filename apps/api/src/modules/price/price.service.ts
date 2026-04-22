import {
  MIN_BUY_PRICE,
  MIN_SELL_PRICE,
} from "@api/src/modules/price/price.constants";
import { Prisma } from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import Decimal from "decimal.js";
import { PrismaService } from "../prisma/prisma.service";
import { Prices } from "./price.interface";

@Injectable()
export class PriceService {
  constructor(private readonly prisma: PrismaService) {}

  clampPrices(prices: Prices): Prices {
    return {
      buyPrice: Decimal.max(prices.buyPrice.toDP(2), MIN_BUY_PRICE),
      sellPrice: Decimal.max(prices.sellPrice.toDP(2), MIN_SELL_PRICE),
      marketPrice: prices.marketPrice.toDP(2),
    };
  }

  async createPrice(data: Prisma.PriceUncheckedCreateInput) {
    return this.prisma.price.create({ data });
  }
}
