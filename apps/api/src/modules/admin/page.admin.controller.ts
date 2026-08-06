import { type Faq, type Page, Role } from "@bloxswaps/database";
import {
  CreatePageRequestDto,
  FaqResponseDto,
  FaqTranslationResponseDto,
  PageResponseDto,
  PageTranslationResponseDto,
  ReorderFaqsRequestDto,
  UpsertFaqRequestDto,
  UpsertPageTranslationRequestDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { PageService } from "../content/page.service";

@Controller("admin/pages")
@Roles(Role.ADMIN, Role.EDITOR)
export class PageAdminController {
  constructor(private readonly pageService: PageService) {}

  @Get()
  async listPages() {
    return await this.pageService.listPages();
  }

  /** Path lookup backing the admin's "enter page URL" box. */
  @Get("lookup")
  @SerializeOptions({ type: PageResponseDto })
  async getPageByPath(@Query("path") path: Page["path"]) {
    return await this.pageService.getPageByPath(path);
  }

  @Post()
  @SerializeOptions({ type: PageResponseDto })
  async createPage(
    @Body(new ValidationPipe({ transform: true })) args: CreatePageRequestDto,
  ) {
    return await this.pageService.createPage(args);
  }

  @Put(":pageId/translations")
  @SerializeOptions({ type: PageTranslationResponseDto })
  async upsertTranslation(
    @Param("pageId") pageId: Page["id"],
    @Body(new ValidationPipe({ transform: true }))
    args: UpsertPageTranslationRequestDto,
  ) {
    return await this.pageService.upsertTranslation(pageId, args);
  }

  @Post(":pageId/faqs")
  @SerializeOptions({ type: FaqResponseDto })
  async createFaq(
    @Param("pageId") pageId: Page["id"],
    @Body(new ValidationPipe({ transform: true })) args: UpsertFaqRequestDto,
  ) {
    return await this.pageService.createFaq(pageId, args);
  }

  @Put(":pageId/faqs/order")
  @SerializeOptions({ type: FaqResponseDto })
  async reorderFaqs(
    @Param("pageId") pageId: Page["id"],
    @Body(new ValidationPipe({ transform: true })) args: ReorderFaqsRequestDto,
  ) {
    return await this.pageService.reorderFaqs(pageId, args);
  }

  @Put("faqs/:faqId/translations")
  @SerializeOptions({ type: FaqTranslationResponseDto })
  async upsertFaqTranslation(
    @Param("faqId") faqId: Faq["id"],
    @Body(new ValidationPipe({ transform: true })) args: UpsertFaqRequestDto,
  ) {
    return await this.pageService.upsertFaqTranslation(faqId, args);
  }

  @Delete("faqs/:faqId")
  async deleteFaq(@Param("faqId") faqId: Faq["id"]) {
    await this.pageService.deleteFaq(faqId);
  }

  @Delete(":pageId")
  async deletePage(@Param("pageId") pageId: Page["id"]) {
    await this.pageService.deletePage(pageId);
  }
}
