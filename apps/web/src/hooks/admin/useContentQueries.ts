import type { Author, Category, Page, Post } from "@bloxswaps/database";
import type { PostListQueryDto } from "@bloxswaps/dto";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { content } from "@web/src/lib/api/content";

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
  authors: () => [...contentKeys.all, "authors"] as const,
  page: (path: Page["path"]) => [...contentKeys.all, "page", path] as const,
};

export const useContentOverviewQuery = () =>
  useQuery({
    queryKey: contentKeys.overview(),
    queryFn: content.getContentOverview,
    staleTime: 60 * 1000,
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
  });
};

export const useCreatePost = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: content.createPost,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: contentKeys.posts() }),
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
    }),
    translate: useMutation({
      mutationFn: (args: Parameters<typeof content.translatePost>[1]) =>
        content.translatePost(postId, args),
      onSuccess: invalidate,
    }),
    approve: useMutation({
      mutationFn: (locale: string) =>
        content.approveTranslation(postId, locale),
      onSuccess: invalidate,
    }),
  };
};

export const useDeletePost = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: content.deletePost,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: contentKeys.posts() }),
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
  });
};

export const useCreateCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: content.createCategory,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: contentKeys.categories() }),
  });
};

// ── Authors ────────────────────────────────────────────────────────────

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
  });
};

// ── Pages & FAQs ───────────────────────────────────────────────────────

/** Only fires once a path has been submitted from the lookup box. */
/** `url` is whatever the editor pasted; the API resolves it to a managed page. */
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
    }),
    updatePageStatus: useMutation({
      mutationFn: ({
        pageId,
        ...args
      }: Parameters<typeof content.updatePageStatus>[1] & {
        pageId: Page["id"];
      }) => content.updatePageStatus(pageId, args),
      onSuccess: invalidate,
    }),
    savePageTranslation: useMutation({
      mutationFn: ({
        pageId,
        ...args
      }: Parameters<typeof content.upsertPageTranslation>[1] & {
        pageId: Page["id"];
      }) => content.upsertPageTranslation(pageId, args),
      onSuccess: invalidate,
    }),
    createFaq: useMutation({
      mutationFn: ({
        pageId,
        ...args
      }: Parameters<typeof content.createFaq>[1] & { pageId: Page["id"] }) =>
        content.createFaq(pageId, args),
      onSuccess: invalidate,
    }),
    saveFaq: useMutation({
      mutationFn: ({
        faqId,
        ...args
      }: Parameters<typeof content.upsertFaqTranslation>[1] & {
        faqId: string;
      }) => content.upsertFaqTranslation(faqId, args),
      onSuccess: invalidate,
    }),
    reorderFaqs: useMutation({
      mutationFn: ({
        pageId,
        faqIds,
      }: {
        pageId: Page["id"];
        faqIds: string[];
      }) => content.reorderFaqs(pageId, { faqIds }),
      onSuccess: invalidate,
    }),
    deleteFaq: useMutation({
      mutationFn: content.deleteFaq,
      onSuccess: invalidate,
    }),
  };
};
