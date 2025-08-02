import { Module } from '@nestjs/common';
import { UserModule } from '../user/user.module';
import { UserAdminController } from './user.admin.controller';

@Module({
  imports: [UserModule],
  controllers: [UserAdminController],
})
export class AdminModule {}
