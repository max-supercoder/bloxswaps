// hero.ts
import { heroui } from "@heroui/react";

export const heroUiPlugin = heroui({
  addCommonColors: false,
  defaultTheme: "dark",
  layout: {},
  themes: {
    dark: {
      layout: {},
      colors: {
        background: "#06080D",
        divider: "#1a1f2e",
        primary: "#EA384D",
        focus: "#EA384D",
        default: "transparent",
        content1: "#0e111b",
        content2: "#151824",
        content3: "#1a1f2e",
        content4: "#23283a",
      },
    },
  },
});

export default heroUiPlugin;
