import { Tab, Tabs } from "@heroui/react";
import { motion } from "framer-motion";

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
        aria-label={ariaLabel}
        classNames={{
          base: "w-full",
          tabList:
            "bg-[#0A0A0B] p-1 rounded-md gap-2 border border-[#1A1A1D]/30",
          cursor:
            "bg-accent/20 rounded-md shadow-[0_0_10px_rgba(234,56,77,0.2)]",
          tab: "text-gray-300 data-[selected=true]:text-white data-[selected=true]:font-medium py-1.5 px-4 rounded-md transition-all duration-200",
        }}
        color="primary"
        disabledKeys={disabledKeys}
        radius="lg"
        selectedKey={selectedKey}
        size="sm"
        variant="light"
        onSelectionChange={(key) => onSelectionChange(key as string)}
      >
        {tabs.map((tab) => (
          <Tab key={tab.key} title={tab.title} />
        ))}
      </Tabs>
    </motion.div>
  );
}
