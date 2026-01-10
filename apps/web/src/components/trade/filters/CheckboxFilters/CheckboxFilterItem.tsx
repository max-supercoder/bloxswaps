import { Checkbox } from "@heroui/react";
import type { ItemRarity } from "@web/src/utils/constants";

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
  return (
    <>
      <Checkbox
        classNames={{
          base: "m-0 group-data-[selected=true] w-full min-w-full flex-row-reverse justify-between",
          wrapper:
            "bg-transparent ring-[#EA384D] ring-1 group-data-[selected=true]:ring-[#EA384D]/70 data-[selected=true]:ring-transparent ring-offset-0 rounded-[3px] h-3 w-3 p-0 group-data-[selected=true]:bg-[#EA384D] transition-all after:rounded-[3px] after:absolute after:w-full after:h-full after:bg-transparent",
          label: "text-xs font-medium text-slate-500 group-data-[selected=true]:text-white",
          icon: "w-2 h-2 text-white",
        }}
        value={value}
      >
        {name} ({count})
      </Checkbox>
      {!isLast && <div className="w-full h-px bg-solid-grad" />}
    </>
  );
}
