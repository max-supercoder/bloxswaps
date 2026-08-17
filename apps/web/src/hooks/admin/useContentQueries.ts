import {
  isMediaImageMimeType,
  MEDIA_MAX_UPLOAD_BYTES,
} from "@bloxswaps/common";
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
import type { PostListQueryDto, PostRevisionResponseDto } from "@bloxswaps/dto";
import { toast } from "@heroui/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { content } from "@web/src/lib/api/content";

// Every content mutation reports failure the same way, matching useAdminMutations. Without it
// each call site wraps `mutateAsync` in its own try/catch just to reach this same toast.
const onError = (error: unknown) => {
  console.error(error);
  toast.danger(error instanceof Error ? error.message : "Something went wrong");
};

export const contentKeys = {
  all: ["content"] as const,
  overview: () => [...contentKeys.all, "overview"] as const,
  posts: () => [...contentKeys.all, "posts"] as const,
  postList: (filters: Partial<PostListQueryDto>) =>
    [...contentKeys.posts(), "list", filters] as const,
  post: (postId: Post["id"]) =>
    [...contentKeys.posts(), "detail", postId] as const,
  postTranslations: (postId: Post["id"]) =>
    [...contentKeys.posts(), "translations", postId] as const,
  postRevisions: (postId: Post["id"]) =>
    [...contentKeys.posts(), "revisions", postId] as const,
  categories: () => [...contentKeys.all, "categories"] as const,
  tags: () => [...contentKeys.all, "tags"] as const,
  banners: () => [...contentKeys.all, "banners"] as const,
  authors: () => [...contentKeys.all, "authors"] as const,
  page: (path: Page["path"]) => [...contentKeys.all, "page", path] as const,
};

export const useContentOverviewQuery = () =>
  useQuery({
    queryKey: contentKeys.overview(),
    queryFn: content.getContentOverview,
    staleTime: 60 * 1000,
  });

/**
 * Uploads one image and hands back its public URL. Nothing is cached — the result is a URL the
 * caller writes into whatever it is editing, not server state of its own.
 */
export const useUploadImage = () =>
  useMutation({
    mutationFn: (file: File) => {
      if (file.size > MEDIA_MAX_UPLOAD_BYTES)
        throw new Error(
          `Image is larger than ${Math.round(MEDIA_MAX_UPLOAD_BYTES / 1024 / 1024)}MB`,
        );
      if (!isMediaImageMimeType(file.type))
        throw new Error("Only PNG, JPEG, WebP, GIF, AVIF and SVG are accepted");

      return content.uploadImage(file);
    },
    onError,
  });

// ── Posts ──────────────────────────────────────────────────────────────

export const usePostsQuery = (filters: Partial<PostListQueryDto>) =>
  useQuery({
    queryKey: contentKeys.postList(filters),
    queryFn: () => content.listPosts(filters),
    staleTime: 30 * 1000,
  });

export const usePostQuery = (postId: Post["id"] | null) =>
  useQuery({
    queryKey: contentKeys.post(postId ?? ""),
    queryFn: () => content.getPost(postId ?? ""),
    enabled: Boolean(postId),
  });

export const usePostTranslationsQuery = (postId: Post["id"] | null) =>
  useQuery({
    queryKey: contentKeys.postTranslations(postId ?? ""),
    queryFn: () => content.getTranslationStatuses(postId ?? ""),
    enabled: Boolean(postId),
  });

/**
 * Edit history for a post. Only fetched once the panel is opened — a revision is written on every
 * translation save, so the list grows without bound and nothing on first paint needs it.
 */
export const usePostRevisionsQuery = (
  postId: Post["id"] | null,
  enabled: boolean,
) =>
  useQuery({
    queryKey: contentKeys.postRevisions(postId ?? ""),
    queryFn: () => content.listRevisions(postId ?? ""),
    enabled: Boolean(postId) && enabled,
  });

/** Locale-independent post fields — author, category, cover image, featured flag. */
export const useUpdatePost = (postId: Post["id"]) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (args: Parameters<typeof content.updatePost>[1]) =>
      content.updatePost(postId, args),
    onSuccess: (post) => {
      queryClient.setQueryData(contentKeys.post(postId), post);
      queryClient.invalidateQueries({ queryKey: contentKeys.posts() });
    },
    onError,
  });
};

/** Publish or Update — both re-derive every locale from the English source, on the queue. */
export const usePublishPost = (postId: Post["id"]) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => content.publishPost(postId),
    onSuccess: (post) => {
      queryClient.setQueryData(contentKeys.post(postId), post);
      queryClient.invalidateQueries({
        queryKey: contentKeys.postTranslations(postId),
      });
      queryClient.invalidateQueries({ queryKey: contentKeys.posts() });
    },
    onError,
  });
};

export const useUpdatePostStatus = (postId: Post["id"]) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (args: Parameters<typeof content.updatePostStatus>[1]) =>
      content.updatePostStatus(postId, args),
    onSuccess: (post) => {
      queryClient.setQueryData(contentKeys.post(postId), post);
      queryClient.invalidateQueries({ queryKey: contentKeys.posts() });
    },
    onError,
  });
};

export const useCreatePost = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: content.createPost,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: contentKeys.posts() }),
    onError,
  });
};

/** Saving a translation also refreshes locale coverage, which it can change. */
export const usePostTranslationMutations = (postId: Post["id"]) => {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: contentKeys.post(postId) });
    queryClient.invalidateQueries({
      queryKey: contentKeys.postTranslations(postId),
    });
  };

  return {
    saveTranslation: useMutation({
      mutationFn: (args: Parameters<typeof content.upsertPostTranslation>[1]) =>
        content.upsertPostTranslation(postId, args),
      onSuccess: invalidate,
      onError,
    }),
    translate: useMutation({
      mutationFn: (args: Parameters<typeof content.translatePost>[1]) =>
        content.translatePost(postId, args),
      onSuccess: invalidate,
      onError,
    }),
    approve: useMutation({
      mutationFn: (locale: PostTranslation["locale"]) =>
        content.approveTranslation(postId, locale),
      onSuccess: invalidate,
      onError,
    }),
    // A restore writes a translation like any other edit, so it also snapshots what it replaced —
    // the revision list itself has to be refetched, not just the post.
    restoreRevision: useMutation({
      mutationFn: (revisionId: PostRevisionResponseDto["id"]) =>
        content.restoreRevision(postId, revisionId),
      onSuccess: () => {
        invalidate();
        queryClient.invalidateQueries({
          queryKey: contentKeys.postRevisions(postId),
        });
      },
      onError,
    }),
  };
};

export const useDeletePost = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: content.deletePost,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: contentKeys.posts() }),
    onError,
  });
};

// ── Categories ─────────────────────────────────────────────────────────

export const useCategoriesQuery = () =>
  useQuery({
    queryKey: contentKeys.categories(),
    queryFn: content.listCategories,
    staleTime: 5 * 60 * 1000,
  });

export const useUpdateCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      categoryId,
      ...args
    }: Parameters<typeof content.updateCategory>[1] & {
      categoryId: Category["id"];
    }) => content.updateCategory(categoryId, args),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: contentKeys.categories() }),
    onError,
  });
};

export const useCreateCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: content.createCategory,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: contentKeys.categories() }),
    onError,
  });
};

export const useTranslateCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      categoryId,
      ...args
    }: Parameters<typeof content.translateCategory>[1] & {
      categoryId: Category["id"];
    }) => content.translateCategory(categoryId, args),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: contentKeys.categories() }),
    onError,
  });
};

export const useDeleteCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      categoryId,
      reassignTo,
    }: {
      categoryId: Category["id"];
      reassignTo?: Category["id"];
    }) => content.deleteCategory(categoryId, reassignTo),
    // Posts may have moved to another category, so its count is stale too.
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: contentKeys.categories() }),
    onError,
  });
};

export const useUpsertCategoryTranslation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      categoryId,
      ...args
    }: Parameters<typeof content.upsertCategoryTranslation>[1] & {
      categoryId: Category["id"];
    }) => content.upsertCategoryTranslation(categoryId, args),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: contentKeys.categories() }),
    onError,
  });
};

// ── Authors ────────────────────────────────────────────────────────────

export const useTagsQuery = () =>
  useQuery({
    queryKey: contentKeys.tags(),
    queryFn: content.listTags,
    staleTime: 5 * 60 * 1000,
  });

export const useCreateTag = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: content.createTag,
    // The post editor creates tags mid-edit, so the list it picks from has to include the new one
    // straight away rather than after the 5-minute staleTime.
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: contentKeys.tags() }),
    onError,
  });
};

export const useUpdateTag = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      tagId,
      ...args
    }: Parameters<typeof content.updateTag>[1] & { tagId: Tag["id"] }) =>
      content.updateTag(tagId, args),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: contentKeys.tags() }),
    onError,
  });
};

export const useDeleteTag = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: content.deleteTag,
    // Posts carry their tags, so a deleted one has to disappear from the editor too.
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contentKeys.tags() });
      queryClient.invalidateQueries({ queryKey: contentKeys.posts() });
    },
    onError,
  });
};

export const useBannersQuery = () =>
  useQuery({
    queryKey: contentKeys.banners(),
    queryFn: content.listBanners,
    staleTime: 5 * 60 * 1000,
  });

export const useBannerMutations = () => {
  const queryClient = useQueryClient();
  // Assignments live on the banner, so a post's own cache entry is untouched by these — only the
  // banner list needs refreshing.
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: contentKeys.banners() });

  return {
    createBanner: useMutation({
      mutationFn: content.createBanner,
      onSuccess: invalidate,
      onError,
    }),
    updateBanner: useMutation({
      mutationFn: ({
        bannerId,
        ...args
      }: Parameters<typeof content.updateBanner>[1] & {
        bannerId: Banner["id"];
      }) => content.updateBanner(bannerId, args),
      onSuccess: invalidate,
      onError,
    }),
    deleteBanner: useMutation({
      mutationFn: content.deleteBanner,
      onSuccess: invalidate,
      onError,
    }),
  };
};

export const useAuthorsQuery = () =>
  useQuery({
    queryKey: contentKeys.authors(),
    queryFn: content.listAuthors,
    staleTime: 5 * 60 * 1000,
  });

export const useCreateAuthor = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: content.createAuthor,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: contentKeys.authors() }),
    onError,
  });
};

export const useUpdateAuthor = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      authorId,
      ...args
    }: Parameters<typeof content.updateAuthor>[1] & {
      authorId: Author["id"];
    }) => content.updateAuthor(authorId, args),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: contentKeys.authors() }),
    onError,
  });
};

// ── Pages & FAQs ───────────────────────────────────────────────────────

/**
 * Only fires once a path has been submitted from the lookup box. `url` is whatever the editor
 * pasted — a full URL, a locale-prefixed path or a bare path — which the API resolves to a
 * managed page, so it is deliberately not a `Page["path"]`.
 */
export const usePageQuery = (url: string | null) =>
  useQuery({
    queryKey: contentKeys.page(url ?? ""),
    queryFn: () => content.lookupPage(url ?? ""),
    enabled: Boolean(url),
    retry: false,
  });

/** `key` is the lookup URL the page was opened with, which is what its cache entry is keyed on. */
export const usePageMutations = (key: string | null) => {
  const queryClient = useQueryClient();
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: contentKeys.page(key ?? "") });

  return {
    createPage: useMutation({
      mutationFn: content.createPage,
      onSuccess: invalidate,
      onError,
    }),
    updatePageStatus: useMutation({
      mutationFn: ({
        pageId,
        ...args
      }: Parameters<typeof content.updatePageStatus>[1] & {
        pageId: Page["id"];
      }) => content.updatePageStatus(pageId, args),
      onSuccess: invalidate,
      onError,
    }),
    savePageTranslation: useMutation({
      mutationFn: ({
        pageId,
        ...args
      }: Parameters<typeof content.upsertPageTranslation>[1] & {
        pageId: Page["id"];
      }) => content.upsertPageTranslation(pageId, args),
      onSuccess: invalidate,
      onError,
    }),
    translatePage: useMutation({
      mutationFn: ({
        pageId,
        ...args
      }: Parameters<typeof content.translatePage>[1] & {
        pageId: Page["id"];
      }) => content.translatePage(pageId, args),
      onSuccess: invalidate,
      onError,
    }),
    createFaq: useMutation({
      mutationFn: ({
        pageId,
        ...args
      }: Parameters<typeof content.createFaq>[1] & { pageId: Page["id"] }) =>
        content.createFaq(pageId, args),
      onSuccess: invalidate,
      onError,
    }),
    saveFaq: useMutation({
      mutationFn: ({
        faqId,
        ...args
      }: Parameters<typeof content.upsertFaqTranslation>[1] & {
        faqId: Faq["id"];
      }) => content.upsertFaqTranslation(faqId, args),
      onSuccess: invalidate,
      onError,
    }),
    reorderFaqs: useMutation({
      mutationFn: ({
        pageId,
        faqIds,
      }: {
        pageId: Page["id"];
        faqIds: Faq["id"][];
      }) => content.reorderFaqs(pageId, { faqIds }),
      onSuccess: invalidate,
      onError,
    }),
    deleteFaq: useMutation({
      mutationFn: content.deleteFaq,
      onSuccess: invalidate,
      onError,
    }),
  };
};
