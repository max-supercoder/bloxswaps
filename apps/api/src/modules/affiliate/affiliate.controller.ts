import { AuthenticatedSession } from '@api/src/common/types/session.types';
import { Body, Controller, Post, SerializeOptions, Session, ValidationPipe } from '@nestjs/common';
import { AffiliateService } from './affiliate.service';
import { CreateAffiliateCodeRequestDto, AffiliateCodeResponseDto } from '@bloxswaps/dto';

@Controller('affiliate')
export class AffiliateController {
  constructor(private affiliateService: AffiliateService) {}

  @Post('apply-code')
  async applyAffiliateCode() {
    return;
  }

  @Post('create-code')
  @SerializeOptions({ type: AffiliateCodeResponseDto })
  async createAffiliateCode(
    @Body(new ValidationPipe()) args: CreateAffiliateCodeRequestDto,
    @Session() session: AuthenticatedSession
  ) {
    return await this.affiliateService.createAffiliateCode(session.user.id, args.code);
  }
}
