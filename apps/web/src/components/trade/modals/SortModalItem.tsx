import { Button, Separator } from "@heroui/react";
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
        className={`flex w-full items-center justify-between rounded-none p-4 transition-colors ${
          isSelected
            ? "bg-white/5 text-white"
            : "bg-transparent text-white/50 hover:text-white/80"
        }`}
        variant="ghost"
        onPress={onPress}
      >
        <div className="flex items-center justify-center gap-2.5">
          <Icon
            height={14}
            width={14}
            className={isSelected ? "text-accent" : ""}
          />
          <p className="text-sm font-medium">{title}</p>
        </div>
        {isSelected && (
          <CheckCircleIcon className="h-4 w-4 text-accent" weight="fill" />
        )}
      </Button>
      {!hideDivider && <Separator className="border-white/5" />}
    </div>
  );
}
