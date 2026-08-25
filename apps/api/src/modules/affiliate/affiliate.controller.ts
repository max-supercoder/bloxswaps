import type { AuthenticatedUser } from "@api/src/modules/auth/auth.types";
import { CurrentUser } from "@api/src/modules/auth/current-user.decorator";
import {
  AffiliateCodeRequestDto,
  AffiliateCodeResponseDto,
  AffiliateProgressResponseDto,
  AffiliateStatsResponseDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { AffiliateService } from "./affiliate.service";

@Controller("affiliate")
export class AffiliateController {
  constructor(private affiliateService: AffiliateService) {}

  @Get("progress")
  @SerializeOptions({ type: AffiliateProgressResponseDto })
  async getAffiliateProgress(@CurrentUser() user: AuthenticatedUser) {
    return await this.affiliateService.getAffiliateProgress(user.id);
  }

  @Get("stats")
  @SerializeOptions({ type: AffiliateStatsResponseDto })
  async getAffiliateStats(@CurrentUser() user: AuthenticatedUser) {
    return await this.affiliateService.getAffiliateStats(user.id);
  }

  @Post("claim")
  @SerializeOptions({ type: AffiliateStatsResponseDto })
  async claimAffiliateProfit(@CurrentUser() user: AuthenticatedUser) {
    return await this.affiliateService.claimAffiliateProfit(user.id);
  }

  @Get("codes/owned")
  @SerializeOptions({ type: AffiliateCodeResponseDto })
  async getOwnedAffiliateCode(@CurrentUser() user: AuthenticatedUser) {
    return await this.affiliateService.getOwnedAffiliateCode(user.id);
  }

  @Post("codes/owned")
  @SerializeOptions({ type: AffiliateCodeResponseDto })
  async createAffiliateCode(
    @Body(new ValidationPipe()) args: AffiliateCodeRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return await this.affiliateService.createAffiliateCode(user.id, args.code);
  }

  @Get("codes/applied")
  @SerializeOptions({ type: AffiliateCodeResponseDto })
  async getAppliedCode(@CurrentUser() user: AuthenticatedUser) {
    return await this.affiliateService.getAppliedAffiliateCode(user.id);
  }

  @Patch("codes/applied")
  @SerializeOptions({ type: AffiliateCodeResponseDto })
  async applyAffiliateCode(
    @Body(new ValidationPipe()) args: AffiliateCodeRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return await this.affiliateService.applyAffiliateCode(user.id, args.code);
  }
}
