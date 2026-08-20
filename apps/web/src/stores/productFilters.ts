import type { TradeRole } from "@bloxswaps/database";
import type {
  ItemDetailsQuantityResponseDto,
  ItemDetailsResponseDto,
} from "@bloxswaps/dto";
import type { Icon } from "@phosphor-icons/react";
import {
  SortAscendingIcon,
  SortDescendingIcon,
  SquaresFourIcon,
} from "@phosphor-icons/react";
import Decimal from "decimal.js";

import type { MessageKeys, Messages } from "next-intl";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { getLocalStorage } from "./storage";

// Sort fns must work for both /items (ItemDetailsQuantityResponseDto) and
// /inventory (InventoryItemDetailsResponseDto) sources.
export type SortableItem = ItemDetailsResponseDto &
  Partial<
    Pick<
      ItemDetailsQuantityResponseDto,
      "appAvailableQuantity" | "userAvailableQuantity"
    >
  >;

export type TradeSide = "send" | "receive";

// Each side sorts on the price it trades at and the stock the card badge shows:
// receive cards badge the app's stock, send cards badge the user's deposit headroom.
const SIDE_FIELDS = {
  send: { priceField: "buyPrice", stockField: "userAvailableQuantity" },
  receive: { priceField: "sellPrice", stockField: "appAvailableQuantity" },
} as const;

const sideOf = (role: TradeRole): TradeSide =>
  role === "APP" ? "receive" : "send";

export interface Filter {
  rarity: string[];
  type: string[];
  price: { min: number; max: number };
  searchQuery: string;
  sortBy: SortOption;
  displayedSearchQuery: string;
}

export type SortId =
  | "price_high"
  | "price_low"
  | "name_asc"
  | "name_desc"
  | "stock_high"
  | "stock_low";

export type SortOption = {
  id: SortId;
  labelKey: MessageKeys<
    Messages,
    | "PAGES.TRADE.SEARCH_CARD.SORT.PRICE_HIGH"
    | "PAGES.TRADE.SEARCH_CARD.SORT.PRICE_LOW"
    | "PAGES.TRADE.SEARCH_CARD.SORT.NAME_ASC"
    | "PAGES.TRADE.SEARCH_CARD.SORT.NAME_DESC"
    | "PAGES.TRADE.SEARCH_CARD.SORT.STOCK_HIGH"
    | "PAGES.TRADE.SEARCH_CARD.SORT.STOCK_LOW"
  >;
  sortFn: (a: SortableItem, b: SortableItem) => number;
  icon?: Icon;
};

export const createSortOptions = (side: TradeSide): SortOption[] => {
  const { priceField, stockField } = SIDE_FIELDS[side];
  return [
    {
      id: "price_high",
      labelKey: "PAGES.TRADE.SEARCH_CARD.SORT.PRICE_HIGH",
      icon: SortAscendingIcon,
      sortFn: (a, b) => {
        const priceA = new Decimal(
          a.currentPrices ? a.currentPrices[priceField] : 0,
        );
        const priceB = new Decimal(
          b.currentPrices ? b.currentPrices[priceField] : 0,
        );
        return priceB.comparedTo(priceA);
      },
    },
    {
      id: "price_low",
      labelKey: "PAGES.TRADE.SEARCH_CARD.SORT.PRICE_LOW",
      icon: SortDescendingIcon,
      sortFn: (a, b) => {
        const priceA = new Decimal(
          a.currentPrices ? a.currentPrices[priceField] : 0,
        );
        const priceB = new Decimal(
          b.currentPrices ? b.currentPrices[priceField] : 0,
        );
        return priceA.comparedTo(priceB);
      },
    },
    {
      id: "name_asc",
      labelKey: "PAGES.TRADE.SEARCH_CARD.SORT.NAME_ASC",
      icon: SortAscendingIcon,
      sortFn: (a, b) => a.displayName.localeCompare(b.displayName),
    },
    {
      id: "name_desc",
      labelKey: "PAGES.TRADE.SEARCH_CARD.SORT.NAME_DESC",
      icon: SortDescendingIcon,
      sortFn: (a, b) => b.displayName.localeCompare(a.displayName),
    },
    {
      id: "stock_high",
      labelKey: "PAGES.TRADE.SEARCH_CARD.SORT.STOCK_HIGH",
      icon: SquaresFourIcon,
      sortFn: (a, b) => (b[stockField] ?? 0) - (a[stockField] ?? 0),
    },
    {
      id: "stock_low",
      labelKey: "PAGES.TRADE.SEARCH_CARD.SORT.STOCK_LOW",
      icon: SquaresFourIcon,
      sortFn: (a, b) => (a[stockField] ?? 0) - (b[stockField] ?? 0),
    },
  ];
};

export const SORT_OPTIONS: Record<TradeSide, SortOption[]> = {
  send: createSortOptions("send"),
  receive: createSortOptions("receive"),
};

const defaultSortOption = (side: TradeSide): SortOption => {
  const [first] = SORT_OPTIONS[side];
  if (!first) throw new Error("createSortOptions returned no options");
  return first;
};

export const DEFAULT_SORT_OPTIONS: Record<TradeSide, SortOption> = {
  send: defaultSortOption("send"),
  receive: defaultSortOption("receive"),
};

const createDefaultFilter = (side: TradeSide): Filter => ({
  rarity: [],
  type: [],
  price: { min: 0, max: 100 },
  searchQuery: "",
  sortBy: DEFAULT_SORT_OPTIONS[side],
  displayedSearchQuery: "",
});

interface ProductFiltersState {
  filters: {
    send: Filter;
    receive: Filter;
  };
  pinFilters: { send: boolean; receive: boolean };
  hideOutOfStock: boolean;
  hideOverstock: boolean;
  sendHighestPrice: Filter["price"]["max"];
  receiveHighestPrice: Filter["price"]["max"];
  sendLowestPrice: Filter["price"]["min"];
  receiveLowestPrice: Filter["price"]["min"];
}

interface ProductFiltersActions {
  isFiltered: (side: TradeRole) => boolean;
  setFilters: (filters: { send: Filter; receive: Filter }) => void;
  resetFilters: (side?: TradeRole) => void;
  setPinFilters: (side: TradeRole, pin: boolean) => void;
  setHideOutOfStock: (hide: boolean) => void;
  setHideOverstock: (hide: boolean) => void;
  setSendHighestPrice: (price: Filter["price"]["max"]) => void;
  setReceiveHighestPrice: (price: Filter["price"]["max"]) => void;
  setSendLowestPrice: (price: Filter["price"]["min"]) => void;
  setReceiveLowestPrice: (price: Filter["price"]["min"]) => void;
}

const serializeFilter = (filter: Filter) => ({
  rarity: filter.rarity,
  type: filter.type,
  price: filter.price,
  searchQuery: filter.searchQuery,
  displayedSearchQuery: filter.displayedSearchQuery,
  sortById: filter.sortBy.id,
});

const deserializeFilter = (
  saved: ReturnType<typeof serializeFilter>,
  side: TradeSide,
): Filter => ({
  rarity: saved.rarity ?? [],
  type: saved.type ?? [],
  price: saved.price ?? { min: 0, max: 100 },
  searchQuery: saved.searchQuery ?? "",
  displayedSearchQuery: saved.displayedSearchQuery ?? "",
  sortBy:
    SORT_OPTIONS[side].find((o) => o.id === saved.sortById) ??
    DEFAULT_SORT_OPTIONS[side],
});

export const useProductFiltersStore = create<
  ProductFiltersState & ProductFiltersActions
>()(
  persist(
    (set, get) => ({
      sendHighestPrice: 100,
      receiveHighestPrice: 100,
      sendLowestPrice: 0,
      receiveLowestPrice: 0,
      pinFilters: { send: false, receive: false },
      hideOutOfStock: true,
      hideOverstock: false,
      filters: {
        send: createDefaultFilter("send"),
        receive: createDefaultFilter("receive"),
      },

      setFilters: (filters) => set({ filters }),
      setHideOutOfStock: (hide) => set({ hideOutOfStock: hide }),
      setHideOverstock: (hide) => set({ hideOverstock: hide }),
      setPinFilters: (side, pin) =>
        set((state) => ({
          pinFilters: {
            ...state.pinFilters,
            [side === "APP" ? "receive" : "send"]: pin,
          },
        })),
      resetFilters: (side: TradeRole = "APP") =>
        set((state) => {
          const resetState = {
            rarity: [],
            type: [],
            price: {
              min:
                side === "APP"
                  ? state.receiveLowestPrice
                  : state.sendLowestPrice,
              max:
                side === "APP"
                  ? state.receiveHighestPrice
                  : state.sendHighestPrice,
            },
            searchQuery: "",
            sortBy: DEFAULT_SORT_OPTIONS[sideOf(side)],
            displayedSearchQuery: "",
          };

          return {
            ...state,
            pinFilters: {
              ...state.pinFilters,
              [side === "APP" ? "receive" : "send"]: false,
            },
            filters: {
              send: side === "USER" ? resetState : state.filters.send,
              receive: side === "APP" ? resetState : state.filters.receive,
            },
            ...(side === "APP" ? { hideOutOfStock: true } : {}),
            ...(side === "USER" ? { hideOverstock: false } : {}),
          };
        }),
      setSendHighestPrice: (price) =>
        set((state) => ({
          sendHighestPrice: price,
          filters: {
            ...state.filters,
            send: {
              ...state.filters.send,
              price: {
                ...state.filters.send.price,
                max: price,
                min: Math.min(state.filters.send.price.min, price),
              },
            },
          },
        })),
      setReceiveHighestPrice: (price) =>
        set((state) => ({
          receiveHighestPrice: price,
          filters: {
            ...state.filters,
            receive: {
              ...state.filters.receive,
              price: {
                ...state.filters.receive.price,
                max: price,
                min: Math.min(state.filters.receive.price.min, price),
              },
            },
          },
        })),
      setSendLowestPrice: (price) =>
        set((state) => ({
          sendLowestPrice: price,
          filters: {
            ...state.filters,
            send: {
              ...state.filters.send,
              price: { ...state.filters.send.price, min: price },
            },
          },
        })),
      setReceiveLowestPrice: (price) =>
        set((state) => ({
          receiveLowestPrice: price,
          filters: {
            ...state.filters,
            receive: {
              ...state.filters.receive,
              price: { ...state.filters.receive.price, min: price },
            },
          },
        })),
      isFiltered: (side: TradeRole) => {
        const currentState = get();
        const resetState = {
          rarity: [],
          type: [],
          price: {
            min:
              side === "APP"
                ? currentState.receiveLowestPrice
                : currentState.sendLowestPrice,
            max:
              side === "APP"
                ? currentState.receiveHighestPrice
                : currentState.sendHighestPrice,
          },
          searchQuery: "",
          sortBy: DEFAULT_SORT_OPTIONS[sideOf(side)],
          displayedSearchQuery: "",
        };

        const filtersToCheck =
          side === "APP"
            ? currentState.filters.receive
            : currentState.filters.send;

        return JSON.stringify(filtersToCheck) !== JSON.stringify(resetState);
      },
    }),
    {
      name: "product-filters",
      storage: createJSONStorage(getLocalStorage),
      partialize: (state) => ({
        pinFilters: state.pinFilters,
        hideOutOfStock: state.hideOutOfStock,
        hideOverstock: state.hideOverstock,
        ...(state.pinFilters.send
          ? { _sendFilter: serializeFilter(state.filters.send) }
          : {}),
        ...(state.pinFilters.receive
          ? { _receiveFilter: serializeFilter(state.filters.receive) }
          : {}),
      }),
      merge: (persisted, current) => {
        const p = persisted as Record<string, unknown> | undefined;
        if (!p) return current as ProductFiltersState & ProductFiltersActions;
        const pin = (p.pinFilters as { send: boolean; receive: boolean }) ?? {
          send: false,
          receive: false,
        };
        const result = {
          ...current,
          pinFilters: pin,
          hideOutOfStock: (p.hideOutOfStock as boolean) ?? true,
          hideOverstock: (p.hideOverstock as boolean) ?? false,
        };
        const savedSend = p._sendFilter as
          | ReturnType<typeof serializeFilter>
          | undefined;
        const savedReceive = p._receiveFilter as
          | ReturnType<typeof serializeFilter>
          | undefined;
        result.filters = {
          send:
            pin.send && savedSend
              ? deserializeFilter(savedSend, "send")
              : current.filters.send,
          receive:
            pin.receive && savedReceive
              ? deserializeFilter(savedReceive, "receive")
              : current.filters.receive,
        };
        return result as ProductFiltersState & ProductFiltersActions;
      },
    },
  ),
);
