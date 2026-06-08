"use client";

import { GiveawayTaskType } from "@bloxswaps/database";
import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import { Button, cn, SearchField, Spinner } from "@heroui/react";
import {
  PlusIcon,
  TicketIcon,
  TrashIcon,
  TrophyIcon,
} from "@phosphor-icons/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import Image from "next/image";
import { useMemo, useState } from "react";
import { isValidTaskUrl, TASK_TYPE_LABELS } from "./giveaway-form.shared";

export interface PrizeDraft {
  itemDetailsId: string;
  quantity: number;
}

export interface TaskDraft {
  type: GiveawayTaskType;
  description: string;
  entries: string;
  url: string;
}

export const EMPTY_TASK: TaskDraft = {
  type: GiveawayTaskType.YOUTUBE_LIKE,
  description: "",
  entries: "",
  url: "",
};

export function ItemThumb({
  meta,
  size = 36,
}: {
  meta?: ItemDetailsQuantityResponseDto;
  size?: number;
}) {
  return (
    <Image
      alt={meta?.displayName ?? "Item"}
      className="rounded bg-overlay object-contain"
      height={size}
      src={meta?.image || fallbackImage}
      width={size}
    />
  );
}

interface PrizePickerProps {
  items: ItemDetailsQuantityResponseDto[];
  itemsMap: Map<string, ItemDetailsQuantityResponseDto>;
  prizes: PrizeDraft[];
  onAdd: (itemDetailsId: string) => void;
  onRemove: (itemDetailsId: string) => void;
  onQuantityChange: (itemDetailsId: string, quantity: number) => void;
  isLoading?: boolean;
  emptyHint: string;
}

export function PrizePicker({
  items,
  itemsMap,
  prizes,
  onAdd,
  onRemove,
  onQuantityChange,
  isLoading = false,
  emptyHint,
}: PrizePickerProps) {
  const [search, setSearch] = useState("");

  const filteredItems = useMemo(() => {
    const query = search.toLowerCase().trim();
    if (!query) return items;
    return items.filter(
      (item) =>
        item.displayName.toLowerCase().includes(query) ||
        item.type.toLowerCase().includes(query) ||
        item.rarity.toLowerCase().includes(query),
    );
  }, [items, search]);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <SearchField
          aria-label="Search items by name, type, or rarity"
          className="w-full"
          fullWidth
          value={search}
          variant="secondary"
          onChange={setSearch}
        >
          <SearchField.Group className="flex h-11 items-center rounded-md border border-border/50 bg-background transition-colors focus-within:border-accent/70">
            <SearchField.SearchIcon className="ms-3 h-4 w-4 text-gray-500" />
            <SearchField.Input
              className="min-w-0 flex-1 bg-transparent px-3 text-xs text-white placeholder:text-gray-500/70 outline-none"
              placeholder="Search items by name, type, or rarity..."
            />
            {search ? (
              <SearchField.ClearButton
                aria-label="Clear search"
                className="me-2 h-6 w-6 rounded text-gray-400 transition-colors hover:text-white"
                onPress={() => setSearch("")}
              />
            ) : null}
          </SearchField.Group>
        </SearchField>

        <div className="max-h-[360px] overflow-y-auto rounded-md border border-border/40 bg-background">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Spinner color="current" size="sm" />
              <span className="ml-3 text-sm text-gray-400">
                Loading items...
              </span>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="py-12 text-center text-sm text-gray-500">
              {search ? "No items match your search" : "No items found"}
            </div>
          ) : (
            filteredItems.map((item) => {
              const isSelected = prizes.some(
                (p) => p.itemDetailsId === item.id,
              );
              return (
                <button
                  key={item.id}
                  className={cn(
                    "flex w-full items-center gap-3 border-b border-border/20 px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-surface/30",
                    isSelected && "border-l-2 border-l-accent bg-surface/40",
                  )}
                  type="button"
                  onClick={() => onAdd(item.id)}
                >
                  <ItemThumb meta={item} />
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-white">
                      {item.displayName}
                    </span>
                    <span className="text-[11px] text-gray-500">
                      {item.rarity} · {item.type}
                    </span>
                  </div>
                  {isSelected ? (
                    <span className="shrink-0 text-[10px] font-semibold text-accent">
                      ADDED
                    </span>
                  ) : (
                    <PlusIcon className="shrink-0 text-gray-500" size={16} />
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="space-y-3">
        {prizes.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-16 text-gray-500">
            <TrophyIcon className="mb-3 opacity-30" size={48} />
            <p className="text-sm">{emptyHint}</p>
          </div>
        ) : (
          prizes.map((prize) => {
            const meta = itemsMap.get(prize.itemDetailsId);
            return (
              <div
                key={prize.itemDetailsId}
                className="flex items-center gap-3 rounded-md border border-border/40 bg-background p-3"
              >
                <ItemThumb meta={meta} size={40} />
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-white">
                    {meta?.displayName ?? prize.itemDetailsId}
                  </span>
                  {meta ? (
                    <span className="text-[11px] text-gray-500">
                      {meta.rarity} · {meta.type}
                    </span>
                  ) : null}
                </div>
                <input
                  aria-label="Quantity"
                  className="w-16 rounded-md border border-border/50 bg-overlay px-2 py-1.5 text-center text-xs text-white outline-none focus:border-accent/70"
                  min="1"
                  step="1"
                  type="number"
                  value={prize.quantity}
                  onChange={(e) =>
                    onQuantityChange(
                      prize.itemDetailsId,
                      Math.max(1, parseInt(e.target.value, 10) || 1),
                    )
                  }
                />
                <Button
                  isIconOnly
                  aria-label="Remove prize"
                  className="h-8 w-8 min-w-0 border border-border/50 bg-overlay text-red-400 hover:bg-red-500/10"
                  size="sm"
                  onPress={() => onRemove(prize.itemDetailsId)}
                >
                  <TrashIcon size={15} />
                </Button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

interface TaskRowsEditorProps {
  tasks: TaskDraft[];
  onChange: (index: number, patch: Partial<TaskDraft>) => void;
  onRemove: (index: number) => void;
  // Remove is disabled while the row count is at or below this floor.
  minRows?: number;
  rowClassName?: string;
}

export function TaskRowsEditor({
  tasks,
  onChange,
  onRemove,
  minRows = 0,
  rowClassName,
}: TaskRowsEditorProps) {
  return (
    <div className="space-y-3">
      {tasks.map((task, index) => {
        const urlInvalid =
          task.url.trim().length > 0 && !isValidTaskUrl(task.url);
        return (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: rows have no stable id
            key={index}
            className={cn(
              "grid grid-cols-1 gap-3 rounded-md border border-border/40 bg-background p-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,2fr)_90px_auto]",
              rowClassName,
            )}
          >
            <select
              aria-label="Task type"
              className="w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70"
              value={task.type}
              onChange={(e) =>
                onChange(index, {
                  type: e.target.value as GiveawayTaskType,
                })
              }
            >
              {Object.values(GiveawayTaskType).map((type) => (
                <option key={type} value={type}>
                  {TASK_TYPE_LABELS[type]}
                </option>
              ))}
            </select>

            <div className="space-y-1.5">
              <input
                className="w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70"
                placeholder="Description (e.g. Like our latest video)"
                type="text"
                value={task.description}
                onChange={(e) =>
                  onChange(index, { description: e.target.value })
                }
              />
              <input
                className="w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70"
                placeholder="https://..."
                type="url"
                value={task.url}
                onChange={(e) => onChange(index, { url: e.target.value })}
              />
              {urlInvalid ? (
                <span className="text-[11px] text-red-400">
                  Must be a valid URL starting with http(s)://
                </span>
              ) : null}
            </div>

            <div className="relative self-start">
              <TicketIcon
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-accent"
                size={14}
              />
              <input
                aria-label="Entries"
                className="w-full rounded-md border border-border/50 bg-background px-3 py-2.5 pl-7 text-xs text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70"
                min="1"
                placeholder="10"
                step="1"
                type="number"
                value={task.entries}
                onChange={(e) => onChange(index, { entries: e.target.value })}
              />
            </div>

            <Button
              isIconOnly
              aria-label="Remove task"
              className="h-10 w-10 min-w-0 self-start border border-border/50 bg-overlay text-red-400 hover:bg-red-500/10 disabled:opacity-40"
              isDisabled={tasks.length <= minRows}
              size="sm"
              onPress={() => onRemove(index)}
            >
              <TrashIcon size={16} />
            </Button>
          </div>
        );
      })}
    </div>
  );
}
