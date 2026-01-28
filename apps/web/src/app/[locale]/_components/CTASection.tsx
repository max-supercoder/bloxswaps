import { cn } from "@heroui/theme";
import CTACharacter from "@web/public/images/homepage/cta-character.png";
import CTAGingerscopeBehindCharacter from "@web/public/images/homepage/cta-gingerscope-2.png";
import CTAGingerscope from "@web/public/images/homepage/cta-gingerscope.png";
import Image from "next/image";
import { SiRoblox } from "react-icons/si";
import RadialGlow from "./common/RadialGlow";
export default function CTASection() {
  return (
    <section className="h-fit w-full px-9 sm:px-16 xl:px-56 2xl:px-72 pb-16 relative">
      {/* Wrapper for overflow */}
      <div className="relative w-full max-w-7xl mx-auto">
        <div
          className="relative w-full min-h-[280px] md:h-[332px] rounded-[18px] overflow-hidden flex items-center"
          style={{
            background:
              "radial-gradient(57.62% 151.02% at 100% 100%, rgba(255,255,255,0.15) 0%, rgba(234,56,77,0) 100%), linear-gradient(90deg, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0) 100%), #EA384D",
          }}
        >
          {/* Dotted pattern - top right */}
          <div className="hidden md:block absolute z-5 h-167 w-167 -right-38 -top-42 dotted-pattern-circular-grid-bg pointer-events-none" />

          {/* Gingerscope 2 - smaller rotated texture */}
          <Image
            src={CTAGingerscopeBehindCharacter}
            alt="Gingerscope behind character"
            width={486}
            height={237}
            className="hidden lg:block absolute z-10 left-[755px] top-[74px] pointer-events-none select-none object-cover"
            aria-hidden="true"
          />

          {/* Radial glow behind character */}
          <RadialGlow className="hidden md:block right-[15%] top-1/2 -translate-y-1/2 w-80 h-80 z-5" />

          {/* Character render image */}
          <Image
            src={CTACharacter}
            alt="CTA Character"
            className="hidden md:block absolute pointer-events-none -right-[12%] -bottom-1/2 select-none z-10 h-[400px] md:h-[600px] md:w-[600px] w-auto object-contain rotate-6"
            aria-hidden="true"
          />

          {/* Text Content (Frame 108) */}
          <div className="relative z-20 flex flex-col items-center md:items-start gap-4 md:gap-[21px] px-6 sm:px-8 md:px-16 py-8 md:py-12 w-full md:max-w-[506px]">
            {/* Frame 107 - heading + subtitle */}
            <div className="flex flex-col items-center md:items-start gap-2.5 text-center md:text-left">
              <h2 className="font-extrabold uppercase text-white leading-[120%] text-[24px] sm:text-[32px] lg:text-[44.9px]">
                <span className="whitespace-nowrap">START UPGRADING</span>
                <br />
                <span className="whitespace-nowrap">YOUR INVENTORY</span>
              </h2>

              <p className="text-white font-medium text-sm md:text-base leading-[144%]">
                Stop wasting time waiting in lobbies. Use our bot to get your{" "}
                <span className="hidden lg:inline">
                  <br />
                </span>
                dream items instantly right now!
              </p>
            </div>

            {/* CTA Button */}
            <button
              type="button"
              className={cn(
                // Gradient border (outer layer)
                "before:absolute before:inset-0 before:rounded-md",
                "before:bg-linear-to-tl/srgb before:to-[#FFF2F3] to:from-[0.03%]  before:via-[#FFF2F3] before:via-50%  before:to-[99.97%] before:from-[#FFF2F3] before:shadow-lg",
                "before:-z-10", // Gradient background (inner layer) - inset creates the border
                "after:absolute after:inset-px", // 2px = border thickness
                "after:rounded-md after:bg-white after:inset-shadow-2xs/5",
                "after:-bg-linear-[94deg] after:from-[#FFF2F3] via-[#FFE6E9] after:to-[#FFE6E9] ",
                "after:-z-5",
                "rounded-md",

                // Content layer
                "relative z-10",
                "px-4 py-2.5 md:px-5 md:py-3 flex items-center justify-center",
                "text-accent font-semibold text-base md:text-lg cursor-pointer",
                "hover:before:opacity-75 transition-all",
              )}
            >
              <SiRoblox className="mr-2 -translate-y-0.5" size={21} />
              Start Trading
            </button>
            {/* Dotted pattern - bottom left */}
            <div className="hidden md:block absolute z-5 h-111 w-111 -left-63 opacity-60 -bottom-58 -rotate-180 dotted-pattern-circular-grid-bg pointer-events-none" />
          </div>
        </div>
        {/* Gingerscope 3 - large overlay texture (outside overflow-hidden container) */}
        <Image
          src={CTAGingerscope}
          alt="Gingerscope in the background"
          fill
          className="absolute mix-blend-overlay pointer-events-none select-none object-cover rounded-[18px]"
          aria-hidden="true"
        />

        {/* Main CTA Container */}
      </div>
    </section>
  );
}
