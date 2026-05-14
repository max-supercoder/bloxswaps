"use client";

import { cn, Popover } from "@heroui/react";
import { MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";

interface TableSearchPopoverProps {
  label?: string;
  ariaLabel?: string;
  placeholder: string;
  title: string;
  value: string;
  onChange: (value: string) => void;
}

export function TableSearchPopover({
  label,
  ariaLabel,
  placeholder,
  title,
  value,
  onChange,
}: TableSearchPopoverProps) {
  const isActive = value.length > 0;
  const iconOnly = !label;

  return (
    <Popover>
      <Popover.Trigger>
        <button
          aria-label={ariaLabel ?? label ?? title}
          className={cn(
            "group inline-flex items-center text-inherit transition-all hover:bg-white/[0.05]",
            iconOnly
              ? "size-7 justify-center rounded-lg"
              : "-my-1 -ml-2 gap-1.5 rounded-xl px-2 py-1.5",
            isActive &&
              "bg-white/[0.05] text-white ring-1 ring-inset ring-white/10",
          )}
          type="button"
        >
          {label ? (
            <span className="text-xs font-semibold tracking-[0.01em]">
              {label}
            </span>
          ) : null}
          <MagnifyingGlassIcon
            className="opacity-55 transition-opacity group-hover:opacity-80"
            size={iconOnly ? 14 : 11}
          />
        </button>
      </Popover.Trigger>
      <Popover.Content
        className="w-72 rounded-[22px] border border-border bg-overlay/95 p-0 text-foreground shadow-[0_28px_80px_-32px_rgba(0,0,0,0.95)] backdrop-blur-xl"
        placement="bottom start"
      >
        <Popover.Dialog className="p-0">
          <div className="border-b border-white/6 px-4 py-3">
            <span className="text-[11px] font-semibold tracking-[0.01em] text-foreground/80">
              {title}
            </span>
          </div>
          <div className="p-2">
            <div
              className={cn(
                "flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2 transition-colors focus-within:border-accent/40",
                isActive && "border-white/20",
              )}
            >
              <MagnifyingGlassIcon
                className="shrink-0 text-foreground/50"
                size={14}
              />
              <input
                aria-label={title}
                autoComplete="off"
                autoFocus
                className="min-w-0 flex-1 bg-transparent font-mono text-xs text-foreground/90 outline-none placeholder:text-foreground/40"
                placeholder={placeholder}
                spellCheck={false}
                type="text"
                value={value}
                onChange={(event) => onChange(event.target.value)}
              />
              {isActive ? (
                <button
                  aria-label="Clear search"
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-foreground/50 transition-colors hover:bg-white/10 hover:text-foreground"
                  type="button"
                  onClick={() => onChange("")}
                >
                  <XIcon size={12} weight="bold" />
                </button>
              ) : null}
            </div>
          </div>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
