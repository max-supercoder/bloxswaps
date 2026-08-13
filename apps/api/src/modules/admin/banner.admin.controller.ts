import { type Banner, Role } from "@bloxswaps/database";
import {
  BannerResponseDto,
  CreateBannerRequestDto,
  UpdateBannerRequestDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { BannerService } from "../content/banner.service";

@Controller("admin/banners")
@Roles(Role.ADMIN, Role.EDITOR)
export class BannerAdminController {
  constructor(private readonly bannerService: BannerService) {}

  @Get()
  @SerializeOptions({ type: BannerResponseDto })
  listBanners() {
    return this.bannerService.listBanners();
  }

  @Post()
  @SerializeOptions({ type: BannerResponseDto })
  createBanner(
    @Body(new ValidationPipe({ transform: true })) args: CreateBannerRequestDto,
  ) {
    return this.bannerService.createBanner(args);
  }

  @Patch(":bannerId")
  @SerializeOptions({ type: BannerResponseDto })
  updateBanner(
    @Param("bannerId") bannerId: Banner["id"],
    @Body(new ValidationPipe({ transform: true })) args: UpdateBannerRequestDto,
  ) {
    return this.bannerService.updateBanner(bannerId, args);
  }

  @Delete(":bannerId")
  async deleteBanner(@Param("bannerId") bannerId: Banner["id"]) {
    await this.bannerService.deleteBanner(bannerId);
  }
}
