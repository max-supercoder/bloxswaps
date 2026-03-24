"use client";

import { useCallback, useState } from "react";
import { triggerTranslation } from "../actions";

interface Blog {
  id: string;
  title: string;
  slug: string;
  firstPublishedAt: string | null;
}

type Status = "idle" | "loading" | "success" | "error";

export default function TranslateDashboard({ blogs }: { blogs: Blog[] }) {
  const [statuses, setStatuses] = useState<Record<string, Status>>({});
  const [messages, setMessages] = useState<Record<string, string>>({});

  const handleTranslate = useCallback(async (entryId: string) => {
    setStatuses((s) => ({ ...s, [entryId]: "loading" }));
    setMessages((m) => ({ ...m, [entryId]: "" }));

    try {
      const result = await triggerTranslation(entryId);
      setStatuses((s) => ({ ...s, [entryId]: "success" }));
      setMessages((m) => ({
        ...m,
        [entryId]: `Translated to ${result.translated.length} languages`,
      }));
    } catch (err) {
      setStatuses((s) => ({ ...s, [entryId]: "error" }));
      setMessages((m) => ({
        ...m,
        [entryId]: err instanceof Error ? err.message : "Failed",
      }));
    }
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-16">
      <h1 className="mb-8 text-2xl font-bold text-white">
        Translate English Blogs
      </h1>
      <p className="mb-6 text-sm text-white/50">
        {blogs.length} English blogs found
      </p>
      <div className="space-y-3">
        {blogs.map((blog) => (
          <div
            key={blog.id}
            className="flex items-center justify-between rounded-lg border border-blueGrey/10 bg-dark-blue-two p-4"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-white">{blog.title}</p>
              <p className="text-xs text-white/50">{blog.slug}</p>
            </div>
            <div className="ml-4 flex shrink-0 items-center gap-3">
              {messages[blog.id] && (
                <span
                  className={`text-xs ${statuses[blog.id] === "error" ? "text-red-400" : "text-green-400"}`}
                >
                  {messages[blog.id]}
                </span>
              )}
              <button
                type="button"
                onClick={() => handleTranslate(blog.id)}
                disabled={statuses[blog.id] === "loading"}
                className="rounded-lg bg-primary-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {statuses[blog.id] === "loading"
                  ? "Translating..."
                  : "Translate"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
