"use client";

import { cn } from "@heroui/theme";
import LogoLoop, { type LogoItem } from "@web/src/components/ui/common/LogoLoop";
import { useTranslations } from "next-intl";
import Image from "next/image";

interface Creator {
  name: string;
  avatar: string;
  videoUrl: string;
}

const CREATORS: Creator[] = [
  {
    name: "@eicoree",
    avatar: "/images/homepage/content-creators/eicore.jpg",
    videoUrl: "https://www.tiktok.com/@eicoree/video/7591262183917440269",
  },
  {
    name: "@Unsichtiger",
    avatar: "/images/homepage/content-creators/Unsichtiger.jpg",
    videoUrl: "https://www.youtube.com/shorts/EHGB2Cea0lY",
  },
  {
    name: "@HayaHtk",
    avatar: "/images/homepage/content-creators/HTK.jpg",
    videoUrl: "https://www.youtube.com/watch?v=jfzULID3eVM",
  },
  {
    name: "@mm2.praised",
    avatar: "/images/homepage/content-creators/praised.jpg",
    videoUrl: "https://www.youtube.com/watch?v=ElYamcCzZnM",
  },
  {
    name: "@ro_kka",
    avatar: "/images/homepage/content-creators/rokaya.jpg",
    videoUrl: "https://www.youtube.com/shorts/N4mglfhbsN0",
  },
  {
    name: "@danyrbxx",
    avatar: "/images/homepage/content-creators/danyrbx.jpg",
    videoUrl: "https://www.youtube.com/watch?v=AQbwms6b7iQ",
  },
];

const CreatorCard = ({ creator }: { creator: Creator }) => {
  return (
    <div
      className={cn(
        "relative w-24 h-24 rounded-full overflow-hidden",
        "hover:scale-105 hover:ring-2 hover:ring-accent/50",
        "transition-all duration-300 ease-out",
        "group cursor-pointer shrink-0",
      )}
    >
      <Image
        src={creator.avatar}
        alt={creator.name}
        fill
        className="object-cover group-hover:scale-110 transition-transform duration-300"
      />
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 mb-1.5">
        <span className="bg-black/70 backdrop-blur-sm px-2 py-0.5 rounded-full text-white font-semibold text-[10px] whitespace-nowrap">
          {creator.name}
        </span>
      </div>
    </div>
  );
};

const Header = () => {
  const t = useTranslations("PAGES.HOME_PAGE.CREATORS_SECTION");

  return (
    <div className="w-full flex flex-col items-center gap-3 mb-8">
      <div className="flex items-center gap-4 w-full">
        <div className="h-px flex-1 bg-linear-to-r from-transparent via-white/20 to-white/50" />
        <h3 className="font-semibold text-2xl lg:text-3xl text-center shrink-0">
          {t.rich("HEADING", {
            accent: (chunks) => <span className="text-accent">{chunks}</span>,
          })}
        </h3>
        <div className="h-px flex-1 bg-linear-to-l from-transparent via-accent/20 to-accent/50" />
      </div>
    </div>
  );
};

export default function CreatorsSection() {
  // Convert creators to LogoItem format
  const logos: LogoItem[] = CREATORS.map((creator) => ({
    node: <CreatorCard creator={creator} />,
    href: creator.videoUrl,
    title: creator.name,
    ariaLabel: `Watch ${creator.name}'s video`,
  }));

  return (
    <section className="h-fit w-full px-9 sm:px-16 py-16 xl:px-56 2xl:px-72 relative overflow-visible">
      <Header />

      <div className="py-4 overflow-hidden">
        <div className="flex flex-col gap-4 overflow-visible">
          <LogoLoop
            logos={logos}
            speed={60}
            direction="left"
            gap={16}
            logoHeight={48}
            pauseOnHover
            fadeOut
            fadeOutColor="#06080d"
            ariaLabel="Content creators"
          />
        </div>
      </div>

      {/* Subtle background glow */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 opacity-20 blur-[150px] pointer-events-none"
        style={{
          background: "radial-gradient(circle, #EA384D 0%, transparent 70%)",
        }}
      />
    </section>
  );
}
