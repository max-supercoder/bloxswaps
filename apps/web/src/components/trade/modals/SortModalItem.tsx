import { Button, Divider } from '@nextui-org/react';
import { ArrowUpNarrowWideIcon } from 'lucide-react';
import React from 'react';

export default function SortModalItem({
  title,
  hideDivider,
}: {
  title: string;
  hideDivider?: boolean;
}) {
  return (
    <div className="w-full">
      <Button className="w-full gap-1.5 flex justify-center items-center p-4">
        <ArrowUpNarrowWideIcon height={15} width={15} />
        <p className="text-white text-sm font-medium font-rubik">{title}</p>
      </Button>
      {!hideDivider && <Divider className="border-[#323951]" />}
    </div>
  );
}
