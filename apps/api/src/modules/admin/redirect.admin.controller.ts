import { type Redirect, Role } from "@bloxswaps/database";
import { CreateRedirectRequestDto, RedirectResponseDto } from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { RedirectService } from "../content/redirect.service";

@Controller("admin/redirects")
@Roles(Role.ADMIN, Role.EDITOR)
export class RedirectAdminController {
  constructor(private readonly redirectService: RedirectService) {}

  @Get()
  @SerializeOptions({ type: RedirectResponseDto })
  async listRedirects() {
    return await this.redirectService.listRedirects();
  }

  @Post()
  @SerializeOptions({ type: RedirectResponseDto })
  async createRedirect(
    @Body(new ValidationPipe({ transform: true }))
    args: CreateRedirectRequestDto,
  ) {
    return await this.redirectService.createRedirect(args);
  }

  @Delete(":redirectId")
  async deleteRedirect(@Param("redirectId") redirectId: Redirect["id"]) {
    await this.redirectService.deleteRedirect(redirectId);
  }
}
