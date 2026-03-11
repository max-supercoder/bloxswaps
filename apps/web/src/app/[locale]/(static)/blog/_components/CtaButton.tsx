"use client";

import type { Document } from "@contentful/rich-text-types";
import { Button } from "@heroui/react";
import { ContentfulRichText } from "./RichText";

interface CtaButtonProps {
  url: string;
  content?: {
    json: Document;
  } | null;
}

export function CtaButton({ url, content }: CtaButtonProps) {
  // Handle edge case: missing URL
  if (!url) {
    console.warn("CTA button missing URL");
    return null;
  }

  // Determine link type
  const isExternal = url.startsWith("http://") || url.startsWith("https://");

  return (
    <div className="my-6 flex justify-center">
      <Button
        as="a"
        href={url}
        className="bg-btn-grad text-white font-semibold px-8 py-3 text-lg hover:opacity-90 transition-opacity duration-200 shadow-lg hover:shadow-xl"
        size="lg"
        {...(isExternal
          ? { target: "_blank", rel: "noopener noreferrer" }
          : {})}
      >
        {content?.json ? (
          <ContentfulRichText
            json={content.json}
            options={{
              renderNode: {
                // Override paragraph to inline text (no margins)
                paragraph: (_node, children) => <span>{children}</span>,
              },
            }}
          />
        ) : (
          "Click Here"
        )}
      </Button>
    </div>
  );
}
