'use client';

import {
  Chip,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from '@heroui/react';
import type { InventoryItem } from '@web/src/@types/api.responses';
import Image from 'next/image';
import React from 'react';
import { formatPrice, hexToRgba, rarityHex } from './utils';

type Props = {
  items: InventoryItem[];
};

export default function ItemsTable({ items }: Props) {
  return (
    <>
      {/* Desktop/Tablets: Table view */}
      <div className="hidden sm:block">
        <Table
          removeWrapper
          aria-label="Item prices table"
          classNames={{
            table: 'min-w-full',
            th: 'bg-white/5 text-white/80',
          }}
        >
          <TableHeader>
            <TableColumn className="w-14">Item</TableColumn>
            <TableColumn>Name</TableColumn>
            <TableColumn className="hidden md:table-cell">Type</TableColumn>
            <TableColumn className="hidden lg:table-cell">Rarity</TableColumn>
            <TableColumn className="text-right">Market</TableColumn>
          </TableHeader>
          <TableBody
            emptyContent={
              <div className="py-10 text-center text-white/60">No items to display.</div>
            }
          >
            {items.map((i) => {
              const color = rarityHex(i.rarity, i.chroma);
              const gradient = i.chroma
                ? 'linear-gradient(45deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0)'
                : `linear-gradient(90deg, ${hexToRgba(color, 0.6)}, ${hexToRgba(color, 0.1)})`;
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
                      <span className="text-white font-medium">{i.displayName}</span>
                      {i.chroma && (
                        <Chip className="bg-white/10 text-white/70" size="sm" variant="flat">
                          CHROMA
                        </Chip>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <span className="text-white/80">{i.type || '-'}</span>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {i.chroma ? (
                      <div
                        className="inline-flex rounded-xl bg-opacity-50 p-[1px]"
                        style={{
                          background:
                            'linear-gradient(45deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0)',
                        }}
                      >
                        <Chip
                          className="text-white bg-[#0B0F17]/70"
                          size="sm"
                          style={{ border: '1px solid transparent' }}
                          variant="flat"
                        >
                          {i.rarity || '-'}
                        </Chip>
                      </div>
                    ) : (
                      <Chip
                        className="text-white ring-1"
                        size="sm"
                        style={
                          {
                            background: gradient,
                            '--tw-ring-color': hexToRgba(color, 5),
                          } as React.CSSProperties
                        }
                        variant="flat"
                      >
                        {i.rarity || '-'}
                      </Chip>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <span className="text-white">{formatPrice(i.currentPrices?.marketPrice)}</span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Mobile: Card list */}
      <div className="sm:hidden">
        {items.length === 0 ? (
          <div className="py-10 text-center text-white/60">No items to display.</div>
        ) : (
          <ul className="divide-y divide-white/10">
            {items.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 relative overflow-hidden rounded-md bg-white/5 shrink-0">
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
                  <div className="min-w-0">
                    <div className="text-white font-medium truncate">{i.displayName}</div>
                    <div className="text-white/60 text-xs truncate">{i.type || '-'}</div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-white font-semibold">
                    {formatPrice(i.currentPrices?.marketPrice)}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
