"use client";

import { Chip, Table } from "@heroui/react";

/// Rows are shaped on the server: the client renders strings, never Prisma models or Date objects,
/// so nothing crosses the boundary that the table does not draw.
export interface PostRow {
  id: string;
  title: string;
  author: string;
  category: string;
  locale: string;
  status: "DRAFT" | "IN_REVIEW" | "SCHEDULED" | "PUBLISHED";
  modified: string;
  isFeatured: boolean;
}

const STATUS_COLOR = {
  DRAFT: "default",
  IN_REVIEW: "warning",
  SCHEDULED: "accent",
  PUBLISHED: "success",
} as const;

export function PostTable({ posts }: { posts: PostRow[] }) {
  return (
    <Table>
      <Table.ScrollContainer>
        <Table.Content aria-label="Posts" className="min-w-[900px]">
          <Table.Header>
            <Table.Column id="title" isRowHeader>
              Title
            </Table.Column>
            <Table.Column id="author">Author</Table.Column>
            <Table.Column id="category">Category</Table.Column>
            <Table.Column id="locale">Locale</Table.Column>
            <Table.Column id="status">Status</Table.Column>
            <Table.Column id="modified">Modified</Table.Column>
          </Table.Header>
          <Table.Body
            items={posts}
            renderEmptyState={() => "No posts match the current filters."}
          >
            {(post) => (
              // React Aria renders a row with `href` as a link, which is the mockup's whole-row click.
              <Table.Row href={`/posts/${post.id}`}>
                <Table.Cell>
                  <span className="font-medium">{post.title}</span>
                  {post.isFeatured && (
                    <Chip className="ml-2" color="accent" size="sm">
                      Featured
                    </Chip>
                  )}
                </Table.Cell>
                <Table.Cell>{post.author}</Table.Cell>
                <Table.Cell>{post.category}</Table.Cell>
                <Table.Cell>
                  <span className="font-semibold text-white/50 text-xs">
                    {post.locale.toUpperCase()}
                  </span>
                </Table.Cell>
                <Table.Cell>
                  <Chip color={STATUS_COLOR[post.status]} size="sm">
                    {post.status.replace("_", " ")}
                  </Chip>
                </Table.Cell>
                <Table.Cell>{post.modified}</Table.Cell>
              </Table.Row>
            )}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}
