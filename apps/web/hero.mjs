// hero.ts
import { heroui } from '@heroui/react';

export const heroUiPlugin = heroui({
  addCommonColors: false,
  defaultTheme: 'dark',
  layout: {},
  themes: {
    dark: {
      layout: {},
      colors: {
        background: '#202020',
        divider: '#303030',
        primary: '#20CE70',
        focus: '#EA384D',
        default: 'transparent',
      },
    },
  },
});

export default heroUiPlugin;
