"use client";

import { Spinner } from "@heroui/react";
import {
  CaretRightIcon,
  type Icon as PhosphorIcon,
} from "@phosphor-icons/react";

export default function MethodOption({
  detail,
  icon: Icon,
  isPending,
  onPress,
  title,
}: {
  detail: string;
  icon: PhosphorIcon;
  isPending: boolean;
  onPress: () => void;
  title: string;
}) {
  return (
    <button
      className="group relative flex w-full items-start gap-3 overflow-hidden rounded-[14px] border border-border bg-white/[0.02] p-4 text-left transition-colors hover:border-roblox/40 hover:bg-white/[0.045] focus-visible:border-roblox/60 focus-visible:outline-none disabled:opacity-60"
      disabled={isPending}
      onClick={onPress}
      type="button"
    >
      <span className="absolute inset-y-0 left-0 w-0.5 origin-bottom scale-y-0 bg-roblox transition-transform duration-300 ease-out group-hover:scale-y-100 motion-reduce:transition-none" />
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-border bg-black/40 text-roblox">
        {isPending ? <Spinner color="current" size="sm" /> : <Icon size={18} />}
      </span>
      <span className="flex flex-1 flex-col gap-1">
        <span className="text-sm font-semibold text-white">{title}</span>
        <span className="text-xs leading-relaxed text-white/55">{detail}</span>
      </span>
      <CaretRightIcon
        className="mt-2.5 shrink-0 text-white/25 transition-all duration-300 ease-out group-hover:translate-x-0.5 group-hover:text-white/60 motion-reduce:transition-none"
        size={16}
      />
    </button>
  );
}
