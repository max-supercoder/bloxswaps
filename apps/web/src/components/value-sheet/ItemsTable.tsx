"use client";

import {
  Chip,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@heroui/react";
import type { InventoryItem } from "@web/src/@types/api.responses";
import { useDeviceType } from "@web/src/hooks/util/useDeviceType";
import Image from "next/image";
import { useTranslations } from "next-intl";
import type React from "react";
import { formatValue, hexToRgba, rarityHex } from "./utils";

type Props = {
  items: InventoryItem[];
};

export default function ItemsTable({ items }: Props) {
  const t = useTranslations("PAGES.VALUE_SHEET.TABLE");
  const device = useDeviceType();
  const isMobileOrTablet = device === "mobile" || device === "tablet";
  return (
    <>
      {/* Desktop/Tablets: Table view */}

      {/* Mobile: Card list */}
      {isMobileOrTablet ? (
        <div className="rounded-xl ring-1 ring-white/10">
          {items.length === 0 ? (
            <div className="py-10 text-center text-white/60">{t("EMPTY")}</div>
          ) : (
            <ul className="divide-y divide-white/10">
              {items.map((i) => {
                const rarityColor = rarityHex(i.rarity, false);
                const demand = i.currentPrices?.demand;
                const hasDemand =
                  typeof demand === "number" && !Number.isNaN(demand);
                return (
                  <li
                    key={i.id}
                    className="flex items-center justify-between gap-3 p-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Ring wrapper around thumbnail to indicate rarity/chroma */}

                      <div
                        className="shrink-0 rounded-l-none pl-px flex items-center justify-center"
                        style={{
                          background: i.chroma
                            ? "linear-gradient(45deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0)"
                            : hexToRgba(rarityColor, 0.7),
                        }}
                        title={i.chroma ? "Chroma" : i.rarity || "Common"}
                      >
                        <div className="bg-black/90 rounded-l-none pl-px shrink-0">
                          <div className="h-10 w-10 relative overflow-hidden rounded-l-none shrink">
                            {i.image ? (
                              <Image
                                fill
                                unoptimized
                                alt={i.displayName}
                                className="object-cover shrink"
                                loading="lazy"
                                sizes="40px"
                                src={i.image}
                              />
                            ) : (
                              <div className="h-full w-full grid place-items-center text-white/40 text-xs">
                                N/A
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-white font-medium truncate flex items-center gap-1">
                          {i.displayName}
                        </div>
                        <div className="text-white/60 text-xs truncate">
                          {i.type || "-"}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-white font-semibold">
                        {formatValue(i.currentPrices?.marketPrice)}
                      </div>
                      <div className="mt-1 flex justify-end">
                        <Chip
                          className="bg-white/10 text-white/70 text-[11px]"
                          size="sm"
                          variant="flat"
                        >
                          {t("COL_DEMAND")}{" "}
                          <span className="text-white font-medium">
                            {hasDemand ? demand : "-"}
                          </span>
                        </Chip>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        <div className="block rounded-xl ring-1 ring-white/10 overflow-x-auto">
          <Table
            removeWrapper
            aria-label="Item values table"
            classNames={{
              table: "min-w-full",
              tr: "rounded-none",
              th: "bg-white/5 text-white/80 rounded-none first:rounded-none last:rounded-none",
              thead: "rounded-none [&>tr]:first:rounded-none",
            }}
          >
            <TableHeader>
              <TableColumn className="w-14">{t("COL_ITEM")}</TableColumn>
              <TableColumn>{t("COL_NAME")}</TableColumn>
              <TableColumn className="hidden md:table-cell">
                {t("COL_TYPE")}
              </TableColumn>
              <TableColumn className="hidden lg:table-cell">
                {t("COL_RARITY")}
              </TableColumn>
              <TableColumn className="text-center">
                {t("COL_DEMAND")}
              </TableColumn>
              <TableColumn className="text-right">
                {t("COL_MARKET")}
              </TableColumn>
            </TableHeader>
            <TableBody
              emptyContent={
                <div className="py-10 text-center text-white/60">
                  {t("EMPTY")}
                </div>
              }
            >
              {items.map((i) => {
                const color = rarityHex(i.rarity, i.chroma);
                const gradient = i.chroma
                  ? "linear-gradient(45deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0)"
                  : `linear-gradient(90deg, ${hexToRgba(color, 0.6)}, ${hexToRgba(color, 0.1)})`;
                const demand = i.currentPrices?.demand;
                const hasDemand =
                  typeof demand === "number" && !Number.isNaN(demand);
                return (
                  <TableRow key={i.id} className="hover:bg-white/5">
                    <TableCell>
                      <div className="h-10 w-10 relative overflow-hidden rounded-md bg-white/5">
                        {i.image ? (
                          <Image
                            fill
                            alt={i.displayName}
                            className="object-cover"
                            sizes="40px"
                            src={i.image}
                          />
                        ) : (
                          <div className="h-full w-full grid place-items-center text-white/40 text-xs">
                            N/A
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="text-white font-medium">
                          {i.displayName}
                        </span>
                        {i.chroma && (
                          <Chip
                            className="bg-white/10 text-white/70"
                            size="sm"
                            variant="flat"
                          >
                            {t("CHROMA")}
                          </Chip>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <span className="text-white/80">{i.type || "-"}</span>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {i.chroma ? (
                        <div
                          className="inline-flex rounded-xl bg-opacity-50 p-px"
                          style={{
                            background:
                              "linear-gradient(45deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0)",
                          }}
                        >
                          <Chip
                            className="text-white bg-[#0B0F17]/70"
                            size="sm"
                            style={{ border: "1px solid transparent" }}
                            variant="flat"
                          >
                            {i.rarity || "-"}
                          </Chip>
                        </div>
                      ) : (
                        <Chip
                          className="text-white ring-1"
                          size="sm"
                          style={
                            {
                              background: gradient,
                              "--tw-ring-color": hexToRgba(color, 5),
                            } as React.CSSProperties
                          }
                          variant="flat"
                        >
                          {i.rarity || "-"}
                        </Chip>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      {hasDemand ? (
                        <Chip
                          className="bg-white/10 text-white/80"
                          size="sm"
                          variant="flat"
                        >
                          {demand}
                        </Chip>
                      ) : (
                        <span className="text-white/60">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="text-white">
                        {formatValue(i.currentPrices?.marketPrice)}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
