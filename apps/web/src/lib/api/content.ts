import type {
  Author,
  Banner,
  Category,
  Faq,
  Page,
  Post,
  PostTranslation,
  Tag,
} from "@bloxswaps/database";
import type {
  AuthorResponseDto,
  BannerResponseDto,
  CategoryResponseDto,
  CategoryTranslationResponseDto,
  ContentOverviewResponseDto,
  CreateAuthorRequestDto,
  CreateBannerRequestDto,
  CreateCategoryRequestDto,
  CreatePageRequestDto,
  CreatePostRequestDto,
  CreateTagRequestDto,
  FaqResponseDto,
  LocaleTranslationStatusResponseDto,
  MediaUploadResponseDto,
  OffsetPaginatedPostsResponseDto,
  PageLookupResponseDto,
  PageResponseDto,
  PageTranslationResponseDto,
  PostListQueryDto,
  PostResponseDto,
  PostRevisionResponseDto,
  PostTranslationResponseDto,
  ReorderFaqsRequestDto,
  TagResponseDto,
  TranslateCategoryRequestDto,
  TranslatePageRequestDto,
  TranslatePostRequestDto,
  TranslatePostResultResponseDto,
  UpdateAuthorRequestDto,
  UpdateBannerRequestDto,
  UpdateCategoryRequestDto,
  UpdatePageStatusRequestDto,
  UpdatePostRequestDto,
  UpdatePostStatusRequestDto,
  UpdateTagRequestDto,
  UpsertCategoryTranslationRequestDto,
  UpsertFaqRequestDto,
  UpsertPageTranslationRequestDto,
  UpsertPostTranslationRequestDto,
} from "@bloxswaps/dto";
import { TRANSLATION_TIMEOUT_MS } from "../constants";
import { api, handleError } from "./instance";

// ── Dashboard ──────────────────────────────────────────────────────────

const getContentOverview = async () => {
  try {
    const { data } = await api.get<ApiResponse<ContentOverviewResponseDto>>(
      "/admin/content/overview",
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch the content overview");
  }
};

// ── Posts ──────────────────────────────────────────────────────────────

const listPosts = async (query: Partial<PostListQueryDto>) => {
  try {
    const { data } = await api.get<
      ApiResponse<OffsetPaginatedPostsResponseDto>
    >("/admin/posts", { params: query });
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch posts");
  }
};

const getPost = async (postId: Post["id"]) => {
  try {
    const { data } = await api.get<ApiResponse<PostResponseDto>>(
      `/admin/posts/${postId}`,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch post");
  }
};

const createPost = async (args: CreatePostRequestDto) => {
  try {
    const { data } = await api.post<ApiResponse<PostResponseDto>>(
      "/admin/posts",
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to create post");
  }
};

const updatePost = async (postId: Post["id"], args: UpdatePostRequestDto) => {
  try {
    const { data } = await api.patch<ApiResponse<PostResponseDto>>(
      `/admin/posts/${postId}`,
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to update post");
  }
};

const updatePostStatus = async (
  postId: Post["id"],
  args: UpdatePostStatusRequestDto,
) => {
  try {
    const { data } = await api.patch<ApiResponse<PostResponseDto>>(
      `/admin/posts/${postId}/status`,
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to update post status");
  }
};

/** Publish, or re-publish a live post — either way every locale is re-translated in the background. */
const publishPost = async (postId: Post["id"]) => {
  try {
    const { data } = await api.post<ApiResponse<PostResponseDto>>(
      `/admin/posts/${postId}/publish`,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to publish post");
  }
};

const deletePost = async (postId: Post["id"]) => {
  try {
    await api.delete(`/admin/posts/${postId}`);
  } catch (error) {
    throw handleError(error, "Failed to delete post");
  }
};

const getTranslationStatuses = async (postId: Post["id"]) => {
  try {
    const { data } = await api.get<
      ApiResponse<LocaleTranslationStatusResponseDto[]>
    >(`/admin/posts/${postId}/translations`);
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch translation statuses");
  }
};

const upsertPostTranslation = async (
  postId: Post["id"],
  args: UpsertPostTranslationRequestDto,
) => {
  try {
    const { data } = await api.put<ApiResponse<PostTranslationResponseDto>>(
      `/admin/posts/${postId}/translations`,
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to save translation");
  }
};

const translatePost = async (
  postId: Post["id"],
  args: TranslatePostRequestDto,
) => {
  try {
    const { data } = await api.post<
      ApiResponse<TranslatePostResultResponseDto>
    >(`/admin/posts/${postId}/translations/translate`, args, {
      timeout: TRANSLATION_TIMEOUT_MS,
    });
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to translate post");
  }
};

const approveTranslation = async (
  postId: Post["id"],
  locale: PostTranslation["locale"],
) => {
  try {
    const { data } = await api.post<ApiResponse<PostTranslationResponseDto>>(
      `/admin/posts/${postId}/translations/${locale}/approve`,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to approve translation");
  }
};

const deleteTranslation = async (
  postId: Post["id"],
  locale: PostTranslation["locale"],
) => {
  try {
    await api.delete(`/admin/posts/${postId}/translations/${locale}`);
  } catch (error) {
    throw handleError(error, "Failed to delete translation");
  }
};

const listRevisions = async (postId: Post["id"]) => {
  try {
    const { data } = await api.get<ApiResponse<PostRevisionResponseDto[]>>(
      `/admin/posts/${postId}/revisions`,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch revisions");
  }
};

const restoreRevision = async (
  postId: Post["id"],
  revisionId: PostRevisionResponseDto["id"],
) => {
  try {
    const { data } = await api.post<ApiResponse<PostTranslationResponseDto>>(
      `/admin/posts/${postId}/revisions/${revisionId}/restore`,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to restore revision");
  }
};

// ── Categories ─────────────────────────────────────────────────────────

const listCategories = async () => {
  try {
    const { data } =
      await api.get<ApiResponse<CategoryResponseDto[]>>("/admin/categories");
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch categories");
  }
};

const createCategory = async (args: CreateCategoryRequestDto) => {
  try {
    const { data } = await api.post<ApiResponse<CategoryResponseDto>>(
      "/admin/categories",
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to create category");
  }
};

const updateCategory = async (
  categoryId: Category["id"],
  args: UpdateCategoryRequestDto,
) => {
  try {
    const { data } = await api.patch<ApiResponse<CategoryResponseDto>>(
      `/admin/categories/${categoryId}`,
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to update category");
  }
};

const upsertCategoryTranslation = async (
  categoryId: Category["id"],
  args: UpsertCategoryTranslationRequestDto,
) => {
  try {
    const { data } = await api.put<ApiResponse<CategoryTranslationResponseDto>>(
      `/admin/categories/${categoryId}/translations`,
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to save category translation");
  }
};

const translateCategory = async (
  categoryId: Category["id"],
  args: TranslateCategoryRequestDto,
) => {
  try {
    const { data } = await api.post<ApiResponse<CategoryResponseDto>>(
      `/admin/categories/${categoryId}/translations/translate`,
      args,
      { timeout: TRANSLATION_TIMEOUT_MS },
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to translate category");
  }
};

// Posts have to land somewhere: reassignTo is required whenever the category still holds any.
const deleteCategory = async (
  categoryId: Category["id"],
  reassignTo?: Category["id"],
) => {
  try {
    await api.delete(`/admin/categories/${categoryId}`, {
      params: reassignTo ? { reassignTo } : undefined,
    });
  } catch (error) {
    throw handleError(error, "Failed to delete category");
  }
};

// ── Tags ───────────────────────────────────────────────────────────────

const listTags = async () => {
  try {
    const { data } =
      await api.get<ApiResponse<TagResponseDto[]>>("/admin/tags");
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch tags");
  }
};

const createTag = async (args: CreateTagRequestDto) => {
  try {
    const { data } = await api.post<ApiResponse<TagResponseDto>>(
      "/admin/tags",
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to create tag");
  }
};

const updateTag = async (tagId: Tag["id"], args: UpdateTagRequestDto) => {
  try {
    const { data } = await api.patch<ApiResponse<TagResponseDto>>(
      `/admin/tags/${tagId}`,
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to update tag");
  }
};

// No reassignment: deleting a tag only detaches it, and a post needs no tag at all.
const deleteTag = async (tagId: Tag["id"]) => {
  try {
    await api.delete(`/admin/tags/${tagId}`);
  } catch (error) {
    throw handleError(error, "Failed to delete tag");
  }
};

// ── Banners ────────────────────────────────────────────────────────────

const listBanners = async () => {
  try {
    const { data } =
      await api.get<ApiResponse<BannerResponseDto[]>>("/admin/banners");
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch banners");
  }
};

const createBanner = async (args: CreateBannerRequestDto) => {
  try {
    const { data } = await api.post<ApiResponse<BannerResponseDto>>(
      "/admin/banners",
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to create banner");
  }
};

const updateBanner = async (
  bannerId: Banner["id"],
  args: UpdateBannerRequestDto,
) => {
  try {
    const { data } = await api.patch<ApiResponse<BannerResponseDto>>(
      `/admin/banners/${bannerId}`,
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to update banner");
  }
};

const deleteBanner = async (bannerId: Banner["id"]) => {
  try {
    await api.delete(`/admin/banners/${bannerId}`);
  } catch (error) {
    throw handleError(error, "Failed to delete banner");
  }
};

// ── Authors ────────────────────────────────────────────────────────────

const listAuthors = async () => {
  try {
    const { data } =
      await api.get<ApiResponse<AuthorResponseDto[]>>("/admin/authors");
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch authors");
  }
};

const createAuthor = async (args: CreateAuthorRequestDto) => {
  try {
    const { data } = await api.post<ApiResponse<AuthorResponseDto>>(
      "/admin/authors",
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to create author");
  }
};

const updateAuthor = async (
  authorId: Author["id"],
  args: UpdateAuthorRequestDto,
) => {
  try {
    const { data } = await api.patch<ApiResponse<AuthorResponseDto>>(
      `/admin/authors/${authorId}`,
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to update author");
  }
};

const deleteAuthor = async (authorId: Author["id"]) => {
  try {
    await api.delete(`/admin/authors/${authorId}`);
  } catch (error) {
    throw handleError(error, "Failed to delete author");
  }
};

// ── Media ──────────────────────────────────────────────────────────────

/**
 * Uploads one image and returns its public URL. The browser posts the file itself rather than a
 * presigned PUT, so the bucket needs no CORS rule and no public write policy.
 */
const uploadImage = async (file: File) => {
  const body = new FormData();
  body.append("file", file);

  try {
    // The boundary has to come from FormData; setting Content-Type by hand omits it.
    const { data } = await api.post<ApiResponse<MediaUploadResponseDto>>(
      "/admin/media/images",
      body,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to upload image");
  }
};

// ── Pages & FAQs ───────────────────────────────────────────────────────

/** Takes whatever the editor pasted — full URL, locale-prefixed path, bare path. */
const lookupPage = async (url: string) => {
  try {
    const { data } = await api.get<ApiResponse<PageLookupResponseDto>>(
      "/admin/pages/lookup",
      { params: { url } },
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to load page");
  }
};

const updatePageStatus = async (
  pageId: Page["id"],
  args: UpdatePageStatusRequestDto,
) => {
  try {
    const { data } = await api.patch<ApiResponse<PageResponseDto>>(
      `/admin/pages/${pageId}/status`,
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to update page status");
  }
};

const createPage = async (args: CreatePageRequestDto) => {
  try {
    const { data } = await api.post<ApiResponse<PageResponseDto>>(
      "/admin/pages",
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to create page");
  }
};

const upsertPageTranslation = async (
  pageId: Page["id"],
  args: UpsertPageTranslationRequestDto,
) => {
  try {
    const { data } = await api.put<ApiResponse<PageTranslationResponseDto>>(
      `/admin/pages/${pageId}/translations`,
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to save page content");
  }
};

const translatePage = async (
  pageId: Page["id"],
  args: TranslatePageRequestDto,
) => {
  try {
    const { data } = await api.post<
      ApiResponse<TranslatePostResultResponseDto>
    >(`/admin/pages/${pageId}/translations/translate`, args, {
      timeout: TRANSLATION_TIMEOUT_MS,
    });
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to translate page");
  }
};

const createFaq = async (pageId: Page["id"], args: UpsertFaqRequestDto) => {
  try {
    const { data } = await api.post<ApiResponse<FaqResponseDto>>(
      `/admin/pages/${pageId}/faqs`,
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to create FAQ");
  }
};

const upsertFaqTranslation = async (
  faqId: Faq["id"],
  args: UpsertFaqRequestDto,
) => {
  try {
    const { data } = await api.put<ApiResponse<FaqResponseDto>>(
      `/admin/pages/faqs/${faqId}/translations`,
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to save FAQ");
  }
};

const reorderFaqs = async (pageId: Page["id"], args: ReorderFaqsRequestDto) => {
  try {
    const { data } = await api.put<ApiResponse<FaqResponseDto[]>>(
      `/admin/pages/${pageId}/faqs/order`,
      args,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to reorder FAQs");
  }
};

const deleteFaq = async (faqId: Faq["id"]) => {
  try {
    await api.delete(`/admin/pages/faqs/${faqId}`);
  } catch (error) {
    throw handleError(error, "Failed to delete FAQ");
  }
};

export const content = {
  getContentOverview,
  listPosts,
  getPost,
  createPost,
  updatePost,
  updatePostStatus,
  publishPost,
  deletePost,
  getTranslationStatuses,
  upsertPostTranslation,
  translatePost,
  approveTranslation,
  deleteTranslation,
  listRevisions,
  restoreRevision,
  listCategories,
  createCategory,
  updateCategory,
  upsertCategoryTranslation,
  translateCategory,
  deleteCategory,
  listTags,
  createTag,
  updateTag,
  deleteTag,
  listBanners,
  createBanner,
  updateBanner,
  deleteBanner,
  listAuthors,
  createAuthor,
  updateAuthor,
  deleteAuthor,
  uploadImage,
  lookupPage,
  createPage,
  updatePageStatus,
  upsertPageTranslation,
  translatePage,
  createFaq,
  upsertFaqTranslation,
  reorderFaqs,
  deleteFaq,
};
