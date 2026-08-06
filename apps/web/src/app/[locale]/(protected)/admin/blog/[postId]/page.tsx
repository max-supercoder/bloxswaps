import PostEditor from "../../_components/content/blog/editor/PostEditor";

export default async function PostEditorPage({
  params,
}: {
  params: Promise<{ postId: string }>;
}) {
  const { postId } = await params;
  return <PostEditor postId={postId} />;
}
