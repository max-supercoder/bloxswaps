import { Role } from "@bloxswaps/database";
import { CreatePriceRequestDto, PriceResponseDto } from "@bloxswaps/dto";
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { PriceService } from "../price/price.service";
import { ScraperService } from "../price/scraper.service";

@Controller("admin/prices")
@Roles(Role.ADMIN)
export class PriceAdminController {
  constructor(
    private readonly scraperService: ScraperService,
    private readonly priceService: PriceService,
  ) {}

  @Post("rescrape")
  @HttpCode(HttpStatus.NO_CONTENT)
  rescrape() {
    void this.scraperService.scrapeAndUpdatePrices();
  }

  @Post()
  @SerializeOptions({ type: PriceResponseDto })
  createPrice(
    @Body(new ValidationPipe({ transform: true }))
    args: CreatePriceRequestDto,
  ) {
    const { itemDetailsId, demand, ...prices } = args;
    return this.priceService.createPrice({
      itemDetailsId,
      demand,
      // Don't clamp, allow admins to set any price manually
      ...prices,
    });
  }
}
