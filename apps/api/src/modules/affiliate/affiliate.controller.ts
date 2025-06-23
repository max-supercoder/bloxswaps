import { AuthenticatedSession } from '@api/src/common/types/session.types';
import { Body, Controller, Post, SerializeOptions, Session, ValidationPipe } from '@nestjs/common';
import { AffiliateService } from './affiliate.service';
import { AffiliateCodeRequestDto, AffiliateCodeResponseDto, UserResponseDto } from '@bloxswaps/dto';

@Controller('affiliate')
export class AffiliateController {
  constructor(private affiliateService: AffiliateService) {}

  @Post('create-code')
  @SerializeOptions({ type: AffiliateCodeResponseDto })
  async createAffiliateCode(
    @Body(new ValidationPipe()) args: AffiliateCodeRequestDto,
    @Session() session: AuthenticatedSession
  ) {
    return await this.affiliateService.createAffiliateCode(session.user.id, args.code);
  }

  @Post('apply-code')
  @SerializeOptions({ type: UserResponseDto })
  async applyAffiliateCode(
    @Body(new ValidationPipe()) args: AffiliateCodeRequestDto,
    @Session() session: AuthenticatedSession
  ) {
    return await this.affiliateService.applyAffiliateCode(session.user.id, args.code);
  }
}
