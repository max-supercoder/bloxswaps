"use client";

import { Checkbox, cn, Label, Popover } from "@heroui/react";
import { CaretDownIcon } from "@phosphor-icons/react";
import {
  CHROMA_COLOR,
  CHROMA_CONIC,
  getRarityColor,
} from "@web/src/components/trade/cards/utils/color";
import { ItemRarity } from "@web/src/utils/constants";
import { useTranslations } from "next-intl";
import GlowPanel, { POPOVER_RESET } from "./GlowPanel";

// Highest value first — mirrors the order used by the value-sheet sidebar
const RARITY_ORDER = [
  ItemRarity.UNIQUE,
  ItemRarity.CHROMA,
  ItemRarity.VINTAGE,
  ItemRarity.ANCIENT,
  ItemRarity.GODLY,
  ItemRarity.LEGENDARY,
  ItemRarity.RARE,
  ItemRarity.UNCOMMON,
  ItemRarity.COMMON,
] as const;

const TRIGGER_CLASS =
  "flex h-10 shrink-0 items-center gap-2 rounded-full border border-border bg-overlay px-5 text-[13px] font-medium text-white/70 transition-colors hover:border-white/20 hover:text-white";

function RarityOption({
  id,
  name,
  count,
  rarity,
  isSelected,
  onChange,
}: {
  id: string;
  name: string;
  count: number;
  rarity: string;
  isSelected: boolean;
  onChange: (checked: boolean) => void;
}) {
  const isChroma = rarity === ItemRarity.CHROMA;
  const color = isChroma ? CHROMA_COLOR : getRarityColor(rarity);
  const swatch = isChroma ? CHROMA_CONIC : color;

  return (
    <Checkbox
      className={cn(
        "m-0 flex w-full min-w-full flex-row items-center gap-2.5 rounded-lg border px-2.5 py-1.5 transition-colors",
        isSelected
          ? "border-white/8 bg-white/6"
          : "border-transparent hover:bg-white/3",
      )}
      id={id}
      isSelected={isSelected}
      value={rarity}
      onChange={onChange}
    >
      <Checkbox.Control
        className="size-3 shrink-0 border-1 !rounded-sm transition-colors"
        style={{
          borderColor: color,
          background: isSelected ? swatch : "transparent",
        }}
      />
      <Checkbox.Content className="flex min-w-0 flex-1 flex-row items-center gap-2">
        <span
          className="size-1.5 shrink-0 rounded-full"
          style={{ background: swatch }}
        />
        <Label
          className={cn(
            "truncate text-xs font-medium text-white/40 transition-colors",
            isSelected && "font-semibold text-white",
          )}
          htmlFor={id}
        >
          {name}
        </Label>
        <span className="ms-auto shrink-0 text-[10px] tabular-nums text-white/25">
          {count}
        </span>
      </Checkbox.Content>
    </Checkbox>
  );
}

export function RarityFilter({
  className,
  counts,
  selected,
  onChange,
}: {
  className?: string;
  // Keyed by string, not ItemDetails["rarity"]: the UI set includes CHROMA, which the
  // Prisma enum does not carry.
  counts: Map<string, number>;
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.FILTERS");
  const available = RARITY_ORDER.filter((rarity) => counts.has(rarity));

  function toggle(rarity: string, isSelected: boolean) {
    const next = new Set(selected);
    if (isSelected) next.add(rarity);
    else next.delete(rarity);
    onChange(next);
  }

  return (
    <Popover>
      <Popover.Trigger>
        <button
          className={cn(
            TRIGGER_CLASS,
            selected.size > 0 && "border-accent text-white hover:border-accent",
            className,
          )}
          type="button"
        >
          {t("RARITY")}
          {selected.size > 0 ? (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-accent-foreground">
              {selected.size}
            </span>
          ) : null}
          <CaretDownIcon size={12} />
        </button>
      </Popover.Trigger>
      <Popover.Content className={POPOVER_RESET} placement="bottom end">
        <GlowPanel className="w-52">
          <div className="flex flex-col gap-0.5 p-1.5">
            {available.map((rarity) => (
              <RarityOption
                key={rarity}
                count={counts.get(rarity) ?? 0}
                id={`tracker-rarity-${rarity}`}
                isSelected={selected.has(rarity)}
                name={t(`RARITIES.${rarity}`)}
                rarity={rarity}
                onChange={(checked) => toggle(rarity, checked)}
              />
            ))}
          </div>
        </GlowPanel>
      </Popover.Content>
    </Popover>
  );
}

export function SortSelect<T extends string>({
  className,
  label,
  onChange,
  options,
  value,
}: {
  className?: string;
  label: string;
  onChange: (id: NoInfer<T>) => void;
  options: readonly { id: T; label: string }[];
  value: T;
}) {
  const activeLabel =
    options.find((option) => option.id === value)?.label ?? value;

  return (
    <Popover>
      <Popover.Trigger>
        <button className={cn(TRIGGER_CLASS, className)} type="button">
          <span className="text-white/45">{label}:</span>
          <span className="text-white">{activeLabel}</span>
          <CaretDownIcon size={12} />
        </button>
      </Popover.Trigger>
      <Popover.Content className={POPOVER_RESET} placement="bottom end">
        <GlowPanel className="w-44">
          <div className="p-1">
            {options.map((option) => (
              <button
                key={option.id}
                className="flex w-full items-center rounded-lg px-3 py-2 text-start text-xs text-white/70 transition-colors hover:bg-white/5 hover:text-white aria-checked:text-accent"
                aria-checked={option.id === value}
                role="menuitemradio"
                type="button"
                onClick={() => onChange(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </GlowPanel>
      </Popover.Content>
    </Popover>
  );
}
