"use client";

import { type Giveaway, GiveawayTaskType } from "@bloxswaps/database";
import type {
  GiveawayItemRequestDto,
  GiveawayTaskRequestDto,
  ItemDetailsQuantityResponseDto,
} from "@bloxswaps/dto";
import {
  Button,
  Calendar,
  cn,
  DateField,
  DatePicker,
  Input,
  ListBox,
  NumberField,
  SearchField,
  Select,
  Spinner,
  TextField,
} from "@heroui/react";
import { getLocalTimeZone, now } from "@internationalized/date";
import {
  PlusIcon,
  TicketIcon,
  TrashIcon,
  TrophyIcon,
} from "@phosphor-icons/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import flags from "@web/src/constants/flags";
import Image from "next/image";
import { useMemo, useState } from "react";
import {
  fromDateValue,
  isValidTaskUrl,
  TASK_TYPE_LABELS,
  toDateValue,
} from "./giveaway-form.shared";

export interface PrizeDraft {
  itemDetailsId: GiveawayItemRequestDto["itemDetailsId"];
  quantity: GiveawayItemRequestDto["quantity"];
}

export interface TaskDraft {
  type: GiveawayTaskType;
  description: GiveawayTaskRequestDto["description"];
  // Raw form text, parsed to the DTO's number on submit
  entries: string;
  url: GiveawayTaskRequestDto["url"];
}

export const EMPTY_TASK: TaskDraft = {
  type: GiveawayTaskType.YOUTUBE_LIKE,
  description: "",
  entries: "1",
  url: "",
};

export const FIELD_INPUT_CLASS =
  "w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 outline-none transition-colors focus:border-accent/70";

// HeroUI's NumberField.Group is already the styled field box (border + bg + shadow). Align it
// with the other inputs and drop the default shadow; the inner NumberField.Input stays transparent.
export const NUMBER_FIELD_GROUP_CLASS =
  "flex items-center rounded-md border border-border/50 bg-background shadow-none focus-within:border-accent/70";

export function Field({
  label,
  icon,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the control is passed in as children
    <label className="block space-y-1.5">
      <span className="flex items-center gap-1.5 text-xs font-bold text-white">
        {icon}
        {label}
      </span>
      {children}
    </label>
  );
}

export function DateTimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Date | null;
  onChange: (value: Date | null) => void;
}) {
  return (
    <Field label={label}>
      <DatePicker
        aria-label={label}
        granularity="minute"
        hourCycle={12}
        placeholderValue={now(getLocalTimeZone())}
        value={value ? toDateValue(value) : null}
        onChange={(next) => onChange(next ? fromDateValue(next) : null)}
      >
        <DateField.Group
          className={cn(FIELD_INPUT_CLASS, "flex min-w-0 items-center gap-1")}
        >
          {/* Segments are flex children, without min-w-0 they refuse to shrink and overflow the row */}
          <DateField.Input className="flex min-w-0 flex-1">
            {(segment) => <DateField.Segment segment={segment} />}
          </DateField.Input>
          <DateField.Suffix>
            <DatePicker.Trigger className="text-gray-400 transition-colors hover:text-white">
              <DatePicker.TriggerIndicator />
            </DatePicker.Trigger>
          </DateField.Suffix>
        </DateField.Group>
        <DatePicker.Popover className="rounded-md border border-border/50 bg-overlay p-3 text-white">
          <Calendar aria-label={label}>
            <Calendar.Header>
              <Calendar.YearPickerTrigger>
                <Calendar.YearPickerTriggerHeading />
                <Calendar.YearPickerTriggerIndicator />
              </Calendar.YearPickerTrigger>
              <Calendar.NavButton slot="previous" />
              <Calendar.NavButton slot="next" />
            </Calendar.Header>
            <Calendar.Grid>
              <Calendar.GridHeader>
                {(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
              </Calendar.GridHeader>
              <Calendar.GridBody>
                {(date) => <Calendar.Cell date={date} />}
              </Calendar.GridBody>
            </Calendar.Grid>
          </Calendar>
        </DatePicker.Popover>
      </DatePicker>
    </Field>
  );
}

export function LanguageField({
  value,
  onChange,
}: {
  value: Giveaway["languageCode"];
  onChange: (value: Giveaway["languageCode"]) => void;
}) {
  return (
    <Field label="Language">
      <Select
        aria-label="Language"
        className="w-full"
        value={value}
        onChange={(next) => onChange(next as Giveaway["languageCode"])}
      >
        <Select.Trigger className={FIELD_INPUT_CLASS}>
          <Select.Value />
          <Select.Indicator className="text-gray-500" />
        </Select.Trigger>
        <Select.Popover className="rounded-md border border-border/50 bg-overlay text-white">
          <ListBox>
            {flags.map((flag) => (
              <ListBox.Item
                key={flag.locale}
                id={flag.locale}
                textValue={flag.name}
              >
                {flag.name}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>
    </Field>
  );
}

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
  itemsMap: Map<
    ItemDetailsQuantityResponseDto["id"],
    ItemDetailsQuantityResponseDto
  >;
  prizes: PrizeDraft[];
  onAdd: (itemDetailsId: GiveawayItemRequestDto["itemDetailsId"]) => void;
  onRemove: (itemDetailsId: GiveawayItemRequestDto["itemDetailsId"]) => void;
  onQuantityChange: (
    itemDetailsId: GiveawayItemRequestDto["itemDetailsId"],
    quantity: GiveawayItemRequestDto["quantity"],
  ) => void;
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
                    isSelected && "bg-surface/40",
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
                <NumberField
                  aria-label="Quantity"
                  className="w-16"
                  minValue={1}
                  step={1}
                  value={prize.quantity}
                  onChange={(value) =>
                    onQuantityChange(
                      prize.itemDetailsId,
                      Number.isNaN(value) ? 1 : Math.max(1, value),
                    )
                  }
                >
                  <NumberField.Group className={NUMBER_FIELD_GROUP_CLASS}>
                    <NumberField.Input className="w-full px-2 py-1.5 text-center text-xs" />
                  </NumberField.Group>
                </NumberField>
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
            <Select
              aria-label="Task type"
              className="w-full self-start"
              value={task.type}
              onChange={(value) =>
                onChange(index, {
                  type: value as GiveawayTaskType,
                })
              }
            >
              <Select.Trigger className={FIELD_INPUT_CLASS}>
                <Select.Value />
                <Select.Indicator className="text-gray-500" />
              </Select.Trigger>
              <Select.Popover className="rounded-md border border-border/50 bg-overlay text-white">
                <ListBox>
                  {Object.values(GiveawayTaskType).map((type) => (
                    <ListBox.Item
                      key={type}
                      id={type}
                      textValue={TASK_TYPE_LABELS[type]}
                    >
                      {TASK_TYPE_LABELS[type]}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>

            <div className="space-y-1.5">
              <TextField
                aria-label="Description"
                value={task.description}
                onChange={(value) => onChange(index, { description: value })}
              >
                <Input
                  className={FIELD_INPUT_CLASS}
                  placeholder="Description (e.g. Like our latest video)"
                  type="text"
                />
              </TextField>
              <TextField
                aria-label="URL"
                isInvalid={urlInvalid}
                value={task.url}
                onChange={(value) => onChange(index, { url: value })}
              >
                <Input
                  className={FIELD_INPUT_CLASS}
                  placeholder="https://..."
                  type="url"
                />
                {urlInvalid ? (
                  <span className="text-[11px] text-red-400">
                    Must be a valid URL starting with http(s)://
                  </span>
                ) : null}
              </TextField>
            </div>

            <div className="relative self-start">
              <TicketIcon
                className="pointer-events-none absolute start-2.5 top-1/2 z-10 -translate-y-1/2 text-accent"
                size={14}
              />
              <NumberField
                aria-label="Entries"
                className="w-full"
                minValue={1}
                step={1}
                value={task.entries === "" ? Number.NaN : Number(task.entries)}
                onChange={(value) =>
                  onChange(index, {
                    entries: Number.isNaN(value) ? "" : String(value),
                  })
                }
              >
                <NumberField.Group className={NUMBER_FIELD_GROUP_CLASS}>
                  <NumberField.Input
                    className="w-full ps-7 text-xs"
                    placeholder="10"
                  />
                </NumberField.Group>
              </NumberField>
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
