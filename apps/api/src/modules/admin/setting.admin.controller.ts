import { Role } from '@bloxswaps/database';
import { UpdateSettingRequestDto } from '@bloxswaps/dto';
import { Body, Controller, Patch, ValidationPipe } from '@nestjs/common';
import { Roles } from '../auth/role.decorator';
import { SettingService } from '../setting/setting.service';

@Controller('admin/settings')
@Roles(Role.ADMIN)
export class SettingAdminController {
  constructor(private settingService: SettingService) {}

  @Patch('update')
  async updateSettings(
    @Body(
      // Stop from submitting non-existent settings
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      })
    )
    args: UpdateSettingRequestDto
  ) {
    await this.settingService.update(args);
  }
}
