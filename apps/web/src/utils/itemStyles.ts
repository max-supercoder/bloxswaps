import { ItemRarity } from "@web/src/utils/constants";

/**
 * This file contains old styles for item cards.
 * It is not used anymore, but is kept here for reference.
 */

export interface ItemStyling {
  typeColor: string;
  glowColors: string[];
  gradient: string;
  borderColor: string;
  radialGradient: string;
  primaryColor: string;
  primaryBg: string;
}

export const getItemCardStylings = (rarity: string): ItemStyling => {
  switch (rarity) {
    case ItemRarity.UNIQUE:
      return {
        typeColor:
          "bg-gradient-to-r text-transparent bg-clip-text from-[#A57C00] via-[#D4AF37] via-[#CFB53B] via-[#9A7D0A] to-[#B8860B]",
        glowColors: [
          "#A57C0000",
          "#A57C00",
          "#D4AF37",
          "#B8860B",
          "#CFB53B",
          "#9A7D0A",
          "#A57C0000",
        ],
        gradient:
          "bg-gradient-to-tr from-[#A57C0090] via-[#D4AF3750] via-[#B8860B30] to-[#0A0C14]",
        borderColor: "border-[#A57C00]",
        radialGradient:
          "bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_40%,rgba(165,124,0,0.25)_100%)]",
        primaryColor: "#A57C00",
        primaryBg:
          "lg:bg-[radial-gradient(circle,rgba(165,124,0,0.05)_0%,rgba(10,12,20,1)_30%,rgba(10,12,20,1)_60%,rgba(165,124,0,0.2)_100%)]",
      };
    case ItemRarity.CHROMA:
      return {
        typeColor:
          "bg-gradient-to-r bg-clip-text from-[#D90000] via-[#E0DA32] via-[#01D803] via-[#00D0DA] via-[#3E0FD6] to-[#DC06E0]",
        glowColors: [
          "#D900008C",
          "#E0DA328C",
          "#01D8038C",
          "#00D0DA8C",
          "#3E0FD68C",
          "#DC06E08C",
          "#DC06E026",
        ],
        primaryColor: "#FE02D3",
        gradient:
          "bg-gradient-to-tr from-[#D9000010] via-[#01D80310] to-[#3E0FD610]",
        borderColor: "", // Chroma might not need a single border color, or it could be dynamic/animated later
        radialGradient:
          "bg-[radial-gradient(circle,rgba(254,2,211,0.1)_40%,rgba(15,18,28,0.5)_100%)]",
        primaryBg:
          "lg:bg-[radial-gradient(circle,rgba(15,18,28,1)_0%,rgba(15,18,28,1)_50%,rgba(220,6,224,0.05)_100%)]",
      };
    case ItemRarity.ANCIENT:
      return {
        typeColor:
          "bg-gradient-to-r text-transparent bg-clip-text from-[#6a4aab] via-[#7952c2] to-[#5d4195]",
        glowColors: ["#5d3bb000", "#5d3bb0", "#7952c2", "#5d3bb000"],
        gradient:
          "bg-gradient-to-tr from-[#5d3bb090] via-[#5d3bb020] to-[#0a0c14]",
        borderColor: "border-[#5d3bb0]",
        primaryColor: "#5d3bb0",
        radialGradient:
          "bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_50%,rgba(93,59,176,0.15)_100%)]",
        primaryBg:
          "lg:bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_50%,rgba(93,59,176,0.15)_100%)]",
      };
    case ItemRarity.GODLY:
      return {
        typeColor:
          "bg-gradient-to-r text-transparent bg-clip-text from-[#800080] via-[#9932CC] to-[#9400D3]",
        glowColors: ["#9932CC00", "#9932CC", "#800080", "#9932CC00"],
        gradient:
          "bg-gradient-to-tr from-[#9932CC90] via-[#9932CC15] to-[#0F121C]",
        borderColor: "border-[#9932CC]",
        radialGradient:
          "bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_50%,rgba(153,50,204,0.15)_100%)]",
        primaryColor: "#9932CC",
        primaryBg:
          "bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_20%,rgba(153,50,204,0.15)_100%)]",
      };
    case ItemRarity.VINTAGE:
      return {
        typeColor:
          "bg-gradient-to-r text-transparent bg-clip-text from-[#FFD700] via-[#FFDF00] to-[#F0E68C]",
        glowColors: ["#FFD70000", "#FFD700", "#FFDF00", "#FFD70000"],
        gradient:
          "bg-gradient-to-tr from-[#FFD70090] via-[#FFD70020] to-[#0F121C]",
        borderColor: "border-[#FFD700]",
        radialGradient:
          "bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_50%,rgba(255,215,0,0.15)_100%)]",
        primaryColor: "#FFD700",
        primaryBg:
          "lg:bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_50%,rgba(255,215,0,0.15)_100%)]",
      };
    case ItemRarity.LEGENDARY:
      return {
        typeColor:
          "bg-gradient-to-r text-transparent bg-clip-text from-[#B71717] via-[#B22222] to-[#B93A3A]",
        glowColors: ["#8B000000", "#8B0000", "#B22222", "#8B000000"],
        gradient:
          "bg-gradient-to-tr from-[#8B000080] via-[#8B000020] to-[#0A0C1450]",
        borderColor: "border-[#8B0000]",
        radialGradient:
          "bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_50%,rgba(139,0,0,0.15)_100%)]",
        primaryColor: "#8B0000",
        primaryBg:
          "lg:bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_50%,rgba(139,0,0,0.15)_100%)]",
      };
    case ItemRarity.RARE:
      return {
        typeColor:
          "bg-gradient-to-r text-transparent bg-clip-text from-[#2E8B57] via-[#3CB371] to-[#98FB98]",
        glowColors: ["#2E8B5700", "#2E8B57", "#3CB371", "#2E8B5700"],
        gradient:
          "bg-gradient-to-tr from-[#2E8B5790] via-[#2E8B5720] to-[#0F121C]",
        borderColor: "border-[#2E8B57]",
        radialGradient:
          "bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_50%,rgba(46,139,87,0.15)_100%)]",
        primaryColor: "#2E8B57",
        primaryBg:
          "lg:bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_50%,rgba(46,139,87,0.15)_100%)]",
      };
    case ItemRarity.UNCOMMON:
      return {
        typeColor:
          "bg-gradient-to-r text-transparent bg-clip-text from-[#1E90FF] via-[#4169E1] to-[#9090F9]",
        glowColors: ["#4169E100", "#4169E1", "#1E90FF", "#4169E100"],
        gradient:
          "bg-gradient-to-tr from-[#4169E190] via-[#4169E120] to-[#0F121C]",
        borderColor: "border-[#4169E1]",
        radialGradient:
          "bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_50%,rgba(65,105,225,0.15)_100%)]",
        primaryColor: "#4169E1",
        primaryBg:
          "lg:bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_50%,rgba(65,105,225,0.15)_100%)]",
      };
    case ItemRarity.COMMON:
      return {
        typeColor:
          "bg-gradient-to-r text-transparent bg-clip-text from-[#808080] via-[#A9A9A9] to-[#C0C0C0]",
        glowColors: ["#80808000", "#808080", "#696969", "#80808000"],
        gradient:
          "bg-gradient-to-tr from-[#80808070] via-[#80808010] to-[#0F121C]",
        borderColor: "border-[#808080]",
        radialGradient:
          "bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_75%,rgba(128,128,128,0.1)_100%)]",
        primaryColor: "#808080",
        primaryBg:
          "lg:bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_75%,rgba(128,128,128,0.1)_100%)]",
      };
    default:
      return {
        typeColor:
          "bg-gradient-to-r text-transparent bg-clip-text from-[#BFBFBF] via-[#A9A9A9] to-[#8F8F8F]",
        glowColors: ["#0F121C00", "#A9A9A9", "#0F121C00"],
        gradient:
          "bg-gradient-to-tr from-[#A9A9A9]/15 via-[#A9A9A9]/5 to-[#A9A9A9]/0",
        borderColor: "border-[#A9A9A9]",
        radialGradient:
          "bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_50%,rgba(169,169,169,0.15)_100%)]",
        primaryColor: "#A9A9A9",
        primaryBg:
          "bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_50%,rgba(169,169,169,0.15)_100%)]",
      };
  }
};
