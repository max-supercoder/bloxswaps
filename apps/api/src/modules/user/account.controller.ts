import { AuthenticatedSession } from "@api/src/common/types/session.types";
import {
  PublicProfileSettingsResponseDto,
  TogglePublicProfileRequestDto,
  UserBalanceResponseDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Get,
  Patch,
  SerializeOptions,
  Session,
  ValidationPipe,
} from "@nestjs/common";
import { UserService } from "./user.service";

@Controller("account")
export class AccountController {
  constructor(private userService: UserService) {}

  @Get("balance")
  @SerializeOptions({ type: UserBalanceResponseDto })
  async getUserSiteBalance(@Session() session: AuthenticatedSession) {
    return {
      siteBalance: await this.userService.getUserSiteBalance(session.user.id),
    };
  }

  @Get("public-profile")
  @SerializeOptions({ type: PublicProfileSettingsResponseDto })
  async getPublicProfileSetting(@Session() session: AuthenticatedSession) {
    return await this.userService.getPublicProfileSettings(session.user.id);
  }

  @Patch("public-profile")
  @SerializeOptions({ type: PublicProfileSettingsResponseDto })
  async togglePublicProfile(
    @Session() session: AuthenticatedSession,
    @Body(ValidationPipe) body: TogglePublicProfileRequestDto,
  ) {
    return await this.userService.togglePublicProfile(
      session.user.id,
      body.publicProfile,
    );
  }
}
