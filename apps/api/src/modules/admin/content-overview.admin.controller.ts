import { Role } from "@bloxswaps/database";
import { ContentOverviewResponseDto } from "@bloxswaps/dto";
import { Controller, Get, SerializeOptions } from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { ContentOverviewService } from "../content/content-overview.service";

@Controller("admin/content/overview")
@Roles(Role.ADMIN, Role.EDITOR)
export class ContentOverviewAdminController {
  constructor(
    private readonly contentOverviewService: ContentOverviewService,
  ) {}

  @Get()
  @SerializeOptions({ type: ContentOverviewResponseDto })
  async getOverview() {
    return await this.contentOverviewService.getOverview();
  }
}
