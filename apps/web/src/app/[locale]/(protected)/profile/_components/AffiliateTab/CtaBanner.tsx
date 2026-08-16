import { cn } from "@heroui/react";
import { CaretRightIcon } from "@phosphor-icons/react";
import env from "@web/env.mts";
import CtaCoin from "@web/public/images/affiliate/cta-coin.png";
import CtaMoney from "@web/public/images/affiliate/cta-money.png";
import type { StaticImageData } from "next/image";
import Image from "next/image";
import { useTranslations } from "next-intl";

const HALFTONE_FADE =
  "radial-gradient(55% 130% at 88% 140%, #000 0%, rgba(0,0,0,0.4) 45%, transparent 75%)";

function Backdrop() {
  return (
    <>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rtl:-scale-x-100"
        style={{
          backgroundImage:
            "radial-gradient(70% 170% at 92% 145%, #fff 0%, rgba(250,205,211,0.75) 25%, rgba(245,156,166,0.5) 50%, rgba(234,56,77,0) 100%)",
        }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rtl:-scale-x-100"
        style={{
          backgroundImage:
            "radial-gradient(circle, #fff 2.5px, transparent 2.5px)",
          backgroundSize: "15px 15px",
          maskImage: HALFTONE_FADE,
          WebkitMaskImage: HALFTONE_FADE,
        }}
      />
    </>
  );
}

function Prop({ className, src }: { className: string; src: StaticImageData }) {
  const t = useTranslations("AFFILIATE.A11Y");

  return (
    <Image
      alt={t("CTA_DECORATION")}
      className={cn(
        "absolute h-auto drop-shadow-[0_36px_65px_#a7081c]",
        className,
      )}
      src={src}
    />
  );
}

export default function CtaBanner() {
  const t = useTranslations("AFFILIATE.CTA");

  return (
    <section className="relative overflow-hidden rounded-3xl bg-btn-grad @3xl:rounded-[30px]">
      <Backdrop />

      <div
        aria-hidden
        className="pointer-events-none absolute end-0 bottom-0 aspect-[362/240] w-full max-w-[440px] @3xl:hidden"
      >
        <Prop
          className="end-[-8.8%] top-[15%] w-[79.3%] -rotate-90"
          src={CtaMoney}
        />
        <Prop
          className="end-[55.6%] top-[59.4%] w-[35.4%] rotate-[-37deg]"
          src={CtaCoin}
        />
        <Prop
          className="end-[7%] top-[26%] w-[13.3%] rotate-[-9deg]"
          src={CtaCoin}
        />
      </div>

      <div
        aria-hidden
        className="pointer-events-none absolute end-0 top-1/2 hidden aspect-[610/281] w-1/2 -translate-y-1/2 @3xl:block"
      >
        <Prop
          className="end-[22.8%] top-[-6%] w-[75.4%] -rotate-90"
          src={CtaMoney}
        />
        <Prop
          className="end-[8.7%] top-[-8.9%] w-[43.9%] rotate-[15deg]"
          src={CtaMoney}
        />
        <Prop
          className="end-[34.7%] top-[-29%] w-[26.7%] rotate-[-37deg]"
          src={CtaCoin}
        />
        <Prop className="end-[74.3%] top-[54.4%] w-[23.2%]" src={CtaCoin} />
        <Prop
          className="end-[85.1%] top-[5.9%] w-[10.6%] rotate-[-9deg]"
          src={CtaCoin}
        />
        <Prop
          className="end-[8.6%] top-[58.1%] w-[14.7%] rotate-[40deg]"
          src={CtaCoin}
        />
      </div>

      <div className="relative flex flex-col items-start gap-3 p-6 pt-7 pb-[135px] @3xl:gap-[21px] @3xl:p-[clamp(28px,3.9cqw,50px)]">
        <div className="flex max-w-[300px] flex-col gap-3 @3xl:max-w-[46cqw] @3xl:gap-2.5">
          <h3 className="font-extrabold text-[30px] text-white uppercase leading-[1.1] @3xl:text-[clamp(28px,3.5cqw,45px)] @3xl:leading-[1.2]">
            {t("TITLE")}
          </h3>
          <p className="font-medium text-[13px] text-white leading-[1.45] @3xl:text-[clamp(13px,1.25cqw,16px)] @3xl:leading-[1.44]">
            {t("DESCRIPTION")}
          </p>
        </div>
        <a
          className="flex items-center gap-2.5 rounded-2xl bg-linear-to-r from-[#fff2f3] to-[#ffe6e9] py-[15px] ps-6 pe-5 font-semibold text-[16px] text-accent transition-opacity hover:opacity-90 @3xl:h-[53px] @3xl:gap-[15px] @3xl:rounded-[20px] @3xl:border @3xl:border-white @3xl:px-[25px] @3xl:py-0 @3xl:text-[17px]"
          href={env.NEXT_PUBLIC_SITE_DISCORD}
          rel="noopener noreferrer"
          target="_blank"
        >
          {t("BUTTON")}
          <CaretRightIcon className="size-3.5 rtl:rotate-180" weight="bold" />
        </a>
      </div>
    </section>
  );
}
