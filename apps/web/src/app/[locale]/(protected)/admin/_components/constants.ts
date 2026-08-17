import { Role } from "@bloxswaps/database";
import {
  ArticleIcon,
  ChartBarIcon,
  FileTextIcon,
  GearIcon,
  GiftIcon,
  HashIcon,
  MegaphoneIcon,
  PenNibIcon,
  SlidersIcon,
  SquaresFourIcon,
  TagIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { createElement } from "react";
import {
  GiveawayTab,
  MainTab,
  type NavigationItem,
  SystemTab,
  type TabItem,
  TradeTab,
  UserTab,
} from "./types";

// Navigation configuration
export const MAIN_NAVIGATION_ITEMS: NavigationItem[] = [
  // First entry doubles as the landing section — AdminLayoutClient redirects an unpermitted
  // path to navigationItems[0], so a MODERATOR skips this and lands on Trades instead.
  {
    key: MainTab.DASHBOARD,
    label: "Dashboard",
    icon: createElement(SquaresFourIcon, { size: 20 }),
    allowedRoles: [Role.ADMIN, Role.EDITOR],
  },
  {
    key: MainTab.TRADES,
    label: "Trades",
    icon: createElement(ChartBarIcon, { size: 20 }),
    allowedRoles: [Role.ADMIN, Role.MODERATOR],
  },
  {
    key: MainTab.USERS,
    label: "Users",
    icon: createElement(UserIcon, { size: 20 }),
    allowedRoles: [Role.ADMIN, Role.MODERATOR],
  },
  {
    key: MainTab.SYSTEM,
    label: "System",
    icon: createElement(GearIcon, { size: 20 }),
    allowedRoles: [Role.ADMIN],
  },
  {
    key: MainTab.GIVEAWAYS,
    label: "Giveaways",
    icon: createElement(GiftIcon, { size: 20 }),
    allowedRoles: [Role.ADMIN],
  },
  {
    key: MainTab.BLOG,
    label: "Blog",
    icon: createElement(ArticleIcon, { size: 20 }),
    allowedRoles: [Role.ADMIN, Role.EDITOR],
  },
  {
    key: MainTab.PAGES,
    label: "Page Content",
    icon: createElement(FileTextIcon, { size: 20 }),
    allowedRoles: [Role.ADMIN, Role.EDITOR],
  },
  {
    key: MainTab.CATEGORIES,
    label: "Categories",
    icon: createElement(TagIcon, { size: 20 }),
    allowedRoles: [Role.ADMIN, Role.EDITOR],
  },
  {
    key: MainTab.TAGS,
    label: "Tags",
    icon: createElement(HashIcon, { size: 20 }),
    allowedRoles: [Role.ADMIN, Role.EDITOR],
  },
  {
    key: MainTab.BANNERS,
    label: "Banners",
    icon: createElement(MegaphoneIcon, { size: 20 }),
    allowedRoles: [Role.ADMIN, Role.EDITOR],
  },
  {
    key: MainTab.AUTHORS,
    label: "Authors",
    icon: createElement(PenNibIcon, { size: 20 }),
    allowedRoles: [Role.ADMIN, Role.EDITOR],
  },
  {
    key: MainTab.SETTINGS,
    label: "Settings",
    icon: createElement(SlidersIcon, { size: 20 }),
    allowedRoles: [Role.ADMIN, Role.EDITOR],
  },
];

// Tab configuration
export const TRADE_TAB_ITEMS: TabItem[] = [
  {
    key: TradeTab.RECENT,
    title: "Recent Trades",
    disabled: true,
    allowedRoles: [Role.ADMIN, Role.MODERATOR],
  },
  {
    key: TradeTab.USER,
    title: "User Trades",
    allowedRoles: [Role.ADMIN, Role.MODERATOR],
  },
  {
    key: TradeTab.SEARCH,
    title: "Search by ID",
    allowedRoles: [Role.ADMIN, Role.MODERATOR],
  },
];

export const USER_TAB_ITEMS: TabItem[] = [
  {
    key: UserTab.BALANCE,
    title: "Balance Management",
    allowedRoles: [Role.ADMIN],
  },
  {
    key: UserTab.TRANSACTIONS,
    title: "Transactions",
    allowedRoles: [Role.ADMIN, Role.MODERATOR],
  },
  {
    key: UserTab.INVENTORY,
    title: "Inventory",
    allowedRoles: [Role.ADMIN, Role.MODERATOR],
  },
  {
    key: UserTab.ACTIONS,
    title: "User Actions",
    allowedRoles: [Role.ADMIN, Role.MODERATOR],
  },
];

export const SYSTEM_TAB_ITEMS: TabItem[] = [
  {
    key: SystemTab.TRADING,
    title: "Trading",
    allowedRoles: [Role.ADMIN],
  },
  {
    key: SystemTab.PRICES,
    title: "Price Management",
    allowedRoles: [Role.ADMIN],
  },
  {
    key: SystemTab.GROUPS,
    title: "Item Groups",
    allowedRoles: [Role.ADMIN],
  },
];

export const GIVEAWAY_TAB_ITEMS: TabItem[] = [
  {
    key: GiveawayTab.CREATE,
    title: "Create Giveaway",
    allowedRoles: [Role.ADMIN],
  },
  {
    key: GiveawayTab.MANAGE,
    title: "Manage Giveaways",
    allowedRoles: [Role.ADMIN],
  },
];

// Tab descriptions
export const TAB_DESCRIPTIONS: Record<MainTab, string> = {
  [MainTab.DASHBOARD]: "Content overview for bloxswaps.com",
  [MainTab.TRADES]: "Manage and view trade activity on the platform",
  [MainTab.USERS]: "Find users and manage their account details",
  [MainTab.SYSTEM]: "Control bot settings and system operations",
  [MainTab.GIVEAWAYS]: "Create and schedule giveaways with entry tasks",
  [MainTab.BLOG]: "Write, translate and publish blog posts",
  [MainTab.PAGES]: "Edit page metadata, content and FAQs",
  [MainTab.CATEGORIES]: "Game categories and their page-level SEO",
  [MainTab.TAGS]: "Tags for grouping posts across categories",
  [MainTab.BANNERS]: "CTA banners rendered inside blog posts",
  [MainTab.AUTHORS]: "Writer profiles shown on published articles",
  [MainTab.SETTINGS]: "Site-wide CMS configuration",
};

// Default values
export const DEFAULT_VALUES = {
  ACTIVE_MAIN_TAB: MainTab.USERS,
  ACTIVE_TRADE_TAB: TradeTab.RECENT,
  ACTIVE_USER_TAB: UserTab.BALANCE,
  ACTIVE_SYSTEM_TAB: SystemTab.PRICES,
  SIDEBAR_COLLAPSED: false,
  MOBILE_MENU_OPEN: false,
  TRADING_ENABLED: true,
  SEARCH_USERNAME: "",
  USER_ID: "",
  BALANCE_AMOUNT: "",
  AUTH_CHECK_DELAY: 100,
} as const;

// Animation configuration
export const ANIMATION_CONFIG = {
  SIDEBAR: {
    EXPANDED_WIDTH: "240px",
    COLLAPSED_WIDTH: "70px",
  },
  TEXT: {
    SHOW_DELAY: 0.1,
    DURATION: 0.15,
  },
  MOBILE_MENU: {
    DURATION: 300,
  },
} as const;

// Shared animation variants
export const ADMIN_ANIMATION_VARIANTS = {
  container: {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08,
      },
    },
  },
  containerWithDelay: {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08,
        delayChildren: 0.1,
      },
    },
  },
  cardLift: {
    hidden: { opacity: 0, y: 16 },
    show: {
      opacity: 1,
      y: 0,
      transition: {
        type: "spring",
        stiffness: 180,
        damping: 20,
      },
    },
  },
  listItem: {
    hidden: { opacity: 0, y: 20, scale: 0.95 },
    show: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        type: "spring",
        stiffness: 300,
        damping: 24,
      },
    },
    exit: {
      opacity: 0,
      y: -10,
      scale: 0.95,
      transition: {
        duration: 0.2,
      },
    },
  },
} as const;

// Shared input class name presets (BEM-targeted for HeroUI v3)
export const ADMIN_INPUT_CLASSNAMES =
  "w-full [&_.input__label]:text-white [&_.input__label]:text-xs [&_.input__label]:font-bold [&_.input__label]:mb-1.5 [&_.input__input-wrapper]:bg-[#060607] [&_.input__input-wrapper]:border-[#1A1A1D]/50 [&_.input__input-wrapper]:border-1 [&_.input__input-wrapper]:data-[hover=true]:border-[#1A1A1D]/80 [&_.input__input-wrapper]:group-data-[focus=true]:border-accent/70 [&_.input__input-wrapper]:rounded-md [&_.input__input-wrapper]:shadow-lg [&_.input__input-wrapper]:shadow-black/10 [&_.input__input]:text-white [&_.input__input]:placeholder:text-gray-500/70 [&_.input__input]:border-none [&_.input__description]:text-xs [&_.input__description]:text-gray-400 [&_.input__description]:mt-1.5 [&_.input__error-message]:text-xs [&_.input__error-message]:text-danger [&_.input__error-message]:mt-1";
// Responsive breakpoints
export const BREAKPOINTS = {
  MOBILE: 768,
} as const;

// Z-index values
export const Z_INDEX = {
  MOBILE_BUTTON: 50,
  MOBILE_OVERLAY: 40,
  SIDEBAR: 40,
  MOBILE_BUTTON_CONTAINER: 10,
} as const;

// Error messages
export const ERROR_MESSAGES = {
  UNAUTHORIZED: "You are not authorized to access this page",
  FETCH_TRADES_FAILED: "Failed to fetch recent trades",
  USER_NOT_FOUND: "User not found",
  INVALID_USERNAME: "Please enter a username",
  INVALID_USER_ID: "Please find a user first or enter a user ID",
  INVALID_AMOUNT: "Please enter a valid amount",
  BALANCE_ADD_FAILED: "Failed to add balance",
  BALANCE_SUBTRACT_FAILED: "Failed to subtract balance",
  TOGGLE_TRADING_FAILED: "Failed to toggle trading status",
  RESTART_BOT_FAILED: "Failed to restart bot",
  FETCH_USER_TRADES_FAILED: "Failed to fetch user trades",
  FETCH_USER_TRANSACTIONS_FAILED: "Failed to fetch user transactions",
  API_ENDPOINT_NOT_FOUND: "API endpoint not implemented yet",
  DEVELOPMENT_MODE_NOTICE: "Using mock data in development mode",
  BAN_USER_FAILED: "Failed to ban user",
  UNBAN_USER_FAILED: "Failed to unban user",
  RESCRAPE_PRICES_FAILED: "Failed to rescrape prices",
} as const;

// Success messages
export const SUCCESS_MESSAGES = {
  TRADES_LOADED: "Recent trades loaded",
  TRADES_LOADED_MOCK: "Recent trades loaded (mock data)",
  USER_FOUND: (username: string) => `User found: ${username}`,
  USER_FOUND_MOCK: (username: string) => `User found: ${username} (mock data)`,
  BALANCE_ADDED: (amount: string) => `Added ${amount} to user balance`,
  BALANCE_SUBTRACTED: (amount: string) =>
    `Subtracted ${amount} from user balance`,
  BALANCE_OPERATION_MOCK: (operation: string, amount: string) =>
    `${operation} ${amount} (simulated)`,
  TRADING_ENABLED: "Trading enabled",
  TRADING_DISABLED: "Trading disabled",
  TRADING_STATUS_MOCK: (status: string) => `Trading ${status} (simulated)`,
  BOT_RESTART_INITIATED: "Bot restart initiated",
  BOT_RESTART_MOCK: "Bot restart initiated (simulated)",
  USER_BANNED: (username: string) => `${username} has been banned`,
  USER_UNBANNED: (username: string) => `${username} has been unbanned`,
  PRICES_SCRAPE_STARTED: "Started price rescrape",
} as const;

// Validation rules
export const VALIDATION_RULES = {
  BALANCE_AMOUNT: {
    MIN: 0,
    MAX: 1000000,
  },
  USERNAME: {
    MIN_LENGTH: 1,
    MAX_LENGTH: 50,
  },
} as const;

// Component styling constants
export const STYLES = {
  SIDEBAR: {
    BACKGROUND: "#0A0A0B",
    BORDER: "#1A1A1D]/30",
  },
  CONTENT: {
    BACKGROUND: "#030304",
    CARD_BACKGROUND: "#0A0A0B",
    CARD_BORDER: "#1A1A1D]/30",
  },
  BUTTON: {
    PRIMARY: "bg-btn-grad",
    ACCENT: "border-accent",
  },
  TEXT: {
    PRIMARY: "text-white",
    SECONDARY: "text-gray-400",
    ACCENT: "text-accent",
  },
} as const;

// Mobile button configuration
export const MOBILE_BUTTON_CONFIG = {
  SIZE: 60,
  BORDER_RADIUS: 30,
  POSITION: {
    TOP: "50%",
    RIGHT: "0%",
  },
  SHADOW:
    "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)",
} as const;

// Loading state initial values
export const INITIAL_LOADING_STATE = {
  recentTrades: false,
  findUser: false,
  userTrades: false,
  addBalance: false,
  subtractBalance: false,
  toggleTrading: false,
  restartBot: false,
  banUser: false,
  unbanUser: false,
  rescrapePrices: false,
} as const;
