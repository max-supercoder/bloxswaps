import { Tabs } from "@heroui/react";
import { motion } from "motion/react";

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
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="mb-5"
      initial={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.3 }}
    >
      <Tabs
        className="w-full"
        disabledKeys={disabledKeys}
        selectedKey={selectedKey}
        variant="secondary"
        onSelectionChange={(key) => onSelectionChange(key as string)}
      >
        <Tabs.ListContainer className="rounded-md border border-[#1A1A1D]/30 bg-[#0A0A0B] p-1">
          <Tabs.List aria-label={ariaLabel} className="flex w-full gap-2">
            {tabs.map((tab) => (
              <Tabs.Tab
                key={tab.key}
                className="rounded-md px-4 py-1.5 text-sm text-gray-300 transition-all duration-200 data-[selected=true]:font-medium data-[selected=true]:text-white"
                id={tab.key}
              >
                {tab.title}
                <Tabs.Indicator className="rounded-md bg-accent/20 shadow-[0_0_10px_rgba(234,56,77,0.2)]" />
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
    </motion.div>
  );
}
