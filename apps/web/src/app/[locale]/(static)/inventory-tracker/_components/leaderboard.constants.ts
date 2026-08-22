import beamBronze from "@web/public/images/leaderboard/beam-bronze.svg";
import beamGold from "@web/public/images/leaderboard/beam-gold-glow.svg";
import beamSilver from "@web/public/images/leaderboard/beam-silver.svg";
import floatPumpkinGun from "@web/public/images/leaderboard/float-pumpkin-gun.webp";
import floatScythe from "@web/public/images/leaderboard/float-scythe.webp";
import floatTree from "@web/public/images/leaderboard/float-tree.webp";
import floatTreeAlt from "@web/public/images/leaderboard/float-tree-alt.webp";
import podiumFirst from "@web/public/images/leaderboard/podium-1.png";
import podiumSecond from "@web/public/images/leaderboard/podium-2.webp";
import podiumThird from "@web/public/images/leaderboard/podium-3.webp";
import type { StaticImageData } from "next/image";

export const PODIUM_ORDER = [1, 2, 3] as const;

export type PodiumRank = (typeof PODIUM_ORDER)[number];

export const FRAME_WIDTH = 1640;

export const PODIUM = { height: 619, width: 1213, x: 214, y: 339 } as const;
export const COLUMN = { height: 569, width: 351 } as const;
export const COLUMN_GAP = 431 - COLUMN.width;
export const RUNNER_UP_DROP = 50;

const BAND_TOP = 212.82;
const BAND_HEIGHT = PODIUM.y + PODIUM.height - BAND_TOP;

export const ratio = (value: number, basis: number) =>
  `${(100 * value) / basis}%`;

type ColumnLength = number | { px: number; min: number };

export function column(length: ColumnLength): string {
  if (typeof length === "number") return `${(100 * length) / COLUMN.width}cqw`;
  return `max(${length.min}px, ${column(length.px)})`;
}

const GOLD = "#f1c300";
const GOLD_GLOW = "#ffce00";
const SILVER = "#aeb6c6";
const BRONZE = "#c98a3d";
const BRONZE_RIM = "#bb813a";

const WASH_STEPS = 4;

// Figma blends gradient stops in straight alpha, CSS in premultiplied — so Figma fading a colour to
// transparent black darkens it where CSS keeps it saturated. Sampling the ramp restores the falloff.
function wash(hex: string, end: number) {
  const stops = Array.from({ length: WASH_STEPS + 1 }, (_, step) => {
    const fade = 1 - step / WASH_STEPS;
    const channel = (at: number) =>
      Math.round(Number.parseInt(hex.slice(at, at + 2), 16) * fade);
    const position = ((end * step) / WASH_STEPS).toFixed(2);
    return `rgba(${channel(1)}, ${channel(3)}, ${channel(5)}, ${fade}) ${position}%`;
  });
  return `linear-gradient(180deg, ${stops.join(", ")})`;
}

export const PILLAR_RECT = { height: 500, width: 199, y: -103 } as const;
export const BEAM_RECT = { height: 339, width: 199, y: 58 } as const;

export const PILLAR_FILL = `linear-gradient(180deg, rgba(255,136,0,0) 0%, ${GOLD_GLOW} 100%)`;
export const PILLAR_RADIUS = 20;
export const PILLAR_BLUR = 1;

const BEAM_ART = {
  canvas: { height: 834.587, width: 699 },
  shape: { height: 339, width: 199, x: 250, y: 245.587 },
} as const;

export const BEAM_GLOW_INSET = {
  bottom: ratio(
    BEAM_ART.shape.y + BEAM_ART.shape.height - BEAM_ART.canvas.height,
    BEAM_ART.shape.height,
  ),
  left: ratio(-BEAM_ART.shape.x, BEAM_ART.shape.width),
  right: ratio(
    BEAM_ART.shape.x + BEAM_ART.shape.width - BEAM_ART.canvas.width,
    BEAM_ART.shape.width,
  ),
  top: ratio(-BEAM_ART.shape.y, BEAM_ART.shape.height),
};

export const PODIUM_PLACES = {
  1: {
    accent: GOLD,
    beam: beamGold,
    character: podiumFirst,
    characterRect: { height: 633, width: 398, x: -10, y: -100 },
    order: "order-2",
    pillar: true,
    rim: GOLD,
    wash: wash(GOLD_GLOW, 68),
  },
  2: {
    accent: SILVER,
    beam: beamSilver,
    character: podiumSecond,
    characterRect: { height: 479.01, width: 307.125, x: 61.95, y: 48 },
    order: "order-1",
    pillar: false,
    rim: "#ffffff",
    wash: wash(SILVER, 100),
  },
  3: {
    accent: BRONZE,
    beam: beamBronze,
    character: podiumThird,
    characterRect: { height: 449.988, width: 293.155, x: -2.071, y: 59.983 },
    order: "order-3",
    pillar: false,
    rim: BRONZE_RIM,
    wash: wash(BRONZE, 100),
  },
} as const;

export const CARD = {
  avatar: { px: 85, min: 34 },
  buttonHeight: { px: 39, min: 30 },
  buttonText: { px: 14, min: 11 },
  coin: { px: 22, min: 13 },
  gap: { px: 15, min: 7 },
  itemsText: { px: 13, min: 9 },
  nameText: { px: 25, min: 12 },
  padding: { px: 15, min: 9 },
  rowGap: { px: 10, min: 4 },
  valueGap: { px: 8, min: 4 },
  valueText: { px: 22, min: 11 },
  width: 272,
  y: 397,
} as const;

// The card’s 1px inside stroke: a radial sweep out of its top-right corner, rim colour at the midpoint
export const CARD_RIM =
  "radial-gradient(100% 100% at 100% 0%, rgba(0,0,0,0.15) 0%, var(--place-rim) 49.55%, rgba(0,0,0,0.15) 100%)";

// Masking out everything but a 1px pad leaves the ring, which a background alone cannot draw
export const CARD_RIM_MASK =
  "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)";

export const RANK_LABEL = {
  size: { px: 55, min: 13 },
  trimmedHeight: 38,
  x: 76,
} as const;

type FloatingArt = {
  box: { size: number; x: number; y: number };
  rotate: number;
  size: number;
};

export const FLOATING_ART: (FloatingArt & {
  alt:
    | "ART_PUMPKIN_GUN_ALT"
    | "ART_SCYTHE_ALT"
    | "ART_TREE_GUN_ALT"
    | "ART_TREE_KNIFE_ALT";
  src: StaticImageData;
})[] = [
  {
    alt: "ART_SCYTHE_ALT",
    box: { size: 269, x: 0, y: 200 },
    rotate: 0,
    size: 269,
    src: floatScythe,
  },
  {
    alt: "ART_TREE_GUN_ALT",
    box: { size: 224.141, x: 459, y: 150 },
    rotate: -60,
    size: 164.083,
    src: floatTreeAlt,
  },
  {
    alt: "ART_TREE_KNIFE_ALT",
    box: { size: 247.979, x: 895.5, y: 112.82 },
    rotate: 13.26,
    size: 206.183,
    src: floatTree,
  },
  {
    alt: "ART_PUMPKIN_GUN_ALT",
    box: { size: 313.215, x: 1363.64, y: 627.83 },
    rotate: 30,
    size: 229.289,
    src: floatPumpkinGun,
  },
];

export const FLOATING_COINS: FloatingArt[] = [
  { box: { size: 373.307, x: 1375.07, y: 177.65 }, rotate: -45, size: 263.968 },
  { box: { size: 294.964, x: -97, y: 633 }, rotate: 30, size: 215.929 },
];

export function floatingStyle({ box, rotate, size }: FloatingArt) {
  return {
    left: ratio(box.x + (box.size - size) / 2, FRAME_WIDTH),
    rotate: `${rotate}deg`,
    top: ratio(box.y + (box.size - size) / 2 - BAND_TOP, BAND_HEIGHT),
    width: ratio(size, FRAME_WIDTH),
  };
}

export const COIN_VIGNETTE =
  "radial-gradient(circle, color-mix(in oklab, var(--background) 30%, transparent) 0%, var(--background) 100%)";

export const YOU_ROW_GLOW =
  "radial-gradient(60% 130% at 50% 135%, color-mix(in oklab, var(--accent) 32%, transparent), transparent 72%)";
