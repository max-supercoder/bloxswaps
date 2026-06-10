import { Checkbox, cn, Label } from "@heroui/react";
import { getRarityColor } from "@web/src/components/trade/cards/utils/color";
import { ItemRarity } from "@web/src/utils/constants";

const CHROMA_CONIC =
  "conic-gradient(from 0deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0, #D90000)";

export default function RarityFilterItem({
  id,
  name,
  count,
  value,
  isSelected,
  isLast,
  onChange,
}: {
  id: string;
  name: string;
  value: ItemRarity | string;
  count: number;
  isSelected: boolean;
  isLast?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const rarityColor = getRarityColor(value);
  const isChroma = value === ItemRarity.CHROMA;

  return (
    <>
      <Checkbox
        className="m-0 flex w-full min-w-full flex-row-reverse items-center justify-between gap-3 rounded-md px-1 py-1 transition-colors hover:bg-white/3"
        id={id}
        isSelected={isSelected}
        value={value}
        onChange={onChange}
      >
        <Checkbox.Control
          className={cn(
            "size-4 shrink-0 rounded border border-white/15 transition-colors",
            isSelected ? "border-accent/60 bg-accent" : "bg-transparent",
          )}
        >
          <Checkbox.Indicator className="text-white" />
        </Checkbox.Control>
        <Checkbox.Content className="flex min-w-0 flex-1 flex-row items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
            style={{
              background: isChroma
                ? CHROMA_CONIC
                : `linear-gradient(135deg, ${rarityColor}, ${rarityColor}dd)`,
              boxShadow: isChroma
                ? "0 0 6px rgba(254,2,211,0.3)"
                : `0 0 6px ${rarityColor}40`,
            }}
          />
          <Label
            className={cn(
              "truncate text-xs sm:text-sm font-medium transition-colors",
              isSelected ? "text-white/90" : "text-white/40",
            )}
            htmlFor={id}
          >
            {name} ({count})
          </Label>
        </Checkbox.Content>
      </Checkbox>
      {!isLast && (
        <div className="w-full h-px bg-linear-to-r from-transparent via-white/6 to-transparent" />
      )}
    </>
  );
}
