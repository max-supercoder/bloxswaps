import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { SettingModule } from "../setting/setting.module";
import { AuthorService } from "./author.service";
import { CategoryService } from "./category.service";
import { ContentController } from "./content.controller";
import { ContentOverviewService } from "./content-overview.service";
import { ContentRevalidateService } from "./content-revalidate.service";
import { DeeplService } from "./deepl.service";
import { PageService } from "./page.service";
import { PostService } from "./post.service";
import { PostScheduleService } from "./post-schedule.service";
import { RedirectService } from "./redirect.service";
import { TranslationService } from "./translation.service";

@Module({
  imports: [ConfigModule, SettingModule],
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
    DeeplService,
    TranslationService,
  ],
  exports: [
    PostService,
    PageService,
    CategoryService,
    AuthorService,
    RedirectService,
    TranslationService,
    ContentOverviewService,
  ],
})
export class ContentModule {}
