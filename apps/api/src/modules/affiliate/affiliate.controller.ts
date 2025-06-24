import { AuthenticatedSession } from '@api/src/common/types/session.types';
import {
  Body,
  Controller,
  Delete,
  Get,
  Post,
  SerializeOptions,
  Session,
  ValidationPipe,
} from '@nestjs/common';
import { AffiliateService } from './affiliate.service';
import { AffiliateCodeRequestDto, AffiliateCodeResponseDto } from '@bloxswaps/dto';

@Controller('affiliate-codes')
export class AffiliateController {
  constructor(private affiliateService: AffiliateService) {}

  @Get('owned')
  @SerializeOptions({ type: AffiliateCodeResponseDto })
  async getOwnedAffiliateCode(@Session() session: AuthenticatedSession) {
    return await this.affiliateService.getOwnedAffiliateCode(session.user.id);
  }

  @Post('owned')
  @SerializeOptions({ type: AffiliateCodeResponseDto })
  async createAffiliateCode(
    @Body(new ValidationPipe()) args: AffiliateCodeRequestDto,
    @Session() session: AuthenticatedSession
  ) {
    return await this.affiliateService.createAffiliateCode(session.user.id, args.code);
  }

  @Get('applied')
  @SerializeOptions({ type: AffiliateCodeResponseDto })
  async getAppliedCode(@Session() session: AuthenticatedSession) {
    return await this.affiliateService.getAppliedAffiliateCode(session.user.id);
  }

  @Post('applied')
  @SerializeOptions({ type: AffiliateCodeResponseDto })
  async applyAffiliateCode(
    @Body(new ValidationPipe()) args: AffiliateCodeRequestDto,
    @Session() session: AuthenticatedSession
  ) {
    return await this.affiliateService.applyAffiliateCode(session.user.id, args.code);
  }

  @Delete('applied')
  @SerializeOptions({ type: AffiliateCodeResponseDto })
  async clearAppliedAffiliateCode(@Session() session: AuthenticatedSession) {
    return await this.affiliateService.clearAppliedAffiliateCode(session.user.id);
  }
}
