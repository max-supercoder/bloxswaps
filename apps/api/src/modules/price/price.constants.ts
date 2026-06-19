import { PRICE_SPREAD as PRICE_SPREAD_RATE } from "@bloxswaps/common";
import Decimal from "decimal.js";

export const PRICE_SPREAD = new Decimal(PRICE_SPREAD_RATE);
export const MIN_BUY_PRICE = new Decimal(1);
export const MIN_SELL_PRICE = new Decimal(2);
