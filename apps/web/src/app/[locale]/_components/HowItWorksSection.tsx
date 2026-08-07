"use client";
import { cn, ProgressBar } from "@heroui/react";
import { YouTubeEmbed } from "@next/third-parties/google";
import {
  ArrowsLeftRightIcon,
  CursorClickIcon,
  HouseLineIcon,
  LightningIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { HandshakeIcon } from "@phosphor-icons/react/dist/ssr";
import env from "@web/env.mts";
import { useIsRTL } from "@web/src/hooks/util/useIsRTL";
import { useTranslations } from "next-intl";
import {
  type CSSProperties,
  memo,
  type SVGProps,
  useEffect,
  useState,
} from "react";
import RadialGlow from "./common/RadialGlow";

type YouTubePlayer = {
  playVideo: () => void;
  mute: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
};

interface YouTubePlayerElement extends Element {
  getYTPlayer: () => Promise<YouTubePlayer>;
}

const Triangle = (props: {
  height: SVGProps<SVGSVGElement>["height"];
  width: SVGProps<SVGSVGElement>["width"];
  className: HTMLElement["className"];
  style: CSSProperties;
}) => (
  <svg
    width={props.width}
    height={props.height}
    viewBox="0 0 17 23"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style={props.style}
  >
    <title>Triangle progress</title>
    <path
      d="M14.0557 7.02787C17.741 8.87049 17.741 14.1295 14.0557 15.9721L9.01987e-07 23L1.90735e-06 -1.00536e-06L14.0557 7.02787Z"
      fill="currentColor"
      className={props.className}
    />
  </svg>
);

const Header = () => {
  const t = useTranslations("PAGES.HOME_PAGE.HOW_IT_WORKS_SECTION");

  return (
    <div className="w-full h-16 md:h-9 relative">
      <div className="w-full absolute inset-0 h-fit flex items-center justify-center max-w-full gap-6 px-1">
        <div className="h-divider w-full shrink bg-linear-to-l from-white/50 via-white/5 to-transparent  sm:max-w-full" />
        <div className="font-semibold text-2xl lg:text-3xl text-center shrink-0 max-w-[218px] sm:max-w-full">
          {t.rich("HEADING", {
            accent: (chunks) => <span className="text-accent">{chunks}</span>,
          })}
        </div>
        <div className="h-divider w-full shrink bg-linear-to-r from-accent/50 via-accent/5 to-transparent sm:max-w-full" />
      </div>
    </div>
  );
};

const youtubeEmbedParamsMap = {
  controls: false,
  disablekb: true,
  loop: true,
  playlist: env.NEXT_PUBLIC_TUTORIAL_YOUTUBE_VIDEO_ID,
  rel: false,
  modestbranding: false,
  playsinline: true,
  mute: true,
  autoplay: true,
};

const videoParams = Object.entries(youtubeEmbedParamsMap)
  .map(([key, value]) => {
    if (typeof value === "string") return `${key}=${value}`;
    return `${key}=${value ? "1" : "0"}`;
  })
  .join("&");

const VideoPlayer = memo(() => {
  return (
    <div className="bg-surface flex justify-center items-center relative aspect-video w-xs sm:w-xl md:w-3xl p-2 rounded-xl shrink-0 z-10 pointer-events-none">
      <YouTubeEmbed
        style="position: absolute; inset: 0rem; margin: 1rem; max-width: 100%;"
        videoid="VkbpQqy6n1s"
        params={videoParams}
        js-api
      />
    </div>
  );
});

const PROGRESS_CHECKPOINTS = [10, 45, 75];

// How often to re-check whether lite-youtube has finished building its YouTube player
const PLAYER_POLL_MS = 50;

// Progress-bar refresh rate. Fast enough to look continuous, slow enough not to re-render the
// section 100 times a second.
const PROGRESS_POLL_MS = 250;

const HowItWorksStepsCheckpoints = (props: { progress: number }) => {
  const isRTL = useIsRTL();

  return (
    <div
      className={cn(
        "flex flex-col w-4 h-full justify-start relative",
        isRTL ? "translate-x-1" : "-translate-x-1",
      )}
    >
      {PROGRESS_CHECKPOINTS.map((percentage) => {
        const triangleDimensions = {
          height: 23,
          width: 17,
        };
        const isActive = props.progress >= percentage;
        const topPosition = `calc(${percentage}% - ${triangleDimensions.height / 2}px)`;
        return (
          <Triangle
            key={`${percentage}-triangle-checkpoint`}
            height={triangleDimensions.height}
            width={triangleDimensions.width}
            style={{
              position: "absolute",
              top: topPosition,
              transform: isRTL
                ? "translateY(-60%) scaleX(-1)"
                : "translateY(-60%)",
            }}
            className={
              cn(
                isActive ? "text-accent" : "text-default",
                "transition-colors delay-75",
              ) ?? ""
            }
          />
        );
      })}
    </div>
  );
};

const HowItWorksStepsProgressBar = (props: { progress: number }) => {
  const t = useTranslations("PAGES.HOME_PAGE.HOW_IT_WORKS_SECTION");
  const isRTL = useIsRTL();

  return (
    <div className="h-full w-2 relative">
      <ProgressBar
        className={cn(
          "w-[650px] h-2 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rotate-90 origin-center",
          isRTL && "scale-x-[-1]",
          "[&_.progress-bar__track]:drop-shadow-md [&_.progress-bar__track]:border [&_.progress-bar__track]:border-default [&_.progress-bar__track]:bg-default",
          "[&_.progress-bar__fill]:bg-accent [&_.progress-bar__fill]:transition-all [&_.progress-bar__fill]:duration-[10ms] [&_.progress-bar__fill]:ease-linear",
        )}
        aria-label={t("VIDEO_PROGRESS_ARIA")}
        value={props.progress}
      >
        <ProgressBar.Track>
          <ProgressBar.Fill />
        </ProgressBar.Track>
      </ProgressBar>
    </div>
  );
};

const HowItWorksStepsParagraphs = () => {
  const t = useTranslations("PAGES.HOME_PAGE.HOW_IT_WORKS_SECTION.STEPS");
  const ICON_SIZE = 34;
  const paragraphs = [
    {
      icon: <UserIcon className="text-accent" size={ICON_SIZE} weight="fill" />,
      heading: t("STEP_1.HEADING"),
      description: t("STEP_1.DESCRIPTION"),
    },
    {
      icon: (
        <CursorClickIcon
          className="text-accent"
          size={ICON_SIZE}
          weight="fill"
        />
      ),
      heading: t("STEP_2.HEADING"),
      description: t("STEP_2.DESCRIPTION"),
    },
    {
      icon: (
        <ArrowsLeftRightIcon
          className="text-accent"
          size={ICON_SIZE}
          weight="fill"
        />
      ),
      heading: t("STEP_3.HEADING"),
      description: t("STEP_3.DESCRIPTION"),
    },
  ];

  return (
    <div className="w-full h-[650px] py-4 flex flex-col relative">
      {PROGRESS_CHECKPOINTS.map((percentage, progressIndex) => {
        const paragraph = paragraphs[progressIndex];

        if (!paragraph) return null;

        const { description, heading, icon } = paragraph;

        // Match the triangle positioning: percentage position minus half the icon height, with the same -60% translate offset
        const topPosition = `calc(${percentage}% - ${ICON_SIZE}px)`;

        return (
          <div
            key={`${percentage}-paragraph`}
            className="flex flex-col text-center items-center justify-center 2xl:items-start 2xl:text-start 2xl:justify-start absolute gap-2 w-full"
            style={{
              top: topPosition,
            }}
          >
            {icon}
            <div className="font-semibold text-xl uppercase">
              {heading.split(" ").map((word, index, wordsArray) =>
                progressIndex !== PROGRESS_CHECKPOINTS.length - 1 ? (
                  <span
                    key={`highlited-${word}`}
                    className={`${index === 0 && "text-accent"} `}
                  >
                    {word}{" "}
                  </span>
                ) : (
                  <span
                    key={`highlited-${word}`}
                    className={`${index === wordsArray.length - 1 && "text-accent"}`}
                  >
                    {word}{" "}
                  </span>
                ),
              )}
            </div>
            <p className="whitespace-normal text-md text-gray-500">
              {" "}
              {description}
            </p>
          </div>
        );
      })}
    </div>
  );
};

const Body = () => {
  const [videoProgress, setVideoProgress] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout>;
    let progressTimer: ReturnType<typeof setInterval>;

    const initPlayer = async () => {
      if (cancelled) return;

      const player =
        document.querySelector<YouTubePlayerElement>("lite-youtube");
      // lite-youtube upgrades as a custom element — gaining getYTPlayer — before it builds the
      // underlying iframe, and until then getYTPlayer() resolves to undefined. Testing for the
      // resolved player rather than the method is what makes this safe.
      const ytPlayer = await player?.getYTPlayer?.();

      if (cancelled) return;

      if (!ytPlayer) {
        retryTimer = setTimeout(initPlayer, PLAYER_POLL_MS);
        return;
      }

      ytPlayer.mute();
      ytPlayer.playVideo();

      progressTimer = setInterval(() => {
        const duration = ytPlayer.getDuration();
        if (!duration) return;
        setVideoProgress(
          Math.round((ytPlayer.getCurrentTime() / duration) * 100),
        );
      }, PROGRESS_POLL_MS);
    };

    initPlayer();

    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
      clearInterval(progressTimer);
    };
  }, []);

  return (
    <div className="w-full h-full flex flex-col items-center 2xl:items-start 2xl:flex-row gap-6">
      <RadialGlow className="top-1/2 right-0" />
      <div className="hidden 2xl:flex justify-start h-[650px]">
        <HowItWorksStepsProgressBar progress={videoProgress} />
        <HowItWorksStepsCheckpoints progress={videoProgress} />
      </div>
      <HowItWorksStepsParagraphs />

      <VideoPlayer />
      <div className="absolute h-120 w-120 right-0 bottom-0 z-0 dotted-pattern-circular-grid-bg opacity-5 before:opacity-50 pointer-events-none" />
    </div>
  );
};

const CARD_ICON_SIZE = 38;

const Footer = () => {
  const t = useTranslations("PAGES.HOME_PAGE.HOW_IT_WORKS_SECTION.CARDS");
  const cards = [
    {
      icon: <HandshakeIcon size={CARD_ICON_SIZE} weight="fill" />,
      title: t("CARD_1.TITLE"),
      description: t("CARD_1.DESCRIPTION"),
    },
    {
      icon: <HouseLineIcon size={CARD_ICON_SIZE} weight="fill" />,
      title: t("CARD_2.TITLE"),
      description: t("CARD_2.DESCRIPTION"),
    },
    {
      icon: <LightningIcon size={CARD_ICON_SIZE} weight="fill" />,
      title: t("CARD_3.TITLE"),
      description: t("CARD_3.DESCRIPTION"),
    },
  ];

  return (
    <>
      <div className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {cards.map((card) => (
          <div
            key={`${card.title}-card`}
            className="flex flex-col items-start gap-4 rounded-[13px]  "
          >
            <div className="w-full h-[38px] flex items-center gap-2.5 justify-start text-white">
              {card.icon}
              <div className="font-semibold text-lg leading-[112%] text-white uppercase whitespace-pre-line">
                {card.title}
              </div>
            </div>

            <p className="font-normal text-sm leading-[140%] text-foreground/66">
              {card.description}
            </p>
          </div>
        ))}
      </div>

      {/* Gradient Divider */}
      <div className="w-full h-px bg-linear-to-r from-transparent via-accent to-transparent mt-6" />
    </>
  );
};

export default function HowItWorksSection() {
  return (
    <section className="h-fit w-full px-9 sm:px-16 xl:px-56 2xl:px-72 relative flex flex-col gap-9 overflow-hidden">
      <Header />
      <Body />
      <Footer />
    </section>
  );
}
