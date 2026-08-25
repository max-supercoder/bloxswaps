"use client";

import { FIELD_INPUT_CLASS } from "@cms/constants/admin";
import type { SocialLink } from "@cms/lib/admin/authors";
import { Button, cn } from "@heroui/react";
import { PlusIcon, TrashIcon } from "@phosphor-icons/react/dist/ssr";

/// Platform label plus URL, added and removed a row at a time. The label names the network, so a
/// writer joining a new platform needs no code change.
export function SocialLinkRows({
  links,
  onChange,
}: {
  links: SocialLink[];
  onChange: (links: SocialLink[]) => void;
}) {
  const update = (index: number, patch: Partial<SocialLink>) =>
    onChange(
      links.map((link, position) =>
        position === index ? { ...link, ...patch } : link,
      ),
    );

  return (
    <div className="flex flex-col gap-2">
      {links.map((link, index) => (
        <div
          className="flex items-center gap-2"
          // Index, because both fields are editable and neither is a stable identity — keying on
          // the URL would remount the row on every keystroke and lose focus.
          // biome-ignore lint/suspicious/noArrayIndexKey: no stable id on an unsaved row
          key={index}
        >
          <input
            aria-label="Platform label"
            className={cn(FIELD_INPUT_CLASS, "w-32 shrink-0")}
            onChange={(event) => update(index, { label: event.target.value })}
            placeholder="Platform"
            value={link.label}
          />
          <input
            aria-label="Profile URL"
            className={cn(FIELD_INPUT_CLASS, "font-mono")}
            onChange={(event) => update(index, { url: event.target.value })}
            placeholder="https://…"
            value={link.url}
          />
          <button
            aria-label="Remove link"
            className="shrink-0 text-foreground/40 transition-colors hover:text-danger"
            onClick={() =>
              onChange(links.filter((_, position) => position !== index))
            }
            type="button"
          >
            <TrashIcon size={15} />
          </button>
        </div>
      ))}

      <Button
        className="self-start"
        onPress={() => onChange([...links, { label: "", url: "" }])}
        size="sm"
        variant="ghost"
      >
        <PlusIcon size={13} weight="bold" />
        Add link
      </Button>
    </div>
  );
}
