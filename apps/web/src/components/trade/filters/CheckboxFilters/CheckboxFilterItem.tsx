import { Checkbox } from "@heroui/react";
import { getRarityColor } from "@web/src/components/trade/cards/utils/color";
import { ItemRarity } from "@web/src/utils/constants";

const CHROMA_CONIC =
  "conic-gradient(from 0deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0, #D90000)";

export default function RarityFilterItem({
  name,
  count,
  value,
  isLast,
}: {
  name: string;
  value: ItemRarity | string;
  count: number;
  isLast?: boolean;
}) {
  const rarityColor = getRarityColor(value);
  const isChroma = value === ItemRarity.CHROMA;

  return (
    <>
      <Checkbox
        classNames={{
          base: "m-0 group-data-[selected=true] w-full min-w-full flex-row-reverse justify-between py-1 hover:bg-white/3 rounded-md transition-colors px-1",
          wrapper:
            "bg-transparent ring-white/15 ring-1 group-data-[selected=true]:ring-[#EA384D]/50 data-[selected=true]:ring-transparent ring-offset-0 rounded h-3 w-3 p-0 group-data-[selected=true]:bg-linear-to-r group-data-[selected=true]:from-[#D31027] group-data-[selected=true]:to-[#EA384D] transition-all after:rounded after:absolute after:w-full after:h-full after:bg-transparent",
          label:
            "text-xs font-medium text-white/40 group-data-[selected=true]:text-white/90 transition-colors flex items-center gap-1.5",
          icon: "w-2 h-2 text-white",
        }}
        value={value}
      >
        <span
          className="w-2.5 h-2.5 rounded-[3px] shrink-0"
          style={{
            background: isChroma
              ? CHROMA_CONIC
              : `linear-gradient(135deg, ${rarityColor}, ${rarityColor}dd)`,
            boxShadow: isChroma
              ? "0 0 6px rgba(254,2,211,0.3)"
              : `0 0 6px ${rarityColor}40`,
          }}
        />
        {name} ({count})
      </Checkbox>
      {!isLast && (
        <div className="w-full h-px bg-linear-to-r from-transparent via-white/6 to-transparent" />
      )}
    </>
  );
}
