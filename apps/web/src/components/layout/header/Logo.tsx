"use client";

import Logo3D from "@web/public/images/tradeArrows.png";
import { Link as LocaleLink } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import Image from "next/image";

export default function Logo() {
  const { isAuthenticated } = useAuthStore();
  const linkHref = isAuthenticated ? "/trade-mm2" : "/";

  return (
    <LocaleLink
      className="w-auto h-auto rtl:pr-2  lg:flex hidden items-center justify-center"
      href={linkHref}
    >
      <div className="flex items-center gap-2 animate-fade-in">
        <div className="animate-fade-scale-in">
          <Image
            priority
            alt="general-site-name"
            className="object-cover h-full w-full max-w-[30px]"
            src={Logo3D}
          />
        </div>
        <div
          className="text-white font-bold text-xl animate-fade-in"
          style={{ animationDelay: "300ms" }}
        >
          BLOX<i className="font-semibold">SWAPS</i>
        </div>
      </div>
    </LocaleLink>
  );
}
