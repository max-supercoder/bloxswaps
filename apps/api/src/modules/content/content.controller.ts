import { defaultLocale } from "@bloxswaps/common";
import type { Category, Page, PostTranslation } from "@bloxswaps/database";
import {
  OffsetPaginatedPublicPostsResponseDto,
  OffsetPaginationQueryDto,
  PublicPageResponseDto,
  PublicPostResponseDto,
  RedirectResponseDto,
} from "@bloxswaps/dto";
import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { Public } from "../auth/public.decorator";
import { SettingService } from "../setting/setting.service";
import { AuthorService } from "./author.service";
import { CategoryService } from "./category.service";
import { FEATURED_POSTS_LIMIT } from "./content.constants";
import { toPublicPage, toPublicPost } from "./content.mappers";
import { PageService } from "./page.service";
import { PostService } from "./post.service";
import { RedirectService } from "./redirect.service";

/**
 * Anonymous read surface for the public site. Everything here is filtered to
 * PUBLISHED posts with APPROVED translations — drafts and unreviewed machine
 * translations are unreachable from these routes.
 */
@Controller("content")
@Public()
export class ContentController {
  constructor(
    private readonly postService: PostService,
    private readonly pageService: PageService,
    private readonly categoryService: CategoryService,
    private readonly authorService: AuthorService,
    private readonly redirectService: RedirectService,
    private readonly settingService: SettingService,
  ) {}

  @Get("posts/:locale")
  @SerializeOptions({ type: OffsetPaginatedPublicPostsResponseDto })
  async listPosts(
    @Param("locale") locale: PostTranslation["locale"],
    @Query(new ValidationPipe({ transform: true }))
    pagination: OffsetPaginationQueryDto,
    @Query("categorySlug") categorySlug?: Category["slug"],
  ) {
    const { items, meta } = await this.postService.listPublishedPosts(
      locale,
      pagination,
      categorySlug,
    );

    return {
      items: items.flatMap((post) => toPublicPost(post, locale) ?? []),
      meta,
    };
  }

  @Get("posts/:locale/featured")
  @SerializeOptions({ type: OffsetPaginatedPublicPostsResponseDto })
  async listFeaturedPosts(@Param("locale") locale: PostTranslation["locale"]) {
    const posts = await this.postService.listFeaturedPosts(
      locale,
      FEATURED_POSTS_LIMIT,
    );

    return posts.flatMap((post) => toPublicPost(post, locale) ?? []);
  }

  @Get("posts/:locale/:slug")
  @SerializeOptions({ type: PublicPostResponseDto })
  async getPost(
    @Param("locale") locale: PostTranslation["locale"],
    @Param("slug") slug: PostTranslation["slug"],
  ) {
    const post = await this.postService.getPublishedPost(locale, slug);
    const mapped = toPublicPost(post, locale);
    if (!mapped)
      throw new NotFoundException(`Post ${slug} not found in ${locale}`);

    return mapped;
  }

  @Get("pages")
  @SerializeOptions({ type: PublicPageResponseDto })
  async getPage(
    @Query("path") path: Page["path"],
    @Query("locale") locale?: PostTranslation["locale"],
  ) {
    const [page, faqSchema] = await Promise.all([
      this.pageService.getPublicPage(path, locale ?? defaultLocale),
      this.settingService.getSetting("content.faqSchema"),
    ]);

    return toPublicPage(page, locale ?? defaultLocale, faqSchema);
  }

  // Listed before categories/:slug so "list" can never be read as a slug.
  @Get("categories")
  async listCategories() {
    return await this.categoryService.listCategories();
  }

  @Get("categories/:slug")
  async getCategory(@Param("slug") slug: Category["slug"]) {
    return await this.categoryService.getCategoryBySlug(slug);
  }

  @Get("authors")
  async listAuthors() {
    return await this.authorService.listAuthors();
  }

  @Get("authors/:slug")
  async getAuthor(@Param("slug") slug: string) {
    return await this.authorService.getAuthorBySlug(slug);
  }

  @Get("redirects")
  @SerializeOptions({ type: RedirectResponseDto })
  async resolveRedirect(@Query("path") path: string) {
    const redirect = await this.redirectService.findRedirect(path);
    if (!redirect) throw new NotFoundException(`No redirect for ${path}`);

    return redirect;
  }
}
