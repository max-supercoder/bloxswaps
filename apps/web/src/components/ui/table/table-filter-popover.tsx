"use client";

import { cn, Popover, PopoverContent, PopoverTrigger } from "@heroui/react";
import { CheckIcon, FunnelIcon } from "@phosphor-icons/react";

interface TableFilterOption {
  accentClassName?: string;
  key: string;
  label: string;
}

interface TableFilterPopoverProps {
  label: string;
  options: TableFilterOption[];
  selectedKeys: Set<string>;
  title: string;
  onToggle: (key: string, nextSelected: boolean) => void;
}

export function TableFilterPopover({
  label,
  options,
  selectedKeys,
  title,
  onToggle,
}: TableFilterPopoverProps) {
  const totalCount = options.length;
  const selectedCount = selectedKeys.size;
  const isFiltered = selectedCount !== totalCount;

  return (
    <Popover>
      <PopoverTrigger>
        <button
          className={cn(
            "group -my-1 -ml-2 inline-flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-inherit transition-all hover:bg-white/[0.05]",
            isFiltered &&
              "bg-white/[0.05] text-white ring-1 ring-inset ring-white/10",
          )}
          type="button"
        >
          <span className="text-xs font-semibold tracking-[0.01em]">
            {label}
          </span>
          {isFiltered && (
            <span className="rounded-full border border-[#ea384d]/20 bg-[#ea384d]/12 px-1.5 py-0.5 text-[10px] font-bold text-[#ffb4bc]">
              {selectedCount}
            </span>
          )}
          <FunnelIcon
            className="opacity-55 transition-opacity group-hover:opacity-80"
            size={11}
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-64 rounded-[22px] border border-white/10 bg-[#0e1320]/96 p-0 text-white shadow-[0_28px_80px_-32px_rgba(0,0,0,0.95)] backdrop-blur-xl"
        placement="bottom start"
      >
        <div className="border-b border-white/6 px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-semibold tracking-[0.01em] text-white/78">
              {title}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/38">
              {selectedCount}/{totalCount}
            </span>
          </div>
        </div>
        <div className="flex max-h-72 flex-col gap-1 overflow-y-auto p-2">
          {options.map((option) => {
            const isSelected = selectedKeys.has(option.key);

            return (
              <button
                key={option.key}
                aria-pressed={isSelected}
                className={`group flex items-center justify-between rounded-2xl px-3 py-2.5 text-left transition-all ${
                  isSelected
                    ? "bg-white/[0.08] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
                    : "text-white/72 hover:bg-white/[0.04] hover:text-white"
                }`}
                type="button"
                onClick={() => onToggle(option.key, !isSelected)}
              >
                <span className="flex items-center gap-3">
                  <span className="flex size-3 items-center justify-center rounded-full bg-white/[0.03] ring-1 ring-inset ring-white/10">
                    <span
                      className={`size-1.5 rounded-full ${
                        option.accentClassName ?? "bg-white/55"
                      }`}
                    />
                  </span>
                  <span className="text-[13px] font-semibold tracking-[0.01em]">
                    {option.label}
                  </span>
                </span>
                <span
                  className={`flex size-5 items-center justify-center rounded-full border transition-colors ${
                    isSelected
                      ? "border-[#ea384d]/35 bg-[#ea384d]/15 text-[#ffb4bc]"
                      : "border-white/10 bg-white/[0.02] text-transparent group-hover:border-white/18"
                  }`}
                >
                  <CheckIcon size={12} weight="bold" />
                </span>
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
