import { Module } from '@nestjs/common';
import { AffiliateController } from './affiliate.controller';
import { AffiliateService } from './affiliate.service';
import { UserModule } from '../user/user.module';

@Module({
  controllers: [AffiliateController],
  providers: [AffiliateService],
  imports: [UserModule],
})
export class AffiliateModule {}
