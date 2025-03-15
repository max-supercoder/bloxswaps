import { Button, Divider } from '@heroui/react';
import { ArrowUpNarrowWideIcon, CheckCircle2Icon } from 'lucide-react';

export default function SortModalItem({
  title,
  hideDivider = false,
  isSelected = false,
  onPress,
}: {
  title: string;
  hideDivider?: boolean;
  isSelected?: boolean;
  onPress?: () => void;
}) {
  return (
    <div className="w-full">
      <Button
        className={`w-full gap-1.5 flex justify-between items-center p-4 ${isSelected ? 'bg-zinc-800' : ''}`}
        onPress={onPress}
      >
        <div className="flex items-center justify-center gap-2">
          <ArrowUpNarrowWideIcon height={15} width={15} />
          <p className="text-white text-sm font-medium">{title}</p>
        </div>
        {isSelected && <CheckCircle2Icon className="h-5 w-5 text-teal-500" />}
      </Button>
      {!hideDivider && <Divider className="border-[#323951]" />}
    </div>
  );
}
