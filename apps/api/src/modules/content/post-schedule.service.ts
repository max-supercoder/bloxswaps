import { Injectable, Logger } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { SCHEDULED_PUBLISH_CRON } from "./content.constants";
import { PostService } from "./post.service";

@Injectable()
export class PostScheduleService {
  private readonly logger = new Logger(PostScheduleService.name);

  constructor(private readonly postService: PostService) {}

  @Cron(SCHEDULED_PUBLISH_CRON)
  async publishDuePosts() {
    const count = await this.postService.publishDuePosts();
    if (count > 0) this.logger.log(`Published ${count} scheduled post(s)`);
  }
}
