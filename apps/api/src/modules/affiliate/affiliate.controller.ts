import { AuthenticatedSession } from "@api/src/common/types/session.types";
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
  Session,
  ValidationPipe,
} from "@nestjs/common";
import { AffiliateService } from "./affiliate.service";

@Controller("affiliate")
export class AffiliateController {
  constructor(private affiliateService: AffiliateService) {}

  @Get("progress")
  @SerializeOptions({ type: AffiliateProgressResponseDto })
  async getAffiliateProgress(@Session() session: AuthenticatedSession) {
    return await this.affiliateService.getAffiliateProgress(session.user.id);
  }

  @Get("stats")
  @SerializeOptions({ type: AffiliateStatsResponseDto })
  async getAffiliateStats(@Session() session: AuthenticatedSession) {
    return await this.affiliateService.getAffiliateStats(session.user.id);
  }

  @Post("claim")
  @SerializeOptions({ type: AffiliateStatsResponseDto })
  async claimAffiliateProfit(@Session() session: AuthenticatedSession) {
    return await this.affiliateService.claimAffiliateProfit(session.user.id);
  }

  @Get("codes/owned")
  @SerializeOptions({ type: AffiliateCodeResponseDto })
  async getOwnedAffiliateCode(@Session() session: AuthenticatedSession) {
    return await this.affiliateService.getOwnedAffiliateCode(session.user.id);
  }

  @Post("codes/owned")
  @SerializeOptions({ type: AffiliateCodeResponseDto })
  async createAffiliateCode(
    @Body(new ValidationPipe()) args: AffiliateCodeRequestDto,
    @Session() session: AuthenticatedSession,
  ) {
    return await this.affiliateService.createAffiliateCode(
      session.user.id,
      args.code,
    );
  }

  @Get("codes/applied")
  @SerializeOptions({ type: AffiliateCodeResponseDto })
  async getAppliedCode(@Session() session: AuthenticatedSession) {
    return await this.affiliateService.getAppliedAffiliateCode(session.user.id);
  }

  @Patch("codes/applied")
  @SerializeOptions({ type: AffiliateCodeResponseDto })
  async applyAffiliateCode(
    @Body(new ValidationPipe()) args: AffiliateCodeRequestDto,
    @Session() session: AuthenticatedSession,
  ) {
    return await this.affiliateService.applyAffiliateCode(
      session.user.id,
      args.code,
    );
  }
}
