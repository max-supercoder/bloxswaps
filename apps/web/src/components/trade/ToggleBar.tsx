import { Button, cn } from '@heroui/react';
import { useMemo } from 'react';

interface Props {
  tabs: string[];
  activeTab: number;
  onTabChange: (tab: number) => void;
  className?: string;
}

export default function ToggleBar({ tabs, activeTab, onTabChange, className }: Props) {
  const usedClassName = useMemo(() => {
    return cn('h-full w-full bg-[#111827] rounded-none flex items-center', className);
  }, [className]);
  return (
    <div className={usedClassName}>
      <div className="flex h-full w-full items-center justify-center p-0.5 gap-0.5">
        {tabs.map((tab, index) => (
          <div key={tab} className="h-full w-full cursor-pointer flex items-center">
            <Button
              aria-label={tab}
              className={cn(
                activeTab === index
                  ? 'bg-gradient-to-r from-[#EA384D] to-[#D31027] rounded-none p-1 text-white px-1 h-full'
                  : 'text-[#636F9B]',
                `h-full min-h-[32px] p-0 py-1 transition duration-500 w-full flex items-center justify-center min-w-[67px]`
              )}
              onPress={() => {
                onTabChange(index);
              }}
            >
              <p className="text-center text-white text-xs font-medium  leading-tight">{tab}</p>
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
