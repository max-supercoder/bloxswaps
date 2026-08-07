import { Injectable, Logger } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { SettingService } from "../setting/setting.service";
import { SCHEDULED_PUBLISH_CRON } from "./content.constants";
import { PostService } from "./post.service";

@Injectable()
export class PostScheduleService {
  private readonly logger = new Logger(PostScheduleService.name);

  constructor(
    private readonly postService: PostService,
    private readonly settingService: SettingService,
  ) {}

  @Cron(SCHEDULED_PUBLISH_CRON)
  async publishDuePosts() {
    // Switched off in admin settings: due posts stay SCHEDULED for someone to publish by hand.
    if (!(await this.settingService.getSetting("content.autoPublishScheduled")))
      return;

    const count = await this.postService.publishDuePosts();
    if (count > 0) this.logger.log(`Published ${count} scheduled post(s)`);
  }
}
