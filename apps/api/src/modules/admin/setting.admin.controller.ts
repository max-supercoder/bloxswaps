import { Role } from '@bloxswaps/database';
import { UpdateSettingRequestDto } from '@bloxswaps/dto/src/dtos';
import { Body, Controller, Patch, ValidationPipe } from '@nestjs/common';
import { Roles } from '../auth/role.decorator';
import { SettingService } from '../setting/setting.service';

@Controller('admin/settings')
@Roles(Role.ADMIN)
export class SettingAdminController {
  constructor(private settingService: SettingService) {}

  @Patch('update')
  async updateSettings(@Body(new ValidationPipe()) args: UpdateSettingRequestDto) {
    await this.settingService.update(args);
  }
}
