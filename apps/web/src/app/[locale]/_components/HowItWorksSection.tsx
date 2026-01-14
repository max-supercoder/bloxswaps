"use client";
import { Progress } from "@heroui/react";
import { YouTubeEmbed } from "@next/third-parties/google";
import { memo, useEffect, useState } from "react";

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

const Header = () => (
  <div className="w-full h-16 md:h-9 relative">
    <div className="w-full absolute inset-0 h-fit flex items-center justify-center max-w-full gap-6 px-1">
      <div className="h-divider w-full shrink bg-linear-to-l from-white/50 via-white/5 to-transparent  sm:max-w-full" />
      <h3 className="font-semibold text-2xl lg:text-3xl text-center shrink-0 max-w-[218px] sm:max-w-full">
        START TRADING IN <span className="text-accent">3 EASY STEPS!</span>
      </h3>
      <div className="h-divider w-full shrink bg-linear-to-r from-accent/50 via-accent/5 to-transparent sm:max-w-full" />
    </div>
  </div>
);

const youtubeEmbedParamsMap = {
  controls: false,
  disablekb: true,
  loop: true,
  playlist: "mA2AcTbuTzI",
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
    <div className="bg-[#131522] flex justify-center items-center relative h-[452px] w-3xl p-2 rounded-xl">
      <YouTubeEmbed
        style="position: absolute; inset: 0rem; margin: 1rem; max-width: 100%;"
        videoid="mA2AcTbuTzI"
        params={videoParams}
        js-api
      />
    </div>
  );
});

const Body = () => {
  const [videoProgress, setVideoProgress] = useState(0);

  useEffect(() => {
    const initPlayer = async () => {
      const player: YouTubePlayerElement | null = document.querySelector("lite-youtube");

      if (!player) return setTimeout(initPlayer, 50);
      if (!("getYTPlayer" in player)) return setTimeout(initPlayer, 50);

      const ytPlayer = await player.getYTPlayer();
      ytPlayer.mute();
      ytPlayer.playVideo();

      setInterval(() => {
        setVideoProgress(Math.round((ytPlayer.getCurrentTime() / ytPlayer.getDuration()) * 100));
      }, 10);
    };

    initPlayer();
  }, []);

  return (
    <div className="w-full h-full flex gap-6">
      <div className="flex justify-center items-center h-[500px]">
        <div className="h-full w-4 relative">
          <Progress
            classNames={{
              base: "w-[500px] h-4 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rotate-90 origin-center",
              track: "drop-shadow-md border border-default bg-default-100",
              indicator: "bg-accent transition-all duration-[10ms] ease-linear",
              label: "hidden",
              value: "hidden",
            }}
            aria-label="Video progress"
            value={videoProgress}
          />
        </div>
      </div>
      <VideoPlayer />
    </div>
  );
};

export default function HowItWorksSection() {
  return (
    <section className="h-fit w-full px-9 sm:px-16 pb-16 xl:px-56 2xl:px-72 relative flex flex-col gap-9">
      <Header />
      <Body />
    </section>
  );
}
