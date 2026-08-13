import { defaultLocale } from "@bloxswaps/common";
import type {
  Author,
  Category,
  Page,
  PostTranslation,
  Redirect,
  Tag,
} from "@bloxswaps/database";
import {
  AuthorResponseDto,
  CategoryResponseDto,
  OffsetPaginatedPublicPostsResponseDto,
  OffsetPaginationQueryDto,
  PublicPageResponseDto,
  PublicPostListItemResponseDto,
  PublicPostResponseDto,
  RedirectResponseDto,
  TagResponseDto,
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
import {
  toPublicPage,
  toPublicPost,
  toPublicPostCard,
} from "./content.mappers";
import { PageService } from "./page.service";
import { PostService } from "./post.service";
import { RedirectService } from "./redirect.service";
import { TagService } from "./tag.service";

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
    private readonly tagService: TagService,
  ) {}

  @Get("posts/:locale")
  @SerializeOptions({ type: OffsetPaginatedPublicPostsResponseDto })
  async listPosts(
    @Param("locale") locale: PostTranslation["locale"],
    @Query(new ValidationPipe({ transform: true }))
    pagination: OffsetPaginationQueryDto,
    @Query("categorySlug") categorySlug?: Category["slug"],
    @Query("authorSlug") authorSlug?: Author["slug"],
    @Query("tagSlug") tagSlug?: Tag["slug"],
  ) {
    const { items, meta } = await this.postService.listPublishedPosts(
      locale,
      pagination,
      { categorySlug, authorSlug, tagSlug },
    );

    return {
      items: items.flatMap((post) => toPublicPostCard(post, locale) ?? []),
      meta,
    };
  }

  // The item DTO, not the paginated one: this returns a bare array, and the serializer maps an
  // array element-wise — annotating it with the paginated shape turns every post into {}.
  @Get("posts/:locale/featured")
  @SerializeOptions({ type: PublicPostListItemResponseDto })
  async listFeaturedPosts(@Param("locale") locale: PostTranslation["locale"]) {
    const posts = await this.postService.listFeaturedPosts(
      locale,
      FEATURED_POSTS_LIMIT,
    );

    return posts.flatMap((post) => toPublicPostCard(post, locale) ?? []);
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
  @SerializeOptions({ type: CategoryResponseDto })
  listCategories() {
    return this.categoryService.listCategories();
  }

  @Get("categories/:slug")
  @SerializeOptions({ type: CategoryResponseDto })
  getCategory(@Param("slug") slug: Category["slug"]) {
    return this.categoryService.getCategoryBySlug(slug);
  }

  // Listed before tags/:slug so "list" can never be read as a slug.
  @Get("tags")
  @SerializeOptions({ type: TagResponseDto })
  listTags() {
    return this.tagService.listTags();
  }

  @Get("tags/:slug")
  @SerializeOptions({ type: TagResponseDto })
  getTag(@Param("slug") slug: Tag["slug"]) {
    return this.tagService.getTagBySlug(slug);
  }

  @Get("authors")
  @SerializeOptions({ type: AuthorResponseDto })
  listAuthors() {
    return this.authorService.listAuthors();
  }

  @Get("authors/:slug")
  @SerializeOptions({ type: AuthorResponseDto })
  getAuthor(@Param("slug") slug: Author["slug"]) {
    return this.authorService.getAuthorBySlug(slug);
  }

  @Get("redirects")
  @SerializeOptions({ type: RedirectResponseDto })
  async resolveRedirect(@Query("path") path: Redirect["fromPath"]) {
    const redirect = await this.redirectService.findRedirect(path);
    if (!redirect) throw new NotFoundException(`No redirect for ${path}`);

    return redirect;
  }
}
