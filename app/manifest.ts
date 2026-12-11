import type { MetadataRoute } from "next";

/** Lets visitors install NUA-ARTE on their home screen (see /install). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "NUA-ARTE",
    short_name: "NUA-ARTE",
    description: "Contemporary African art, curated with intent.",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
