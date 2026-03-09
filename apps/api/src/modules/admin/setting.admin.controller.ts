import { Role } from "@bloxswaps/database";
import { SettingRequestResponseDto } from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Get,
  Patch,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { SettingService } from "../setting/setting.service";

@Controller("admin/settings")
@Roles(Role.ADMIN)
export class SettingAdminController {
  constructor(private settingService: SettingService) {}

  @Get()
  @SerializeOptions({ type: SettingRequestResponseDto })
  async getSettings() {
    return await this.settingService.getSettings();
  }

  @Patch()
  async updateSettings(
    @Body(
      // Stop from submitting non-existent settings
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    )
    args: SettingRequestResponseDto,
  ) {
    await this.settingService.updateSettings(args);
  }
}
