import { Button, Divider } from "@heroui/react";
import type { Icon as PhosphorIcon } from "@phosphor-icons/react";
import { CheckCircleIcon } from "@phosphor-icons/react";

export default function SortModalItem({
  title,
  hideDivider = false,
  Icon,
  isSelected = false,
  onPress,
}: {
  title: string;
  hideDivider?: boolean;
  isSelected?: boolean;
  Icon: PhosphorIcon;
  onPress?: () => void;
}) {
  return (
    <div className="w-full">
      <Button
        className={`w-full gap-1.5 flex justify-between rounded-none items-center p-4 ${
          isSelected ? "bg-zinc-800" : ""
        }`}
        onPress={onPress}
      >
        <div className="flex items-center justify-center gap-2">
          <Icon height={15} width={15} />
          <p className="text-white text-sm font-medium">{title}</p>
        </div>
        {isSelected && <CheckCircleIcon className="h-5 w-5 text-ellipsis" />}
      </Button>
      {!hideDivider && <Divider className="border-[#323951]" />}
    </div>
  );
}
