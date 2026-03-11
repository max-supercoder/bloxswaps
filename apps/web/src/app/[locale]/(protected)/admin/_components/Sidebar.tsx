import { Button, cn } from "@heroui/react";
import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import { motion } from "framer-motion";

// Animation variants
const sidebarVariants = {
  expanded: { width: "240px" },
  collapsed: { width: "70px" },
};

const textVariants = {
  expanded: {
    opacity: 1,
    display: "block",
    transition: {
      delay: 0.1,
      duration: 0.15,
    },
  },
  collapsed: {
    opacity: 0,
    display: "none",
    transition: {
      duration: 0.15,
    },
  },
};

interface SidebarItemProps {
  icon: React.ReactNode;
  label: string;
  isActive: boolean;
  collapsed: boolean;
  disabled?: boolean;
  onClick: () => void;
}

interface SidebarProps {
  items: Array<{
    key: string;
    label: string;
    icon: React.ReactNode;
    disabled?: boolean;
  }>;
  activeTab: string;
  collapsed: boolean;
  onTabChange: (tab: string) => void;
  onToggleCollapse: () => void;
}

const SidebarItem = ({
  icon,
  label,
  isActive,
  collapsed,
  disabled,
  onClick,
}: SidebarItemProps) => (
  <motion.div
    className={cn(
      "flex items-center cursor-pointer p-3 my-1 rounded-md overflow-hidden whitespace-nowrap relative",
      isActive && "bg-linear-to-r from-accent/20 to-accent/5 shadow-sm",
      disabled && "opacity-50 cursor-not-allowed",
      !disabled && "hover:bg-[#101010] cursor-pointer",
    )}
    onClick={disabled ? undefined : onClick}
  >
    {isActive && (
      <motion.div
        animate={{ opacity: 1, x: 0 }}
        className="absolute left-0 top-[10%] h-[80%] w-1 bg-accent rounded-r"
        initial={{ opacity: 0, x: -5 }}
        transition={{ duration: 0.2 }}
      />
    )}
    <div
      className={`
        relative flex items-center justify-center min-w-6
        ${isActive ? "text-accent" : "text-white/80"}
      `}
    >
      {icon}
      {isActive && (
        <div className="absolute -inset-2 bg-accent/15 rounded-full -z-10" />
      )}
    </div>

    <motion.span
      animate={collapsed ? "collapsed" : "expanded"}
      className={`
        ml-4 text-sm font-medium overflow-hidden
        ${isActive ? "text-white font-semibold" : "text-white/80"}
      `}
      initial="expanded"
      variants={textVariants}
    >
      {label}
    </motion.span>
  </motion.div>
);

export default function Sidebar({
  items,
  activeTab,
  collapsed,
  onTabChange,
  onToggleCollapse,
}: SidebarProps) {
  return (
    <motion.div
      animate={collapsed ? "collapsed" : "expanded"}
      className="h-full bg-black border-r border-[#1A1A1D]/70 shadow-lg relative shrink-0"
      initial="expanded"
      layout="position"
      transition={{
        type: "spring",
        stiffness: 300,
        damping: 30,
        duration: 0.3,
      }}
      variants={sidebarVariants}
    >
      <div className="flex flex-col h-full relative">
        {/* Navigation items */}
        <div className="flex-1 overflow-y-auto p-2">
          {items.map((item) => (
            <SidebarItem
              key={item.key}
              collapsed={collapsed}
              disabled={item.disabled}
              icon={item.icon}
              isActive={activeTab === item.key}
              label={item.label}
              onClick={() => onTabChange(item.key)}
            />
          ))}
        </div>

        <Button
          isIconOnly
          className="border border-accent/50 bg-btn-grad backdrop-blur-sm translate-x-1/2 text-white h-7 w-7 min-w-0 shrink-0 z-10 absolute right-0 top-1/2 -translate-y-1/2 hidden md:flex"
          size="sm"
          onPress={onToggleCollapse}
        >
          {collapsed ? (
            <CaretRightIcon size={14} />
          ) : (
            <CaretLeftIcon size={14} />
          )}
        </Button>
      </div>
    </motion.div>
  );
}
