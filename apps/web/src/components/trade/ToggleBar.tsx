import { Button, cn } from '@nextui-org/react';

interface Props {
  tabs: string[];
  activeTab: number;
  onTabChange: (tab: number) => void;
}

export default function ToggleBar({ tabs, activeTab, onTabChange }: Props) {
  return (
    <div className="h-full w-full bg-[#111827] rounded-md lg:rounded-none flex items-center">
      <div className="flex h-full w-full items-center justify-center p-0.5 gap-0.5">
        {tabs.map((tab, index) => (
          <div key={tab} className="h-full w-full cursor-pointer flex items-center">
            <Button
              aria-label={tab}
              className={cn(
                activeTab === index
                  ? 'bg-gradient-to-r from-[#EA384D] to-[#D31027] rounded-md lg:rounded-none p-1 text-white px-1 h-full'
                  : 'text-[#636F9B]',
                `h-full min-h-[32px] p-0 py-1 transition duration-500 w-full flex items-center justify-center min-w-[67px]`
              )}
              onClick={() => {
                onTabChange(index);
              }}
            >
              <p className="text-center text-white text-xs font-medium font-rubik leading-tight">
                {tab}
              </p>
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
