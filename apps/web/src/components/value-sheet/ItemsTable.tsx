"use client";

import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import { Chip, Table } from "@heroui/react";
import { useDeviceType } from "@web/src/hooks/util/useDeviceType";
import Image from "next/image";
import { useTranslations } from "next-intl";
import type React from "react";
import { formatValue, hexToRgba, rarityHex } from "./utils";

type Props = {
  items: ItemDetailsQuantityResponseDto[];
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
                          variant="soft"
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
          {items.length === 0 ? (
            <div className="py-10 text-center text-white/60">{t("EMPTY")}</div>
          ) : (
            <Table className="w-full" variant="secondary">
              <Table.ScrollContainer className="w-full">
                <Table.Content aria-label="Item values table">
                  <Table.Header>
                    <Table.Column className="w-14 bg-white/5 text-white/80">
                      {t("COL_ITEM")}
                    </Table.Column>
                    <Table.Column className="bg-white/5 text-white/80">
                      {t("COL_NAME")}
                    </Table.Column>
                    <Table.Column className="hidden bg-white/5 text-white/80 md:table-cell">
                      {t("COL_TYPE")}
                    </Table.Column>
                    <Table.Column className="hidden bg-white/5 text-white/80 lg:table-cell">
                      {t("COL_RARITY")}
                    </Table.Column>
                    <Table.Column className="bg-white/5 text-center text-white/80">
                      {t("COL_DEMAND")}
                    </Table.Column>
                    <Table.Column className="bg-white/5 text-right text-white/80">
                      {t("COL_MARKET")}
                    </Table.Column>
                  </Table.Header>
                  <Table.Body>
                    {items.map((i) => {
                      const color = rarityHex(i.rarity, i.chroma);
                      const gradient = i.chroma
                        ? "linear-gradient(45deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0)"
                        : `linear-gradient(90deg, ${hexToRgba(color, 0.6)}, ${hexToRgba(color, 0.1)})`;
                      const demand = i.currentPrices?.demand;
                      const hasDemand =
                        typeof demand === "number" && !Number.isNaN(demand);
                      return (
                        <Table.Row key={i.id} className="hover:bg-white/5">
                          <Table.Cell>
                            <div className="relative h-10 w-10 overflow-hidden rounded-md bg-white/5">
                              {i.image ? (
                                <Image
                                  fill
                                  alt={i.displayName}
                                  className="object-cover"
                                  sizes="40px"
                                  src={i.image}
                                />
                              ) : (
                                <div className="grid h-full w-full place-items-center text-xs text-white/40">
                                  N/A
                                </div>
                              )}
                            </div>
                          </Table.Cell>
                          <Table.Cell>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-white">
                                {i.displayName}
                              </span>
                              {i.chroma && (
                                <Chip
                                  className="bg-white/10 text-white/70"
                                  size="sm"
                                  variant="soft"
                                >
                                  {t("CHROMA")}
                                </Chip>
                              )}
                            </div>
                          </Table.Cell>
                          <Table.Cell className="hidden md:table-cell">
                            <span className="text-white/80">
                              {i.type || "-"}
                            </span>
                          </Table.Cell>
                          <Table.Cell className="hidden lg:table-cell">
                            {i.chroma ? (
                              <div
                                className="inline-flex rounded-xl bg-opacity-50 p-px"
                                style={{
                                  background:
                                    "linear-gradient(45deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0)",
                                }}
                              >
                                <Chip
                                  className="bg-overlay/70 text-white"
                                  size="sm"
                                  style={{ border: "1px solid transparent" }}
                                  variant="soft"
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
                                variant="soft"
                              >
                                {i.rarity || "-"}
                              </Chip>
                            )}
                          </Table.Cell>
                          <Table.Cell className="text-center">
                            {hasDemand ? (
                              <Chip
                                className="bg-white/10 text-white/80"
                                size="sm"
                                variant="soft"
                              >
                                {demand}
                              </Chip>
                            ) : (
                              <span className="text-white/60">-</span>
                            )}
                          </Table.Cell>
                          <Table.Cell className="text-right">
                            <span className="text-white">
                              {formatValue(i.currentPrices?.marketPrice)}
                            </span>
                          </Table.Cell>
                        </Table.Row>
                      );
                    })}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          )}
        </div>
      )}
    </>
  );
}
