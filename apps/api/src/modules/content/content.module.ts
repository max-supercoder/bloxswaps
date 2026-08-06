import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AuthorService } from "./author.service";
import { CategoryService } from "./category.service";
import { ContentController } from "./content.controller";
import { DeeplService } from "./deepl.service";
import { PageService } from "./page.service";
import { PostService } from "./post.service";
import { PostScheduleService } from "./post-schedule.service";
import { RedirectService } from "./redirect.service";
import { TranslationService } from "./translation.service";

@Module({
  imports: [ConfigModule],
  controllers: [ContentController],
  providers: [
    PostService,
    PageService,
    CategoryService,
    AuthorService,
    RedirectService,
    PostScheduleService,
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
  ],
})
export class ContentModule {}
