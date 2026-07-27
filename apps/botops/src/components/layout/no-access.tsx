"use client";

import Logo from "@botops/public/svg/Logo.svg";
import type { Operator } from "@botops/src/types/operator";
import { UserCircleMinusIcon } from "@phosphor-icons/react";
import Image from "next/image";

export function NoAccess({ email }: { email: Operator["email"] }) {
  return (
    <div className="grid min-h-screen place-items-center bg-background p-6">
      <div className="w-[min(430px,92vw)] animate-bo-in">
        <Image
          alt="Bloxswaps"
          className="mb-[22px] h-auto w-[132px]"
          priority
          src={Logo}
        />
        <div className="mb-[9px] flex items-center gap-[9px]">
          <UserCircleMinusIcon
            className="flex-none text-warning"
            size={19}
            weight="fill"
          />
          <h2 className="font-bold text-[15px] tracking-[-0.01em]">
            You&apos;re not on the operators list
          </h2>
        </div>
        <p className="text-[12.5px] text-muted leading-[1.6] text-pretty">
          Cloudflare Access let you in, but{" "}
          <span className="text-foreground">{email}</span> has no admin or
          moderator role on Bloxswaps, so there&apos;s nothing here you can see
          yet. Ask an admin to add your role, then reload.
        </p>
        <div className="mt-[18px] flex gap-2">
          <button
            className="h-[31px] rounded-[7px] bg-accent px-3.5 font-semibold text-[12px] text-accent-foreground shadow-[0_6px_24px_-8px_color-mix(in_oklab,var(--accent)_55%,transparent)] transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]"
            data-btn
            onClick={() => window.location.reload()}
            type="button"
          >
            Reload
          </button>
          <a
            className="flex h-[31px] items-center rounded-[7px] border border-border bg-surface px-[13px] text-[12px] text-foreground transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18]"
            data-btn
            href="https://discord.com/app"
            rel="noreferrer"
            target="_blank"
          >
            Ask in #ops
          </a>
        </div>
      </div>
    </div>
  );
}
