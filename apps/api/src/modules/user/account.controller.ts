import type { AuthenticatedUser } from "@api/src/modules/auth/auth.types";
import { CurrentUser } from "@api/src/modules/auth/current-user.decorator";
import {
  OwnProfileResponseDto,
  PublicProfileResponseDto,
  UpdatePublicProfileRequestDto,
  UserBalanceResponseDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Get,
  Patch,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { UserService } from "./user.service";

@Controller("account")
export class AccountController {
  constructor(private userService: UserService) {}

  @Get("balance")
  @SerializeOptions({ type: UserBalanceResponseDto })
  async getUserSiteBalance(@CurrentUser() user: AuthenticatedUser) {
    return {
      siteBalance: await this.userService.getUserSiteBalance(user.id),
    };
  }

  @Get("profile/public")
  @SerializeOptions({ type: PublicProfileResponseDto })
  async getPublicProfileSetting(@CurrentUser() user: AuthenticatedUser) {
    return await this.userService.getPublicProfileSettings(user.id);
  }

  @Patch("profile/public")
  @SerializeOptions({ type: PublicProfileResponseDto })
  async updatePublicProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body(ValidationPipe) body: UpdatePublicProfileRequestDto,
  ) {
    return await this.userService.updatePublicProfile(
      user.id,
      body.publicProfile,
    );
  }

  @Get("profile")
  @SerializeOptions({ type: OwnProfileResponseDto })
  async getOwnProfile(@CurrentUser() user: AuthenticatedUser) {
    return await this.userService.getOwnProfileData(user.id);
  }
}
