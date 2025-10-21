import { Module } from '@nestjs/common';
import { UserModule } from '../user/user.module';
import { UserAdminController } from './user.admin.controller';
import { PriceModule } from '../price/price.module';
import { PriceAdminController } from './price.admin.controller';

@Module({
  imports: [UserModule, PriceModule],
  controllers: [UserAdminController, PriceAdminController],
})
export class AdminModule {}
