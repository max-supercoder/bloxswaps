"use client";

import type { Document } from "@contentful/rich-text-types";
import { ContentfulRichText } from "./RichText";

interface CtaButtonProps {
  url: string;
  content?: {
    json: Document;
  } | null;
  // Inline entries render inside a paragraph — skip the block wrapper to keep valid HTML
  inline?: boolean;
}

export function CtaButton({ url, content, inline = false }: CtaButtonProps) {
  // Handle edge case: missing URL
  if (!url) {
    console.warn("CTA button missing URL");
    return null;
  }

  // Determine link type
  const isExternal = url.startsWith("http://") || url.startsWith("https://");

  const anchor = (
    <a
      className="inline-flex items-center justify-center rounded-md bg-btn-grad px-8 py-3 text-lg font-semibold text-white transition-opacity duration-200 shadow-lg hover:opacity-90 hover:shadow-xl"
      href={url}
      {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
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
    </a>
  );

  if (inline) {
    return anchor;
  }

  return <div className="my-6 flex justify-center">{anchor}</div>;
}
