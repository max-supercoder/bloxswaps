"use client";

import { ItemGroupType } from "@bloxswaps/database";
import type {
  ItemDetailsQuantityResponseDto,
  ItemGroupResponseDto,
} from "@bloxswaps/dto";
import {
  Button,
  Card,
  cn,
  SearchField,
  Spinner,
  Switch,
  toast,
} from "@heroui/react";
import {
  ArrowsClockwiseIcon,
  CheckIcon,
  PlusIcon,
  StackIcon,
  TrashIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useAdminItemGroupsQuery } from "@web/src/hooks/admin/useAdminItemGroupsQuery";
import { useAdminItemsQuery } from "@web/src/hooks/admin/useAdminItemsQuery";
import {
  useCreateItemGroup,
  useDeleteItemGroup,
  useUpdateItemGroup,
} from "@web/src/hooks/admin/useAdminMutations";
import { motion } from "motion/react";
import Image from "next/image";
import { useMemo, useState } from "react";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";
import { revalidateValuePages } from "./actions";

const INPUT_CLASSNAME =
  "w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70";

// SET groups are official MM2 sets — created and owned by the system, not editable here.
const CREATABLE_TYPES: ItemGroupType[] = [
  ItemGroupType.CUSTOM,
  ItemGroupType.CHROMA,
  ItemGroupType.COLOR_VARIANT,
  ItemGroupType.YEARLY_VARIANT,
];

const TYPE_LABELS: Record<ItemGroupType, string> = {
  [ItemGroupType.SET]: "Official Set",
  [ItemGroupType.CHROMA]: "Chroma",
  [ItemGroupType.COLOR_VARIANT]: "Color Variant",
  [ItemGroupType.YEARLY_VARIANT]: "Yearly Variant",
  [ItemGroupType.CUSTOM]: "Custom",
};

export default function ItemGroupManagement() {
  const { data: groups, isPending: isLoadingGroups } =
    useAdminItemGroupsQuery();
  const { data: items, isPending: isLoadingItems } = useAdminItemsQuery();
  const createGroup = useCreateItemGroup();
  const updateGroup = useUpdateItemGroup();
  const deleteGroup = useDeleteItemGroup();

  const [editingId, setEditingId] = useState<ItemGroupResponseDto["id"] | null>(
    null,
  );
  const [name, setName] = useState("");
  const [type, setType] = useState<ItemGroupType>(ItemGroupType.CUSTOM);
  const [isPublic, setIsPublic] = useState(true);
  const [selectedIds, setSelectedIds] = useState<
    Set<ItemDetailsQuantityResponseDto["id"]>
  >(new Set());
  const [search, setSearch] = useState("");
  const [groupSearch, setGroupSearch] = useState("");
  const [isRevalidating, setIsRevalidating] = useState(false);

  const filteredGroups = useMemo(() => {
    if (!groups) return [];

    const query = groupSearch.toLowerCase().trim();
    if (!query) return groups;

    return groups.filter(
      (group) =>
        group.name.toLowerCase().includes(query) ||
        TYPE_LABELS[group.type].toLowerCase().includes(query),
    );
  }, [groups, groupSearch]);

  const filteredItems = useMemo(() => {
    if (!items) return [];

    const query = search.toLowerCase().trim();
    if (!query) return items;

    return items.filter(
      (item) =>
        item.displayName.toLowerCase().includes(query) ||
        item.type.toLowerCase().includes(query) ||
        item.rarity.toLowerCase().includes(query),
    );
  }, [items, search]);

  const selectedItems = useMemo(
    () => (items ?? []).filter((item) => selectedIds.has(item.id)),
    [items, selectedIds],
  );

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setType(ItemGroupType.CUSTOM);
    setIsPublic(true);
    setSelectedIds(new Set());
    setSearch("");
  };

  const handleEdit = (group: ItemGroupResponseDto) => {
    setEditingId(group.id);
    setName(group.name);
    setType(group.type);
    setIsPublic(group.isPublic);
    setSelectedIds(new Set(group.items.map((item) => item.id)));
    setSearch("");
  };

  const toggleItem = (item: ItemDetailsQuantityResponseDto) => {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      if (next.has(item.id)) {
        next.delete(item.id);
      } else {
        next.add(item.id);
      }
      return next;
    });
  };

  const handleSave = () => {
    const itemIds = [...selectedIds];
    if (!name.trim() || itemIds.length < 2) return;

    if (editingId) {
      updateGroup.mutate(
        { id: editingId, dto: { name: name.trim(), isPublic, itemIds } },
        { onSuccess: resetForm },
      );
    } else {
      createGroup.mutate(
        { name: name.trim(), type, isPublic, itemIds },
        { onSuccess: resetForm },
      );
    }
  };

  const handleDelete = (group: ItemGroupResponseDto) => {
    deleteGroup.mutate(group.id, {
      onSuccess: () => {
        if (editingId === group.id) resetForm();
      },
    });
  };

  const handleRevalidate = async () => {
    setIsRevalidating(true);
    try {
      await revalidateValuePages();
      toast.success("Value pages refreshed", {
        description: "Similar items now reflect your latest changes",
      });
    } catch (error) {
      toast.danger("Refresh failed", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setIsRevalidating(false);
    }
  };

  const isSaving = createGroup.isPending || updateGroup.isPending;
  const isFormValid = name.trim().length > 0 && selectedIds.size >= 2;

  return (
    <motion.div
      animate="show"
      className="space-y-6"
      initial="hidden"
      variants={ADMIN_ANIMATION_VARIANTS.container}
    >
      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Card className="border border-border/50 bg-overlay p-6 shadow-2xl shadow-black/30">
          <div className="mb-6 flex items-start flex-col md:flex-row justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-linear-to-r from-accent/20 to-[#D31027]/20 p-2">
                <StackIcon className="text-accent" size={20} />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">
                  Similar Item Groups
                </h3>
                <p className="text-sm text-gray-400">
                  Group items together so they show under "Similar Items" on
                  each value page
                </p>
              </div>
            </div>

            <Button
              className="h-9 shrink-0 border border-border/50 bg-background px-3 text-xs font-medium text-white transition-colors hover:border-accent/70"
              isPending={isRevalidating}
              onPress={handleRevalidate}
            >
              {({ isPending }) => (
                <>
                  <ArrowsClockwiseIcon
                    className={cn(isPending && "animate-spin")}
                    size={14}
                  />
                  {isPending ? "Refreshing..." : "Refresh value pages"}
                </>
              )}
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">
                  Existing groups
                </span>
                <Button
                  className="h-8 border border-border/50 bg-background px-3 text-xs font-medium text-white transition-colors hover:border-accent/70"
                  isDisabled={editingId === null && name === ""}
                  onPress={resetForm}
                >
                  <PlusIcon size={14} />
                  New group
                </Button>
              </div>

              <SearchField
                aria-label="Search groups"
                className="w-full"
                fullWidth
                value={groupSearch}
                variant="secondary"
                onChange={setGroupSearch}
              >
                <SearchField.Group className="flex h-10 items-center rounded-md border border-border/50 bg-overlay transition-colors focus-within:border-accent/70">
                  <SearchField.SearchIcon className="ms-3 h-4 w-4 text-gray-500" />
                  <SearchField.Input
                    className="min-w-0 flex-1 bg-transparent px-3 text-xs text-white placeholder:text-gray-500/70 outline-none"
                    placeholder="Search groups by name or type..."
                  />
                  {groupSearch ? (
                    <SearchField.ClearButton
                      aria-label="Clear search"
                      className="me-2 h-6 w-6 rounded text-gray-400 transition-colors hover:text-white"
                      onPress={() => setGroupSearch("")}
                    />
                  ) : null}
                </SearchField.Group>
              </SearchField>

              <div className="max-h-[460px] overflow-y-auto rounded-md border border-border/40 bg-background scrollbar-thin scrollbar-track-transparent scrollbar-thumb-[#1A1A1D]">
                {isLoadingGroups ? (
                  <div className="flex items-center justify-center py-12">
                    <Spinner color="current" size="sm" />
                    <span className="ml-3 text-sm text-gray-400">
                      Loading groups...
                    </span>
                  </div>
                ) : !groups || groups.length === 0 ? (
                  <div className="py-12 text-center text-sm text-gray-500">
                    No groups yet. Create one to get started.
                  </div>
                ) : filteredGroups.length === 0 ? (
                  <div className="py-12 text-center text-sm text-gray-500">
                    No groups match your search.
                  </div>
                ) : (
                  filteredGroups.map((group) => {
                    const isSet = group.type === ItemGroupType.SET;
                    return (
                      <div
                        key={group.id}
                        className={cn(
                          "flex items-center gap-3 border-b border-border/20 px-4 py-3 transition-colors last:border-b-0 hover:bg-surface/30",
                          editingId === group.id &&
                            "border-l-2 border-l-accent bg-surface/40",
                        )}
                      >
                        <button
                          className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-not-allowed disabled:opacity-60"
                          disabled={isSet}
                          type="button"
                          onClick={() => handleEdit(group)}
                        >
                          <div className="flex -space-x-2">
                            {group.items
                              .slice(0, 3)
                              .map((item) =>
                                item.image ? (
                                  <Image
                                    key={item.id}
                                    alt={item.displayName}
                                    className="rounded border border-overlay bg-overlay object-contain"
                                    height={28}
                                    src={item.image}
                                    width={28}
                                  />
                                ) : null,
                              )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-medium text-white">
                                {group.name}
                              </span>
                              {!group.isPublic ? (
                                <span className="shrink-0 rounded border border-gray-500/30 bg-gray-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-gray-400">
                                  HIDDEN
                                </span>
                              ) : null}
                            </div>
                            <div className="mt-0.5 flex items-center gap-2">
                              <span className="text-[11px] text-gray-500">
                                {TYPE_LABELS[group.type]}
                              </span>
                              <span className="text-[11px] text-gray-600">
                                .
                              </span>
                              <span className="text-[11px] text-gray-500">
                                {group.items.length} items
                              </span>
                            </div>
                          </div>
                        </button>

                        <Button
                          aria-label="Delete group"
                          className="h-8 w-8 shrink-0 border border-border/50 bg-background text-gray-400 transition-colors hover:border-danger/50 hover:text-danger disabled:opacity-40"
                          isDisabled={isSet || deleteGroup.isPending}
                          onPress={() => handleDelete(group)}
                        >
                          <TrashIcon size={15} />
                        </Button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="space-y-5 rounded-md border border-border/40 bg-background p-4">
              <div>
                <h4 className="text-sm font-medium text-white">
                  {editingId ? "Edit group" : "Create group"}
                </h4>
                <p className="mt-0.5 text-xs text-gray-400">
                  Pick at least two items. They'll appear as similar items on
                  each other's value pages.
                </p>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-white">Name</span>
                <input
                  className={INPUT_CLASSNAME}
                  placeholder="e.g. Chroma Lightbringer"
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-bold text-white">Type</span>
                {editingId ? (
                  <p className="text-xs text-gray-400">{TYPE_LABELS[type]}</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {CREATABLE_TYPES.map((groupType) => (
                      <button
                        key={groupType}
                        className={cn(
                          "rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors",
                          type === groupType
                            ? "border-accent/70 bg-accent/15 text-white"
                            : "border-border/50 bg-overlay text-gray-400 hover:border-border",
                        )}
                        type="button"
                        onClick={() => setType(groupType)}
                      >
                        {TYPE_LABELS[groupType]}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-4 rounded-md border border-border/40 bg-overlay p-3">
                <div>
                  <h5 className="text-sm font-medium text-white">Public</h5>
                  <p className="mt-0.5 text-xs text-gray-400">
                    {isPublic
                      ? "Shown to everyone on value pages"
                      : "Hidden from value pages"}
                  </p>
                </div>
                <Switch
                  aria-label="Group is public"
                  isSelected={isPublic}
                  size="sm"
                  onChange={setIsPublic}
                >
                  {({ isSelected }) => (
                    <Switch.Control
                      className={cn(
                        "border border-white/10 bg-surface transition-colors",
                        isSelected && "border-accent/40 bg-accent",
                      )}
                    >
                      <Switch.Thumb className="bg-white shadow-md" />
                    </Switch.Control>
                  )}
                </Switch>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">Items</span>
                  <span className="text-[11px] text-gray-500">
                    {selectedIds.size} selected
                  </span>
                </div>

                {selectedItems.length > 0 ? (
                  <div className="flex flex-wrap gap-2 rounded-md border border-border/40 bg-overlay p-2">
                    {selectedItems.map((item) => (
                      <span
                        key={item.id}
                        className="flex items-center gap-1.5 rounded-md border border-accent/30 bg-accent/10 py-1 pe-1 ps-1.5 text-[11px] text-white"
                      >
                        {item.image ? (
                          <Image
                            alt={item.displayName}
                            className="rounded bg-overlay object-contain"
                            height={18}
                            src={item.image}
                            width={18}
                          />
                        ) : null}
                        <span className="max-w-30 truncate">
                          {item.displayName}
                        </span>
                        <button
                          aria-label={`Remove ${item.displayName}`}
                          className="flex h-4 w-4 items-center justify-center rounded text-gray-400 transition-colors hover:bg-white/10 hover:text-white"
                          type="button"
                          onClick={() => toggleItem(item)}
                        >
                          <XIcon size={11} weight="bold" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}

                <SearchField
                  aria-label="Search items"
                  className="w-full"
                  fullWidth
                  value={search}
                  variant="secondary"
                  onChange={setSearch}
                >
                  <SearchField.Group className="flex h-10 items-center rounded-md border border-border/50 bg-overlay transition-colors focus-within:border-accent/70">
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

                <div className="max-h-[260px] overflow-y-auto rounded-md border border-border/40 bg-overlay scrollbar-thin scrollbar-track-transparent scrollbar-thumb-[#1A1A1D]">
                  {isLoadingItems ? (
                    <div className="flex items-center justify-center py-10">
                      <Spinner color="current" size="sm" />
                    </div>
                  ) : filteredItems.length === 0 ? (
                    <div className="py-10 text-center text-sm text-gray-500">
                      {search ? "No items match your search" : "No items found"}
                    </div>
                  ) : (
                    filteredItems.map((item) => {
                      const selected = selectedIds.has(item.id);
                      return (
                        <button
                          key={item.id}
                          className={cn(
                            "flex w-full items-center gap-3 border-b border-border/20 px-3 py-2.5 text-left transition-colors last:border-b-0 hover:bg-surface/30",
                            selected && "bg-surface/40",
                          )}
                          type="button"
                          onClick={() => toggleItem(item)}
                        >
                          <div
                            className={cn(
                              "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                              selected
                                ? "border-accent bg-accent text-white"
                                : "border-border/70 bg-background",
                            )}
                          >
                            {selected ? (
                              <CheckIcon size={11} weight="bold" />
                            ) : null}
                          </div>

                          {item.image ? (
                            <Image
                              alt={item.displayName}
                              className="rounded bg-overlay object-contain"
                              height={28}
                              src={item.image}
                              width={28}
                            />
                          ) : null}

                          <div className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-medium text-white">
                              {item.displayName}
                            </span>
                            <span className="text-[11px] text-gray-500">
                              {item.rarity} . {item.type}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                {editingId ? (
                  <Button
                    className="h-11 border border-border/50 bg-background px-4 font-medium text-white transition-colors hover:border-border"
                    onPress={resetForm}
                  >
                    Cancel
                  </Button>
                ) : null}
                <Button
                  className="h-11 flex-1 border border-accent/30 bg-linear-to-r from-accent to-red-600 font-medium text-white shadow-lg transition-all hover:shadow-accent/30"
                  isDisabled={!isFormValid}
                  isPending={isSaving}
                  onPress={handleSave}
                >
                  {({ isPending }) =>
                    isPending
                      ? "Saving..."
                      : editingId
                        ? "Save changes"
                        : "Create group"
                  }
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </motion.div>
    </motion.div>
  );
}
