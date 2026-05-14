import { Tabs } from "@heroui/react";

interface TabNavigationProps {
  tabs: Array<{
    key: string;
    title: string;
  }>;
  selectedKey: string;
  ariaLabel: string;
  onSelectionChange: (key: string) => void;
  disabledKeys?: string[];
}

export default function TabNavigation({
  tabs,
  selectedKey,
  ariaLabel,
  onSelectionChange,
  disabledKeys,
}: TabNavigationProps) {
  return (
    <div className="mb-5 animate-slide-fade-in">
      <Tabs
        className="w-full"
        disabledKeys={disabledKeys}
        selectedKey={selectedKey}
        variant="secondary"
        onSelectionChange={(key) => onSelectionChange(key as string)}
      >
        <Tabs.ListContainer className="rounded-md border border-transparent bg-transparent p-1">
          <Tabs.List aria-label={ariaLabel} className="flex w-full gap-2">
            {tabs.map((tab) => (
              <Tabs.Tab
                key={tab.key}
                className="relative -mb-px rounded-none border-b-2 border-transparent px-4 py-1.5 text-sm text-gray-300 transition-[color,border-color,opacity] duration-200 data-[selected=true]:border-accent data-[selected=true]:font-medium data-[selected=true]:text-white"
                id={tab.key}
              >
                {tab.title}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs.ListContainer>
        {tabs.map((tab) => (
          <Tabs.Panel key={`${tab.key}-panel`} className="hidden" id={tab.key}>
            <span />
          </Tabs.Panel>
        ))}
      </Tabs>
    </div>
  );
}
