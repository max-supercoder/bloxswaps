import {
  listAuthorOptions,
  listCategoryOptions,
} from "../../../../lib/admin/posts";
import { CreatePostForm } from "./_components/CreatePostForm";

export default async function NewPostPage() {
  const [authors, categories] = await Promise.all([
    listAuthorOptions(),
    listCategoryOptions(),
  ]);

  return <CreatePostForm authors={authors} categories={categories} />;
}
