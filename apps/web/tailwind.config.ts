import { nextui } from '@nextui-org/react';
import type { Config } from 'tailwindcss';
import defaultTheme from 'tailwindcss/defaultTheme';

export default {
    content: [
        './src/**/*.{js,jsx,ts,tsx}',
        "../../node_modules/@nextui-org/theme/dist/**/*.{js,ts,jsx,tsx}",
    ],
    darkMode: "class",
    theme: {
        extend: {
            fontFamily: {
                primary: ['Inter', ...defaultTheme.fontFamily.sans],
                rubik: ['var(--font-rubik)', 'sans-serif'], // Add your font variable here
            },
            colors: {
                primary: {
                    // Customize it on globals.css :root
                    50: 'rgb(var(--tw-color-primary-50) / <alpha-value>)',
                    100: 'rgb(var(--tw-color-primary-100) / <alpha-value>)',
                    200: 'rgb(var(--tw-color-primary-200) / <alpha-value>)',
                    300: 'rgb(var(--tw-color-primary-300) / <alpha-value>)',
                    400: 'rgb(var(--tw-color-primary-400) / <alpha-value>)',
                    500: 'rgb(var(--tw-color-primary-500) / <alpha-value>)',
                    600: 'rgb(var(--tw-color-primary-600) / <alpha-value>)',
                    700: 'rgb(var(--tw-color-primary-700) / <alpha-value>)',
                    800: 'rgb(var(--tw-color-primary-800) / <alpha-value>)',
                    900: 'rgb(var(--tw-color-primary-900) / <alpha-value>)',
                    950: 'rgb(var(--tw-color-primary-950) / <alpha-value>)',
                    DEFAULT: 'rgb(6, 8, 13)'
                },
                black: '#06080D',
                dark: '#0F121C',
                accent: "#ea384d",
                darkBlue: "#0e111b",
                'dark-blue-two': '#11141E',
                blue: "#23283a",
                inputColor: "#151824",
                blueGrey: "#23283a",
                lightBlueGrey: '#626f9b',
                'custom-gray': 'rgba(25, 29, 41, 0.45)',
                'input-shadow': 'rgba(17, 22, 34, 0.80)',
                'bs-yellow': '#E5C800',
                'bs-red': '#D70308',
                'bs-purple': '#7F41EB',
                'bs-pink': '#FE02D3',
                'bs-green': '#00CB00',
                'bs-aqua': '#75FBFC',
                'bs-gray': '#878787',
                'bs-orange': '#F09535',
                'grey': '#323A51'

            },
            keyframes: {
                flicker: {
                    '0%, 19.999%, 22%, 62.999%, 64%, 64.999%, 70%, 100%': {
                        opacity: '0.99',
                        filter: 'drop-shadow(0 0 1px rgba(252, 211, 77)) drop-shadow(0 0 15px rgba(245, 158, 11)) drop-shadow(0 0 1px rgba(252, 211, 77))',
                    },
                    '20%, 21.999%, 63%, 63.999%, 65%, 69.999%': {
                        opacity: '0.4',
                        filter: 'none',
                    },
                },
                shimmer: {
                    '0%': {
                        backgroundPosition: '-700px 0',
                    },
                    '100%': {
                        backgroundPosition: '700px 0',
                    },
                },
            },
            animation: {
                flicker: 'flicker 3s linear infinite',
                shimmer: 'shimmer 1.3s linear infinite',
            },
            backgroundImage: {
                'custom-radial': 'radial-gradient(47.97% 135.63% at 82.56% 100%, rgba(234, 56, 77, 0.15) 0%, rgba(10, 11, 18, 0.00) 100%)',
                'yellow-grad': 'linear-gradient(-60deg, #0F121C00 0%, #E5C8001A 50%, #0F121C00 100%)',
                // Gradient 1
                'purple-grad': 'linear-gradient(-60deg, #0F121C00 0%, #7F41EB1A 100%, #0F121C00 0%)',

                // Gradient 2
                'orange-grad': 'linear-gradient(-60deg, #0F121C00 0%, #F095351A 100%, #0F121C00 0%)',

                // Gradient 3
                'multi-color-grad': 'linear-gradient(-60deg, #0F121C00 0%, #D900001A 100%, #E0DA321A 100%, #01D8031A 100%, #00D0DA1A 100%, #3E0FD61A 100%, #DC06E01A 100%, #0F121C001A 100%, #0F121C00 0%)',

                // Gradient 4
                'pink-grad': 'linear-gradient(-60deg, #0F121C00 0%, #FE02D31A 100%, #0F121C00 0%)',

                // Gradient 5
                'red-grad': 'linear-gradient(-60deg, #0F121C00 0%, #D703081A 100%, #0F121C00 0%)',

                // Gradient 6
                'green-grad': 'linear-gradient(-60deg, #00CB00421A 26%, #0F121C00 0%)',

                // Gradient 7
                'aqua-grad': 'linear-gradient(-60deg, #0F121C00 0%, #75FBFC1A 100%, #0F121C00 0%)',

                // Gradient 8
                'gray-grad': 'linear-gradient(-60deg, #0F121C00 0%, #8787871A 100%, #0F121C00 0%)',
                'solid-grad': 'linear-gradient(to left, transparent, #323951 100%)',
                'trade': 'url("/images/shadowed-bg.png")',
                'grad-1': 'linear-gradient(101deg, #161720 0.08%, rgba(22, 23, 32, 0.55) 50%, #161720 99.92%)',
                'dark-red': 'linear-gradient(95deg, rgba(234, 56, 77, 0.15) 0.03%, rgba(211, 16, 39, 0.15) 99.97%)',
                'bright-red': 'linear-gradient(270deg, #EA384D 0%, rgba(9, 11, 18, 0.00) 67%)',
                'btn-grad': 'linear-gradient(95deg, #EA384D 0.03%, #D31027 99.97%)',
                'bs-multi-color': 'linear-gradient(-60deg, #0F121C00 0%, #D900001A 100%, #E0DA321A 100%, #01D8031A 100%, #00D0DA1A 100%, #3E0FD61A 100%, #DC06E01A 100%, #0F121C001A 100%, #0F121C00 0%)',
                'login': 'url("/images/trade-login-bg.png")',
                'inventory': 'url("/images/import-inventory.png")',
                'yellow-shine': 'radial-gradient(90.45% 100.94% at -0.4% 28.75%, rgba(249, 198, 56, 0.10) 0%, rgba(249, 198, 56, 0.00) 100%), linear-gradient(101deg, #161720 0.08%, rgba(22, 23, 32, 0.55) 50%, #161720 99.92%)',
            },
            boxShadow: {
                'custom': '0px 7px 18.1px 0px rgba(0, 0, 0, 0.15)',
                'custom-light': '0px 8px 13.1px 0px rgba(0, 0, 0, 0.10)',
                'input': '0px 8px 25px -5px rgba(0, 0, 0, 0.10), 0px 10px 10px -5px rgba(0, 0, 0, 0.04), 0px 2px 0px 0px #323A51 inset',
            },

        },
    },
    plugins: [
        require('@tailwindcss/forms'),
        nextui({
            prefix: 'nextui', // prefix for themes variables
            addCommonColors: false, // override common colors (e.g. "blue", "green", "pink").

            layout: {}, // common layout tokens (applied to all themes)
            themes: {
                dark: {
                    layout: {},
                    colors: {
                        background: '#202020',
                        divider: '#303030',
                        primary: '#20CE70',
                        // default: '#303030',
                        default: 'transparent'
                    },
                },
                light: {
                    layout: {},
                    colors: {
                        background: '#fefefe',
                        divider: '#dedede',
                        primary: '#20CE70',
                        default: 'transparent'
                    }
                }

            }
        }),
    ],
    future: {
        hoverOnlyWhenSupported: true
    }
} satisfies Config;
