"use client";

import { Chip, Table } from "@heroui/react";

/// Rows are shaped on the server: the client renders strings and counts, never Prisma models or
/// Date objects, so nothing crosses the boundary that the table does not draw.
export interface PostRow {
  id: string;
  title: string;
  status: "DRAFT" | "IN_REVIEW" | "SCHEDULED" | "PUBLISHED";
  category: string;
  byline: string;
  approvedLocales: number;
  totalLocales: number;
  updated: string;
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
        <Table.Content aria-label="Posts" className="min-w-[860px]">
          <Table.Header>
            <Table.Column id="title" isRowHeader>
              Title
            </Table.Column>
            <Table.Column id="status">Status</Table.Column>
            <Table.Column id="category">Category</Table.Column>
            <Table.Column id="byline">Byline</Table.Column>
            <Table.Column id="locales">Locales</Table.Column>
            <Table.Column id="updated">Updated</Table.Column>
          </Table.Header>
          <Table.Body
            items={posts}
            renderEmptyState={() => "No posts match these filters."}
          >
            {(post) => (
              <Table.Row>
                <Table.Cell>
                  <span className="font-medium">{post.title}</span>
                  {post.isFeatured && (
                    <Chip className="ml-2" color="accent" size="sm">
                      Featured
                    </Chip>
                  )}
                </Table.Cell>
                <Table.Cell>
                  <Chip color={STATUS_COLOR[post.status]} size="sm">
                    {post.status.replace("_", " ")}
                  </Chip>
                </Table.Cell>
                <Table.Cell>{post.category}</Table.Cell>
                <Table.Cell>{post.byline}</Table.Cell>
                <Table.Cell>
                  {post.approvedLocales} / {post.totalLocales}
                </Table.Cell>
                <Table.Cell>{post.updated}</Table.Cell>
              </Table.Row>
            )}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}
