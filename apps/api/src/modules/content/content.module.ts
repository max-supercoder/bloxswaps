import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { SettingModule } from "../setting/setting.module";
import { AuthorService } from "./author.service";
import { BannerService } from "./banner.service";
import { CategoryService } from "./category.service";
import { ContentConsumer } from "./content.consumer";
import { ContentController } from "./content.controller";
import { ContentOverviewService } from "./content-overview.service";
import { ContentRevalidateService } from "./content-revalidate.service";
import { DeeplService } from "./deepl.service";
import { MediaService } from "./media.service";
import { PageService } from "./page.service";
import { PostService } from "./post.service";
import { PostScheduleService } from "./post-schedule.service";
import { RedirectService } from "./redirect.service";
import { TagService } from "./tag.service";
import { TranslationService } from "./translation.service";

@Module({
  imports: [
    ConfigModule,
    SettingModule,
    // Publishing fans out to 20 DeepL translations, which runs on the queue rather than in the
    // editor's request.
    BullModule.registerQueue({ name: "content" }),
  ],
  controllers: [ContentController],
  providers: [
    PostService,
    PageService,
    CategoryService,
    AuthorService,
    RedirectService,
    PostScheduleService,
    ContentRevalidateService,
    ContentOverviewService,
    TagService,
    BannerService,
    ContentConsumer,
    DeeplService,
    TranslationService,
    MediaService,
  ],
  exports: [
    PostService,
    PageService,
    CategoryService,
    AuthorService,
    RedirectService,
    TranslationService,
    ContentOverviewService,
    TagService,
    BannerService,
    MediaService,
  ],
})
export class ContentModule {}
