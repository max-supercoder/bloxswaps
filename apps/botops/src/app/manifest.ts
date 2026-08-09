import type { MetadataRoute } from "next";

/**
 * Makes the console installable. That is not cosmetic: Safari and iOS refuse web push entirely until
 * a site has been added to the dock or home screen, and they only offer that for a site with a
 * manifest. On desktop Chrome it is optional, so this exists for the phone.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bloxswaps Bot Ops",
    short_name: "Bot Ops",
    description: "Bloxswaps bot fleet operations console",
    start_url: "/",
    display: "standalone",
    background_color: "#06080D",
    theme_color: "#06080D",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
