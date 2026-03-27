import { Button, cn } from "@heroui/react";
import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";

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
  <button
    type="button"
    className={cn(
      "flex items-center cursor-pointer p-3 my-1 rounded-md overflow-hidden whitespace-nowrap relative w-full text-left",
      isActive && "bg-linear-to-r from-accent/20 to-accent/5 shadow-sm",
      disabled && "opacity-50 cursor-not-allowed",
      !disabled && "hover:bg-[#101010] cursor-pointer",
    )}
    onClick={disabled ? undefined : onClick}
    disabled={disabled}
  >
    {isActive && (
      <div className="absolute left-0 top-[10%] h-[80%] w-1 bg-accent rounded-r" />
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

    <span
      className={cn(
        "ml-4 text-sm font-medium overflow-hidden transition-all duration-150",
        isActive ? "text-white font-semibold" : "text-white/80",
        collapsed ? "opacity-0 w-0" : "opacity-100",
      )}
    >
      {label}
    </span>
  </button>
);

export default function Sidebar({
  items,
  activeTab,
  collapsed,
  onTabChange,
  onToggleCollapse,
}: SidebarProps) {
  return (
    <div
      className={cn(
        "h-full bg-black border-r border-[#1A1A1D]/70 shadow-lg relative shrink-0 transition-[width] duration-300 ease-out",
        collapsed ? "w-[70px]" : "w-[240px]",
      )}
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
    </div>
  );
}
