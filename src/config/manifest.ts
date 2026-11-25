import type { ManifestOptions } from "vite-plugin-pwa";

export const SHARE_TARGET_PATH = "/share";

// The share_target block is what puts LinkVault in Android's Share menu once the PWA is installed.
export const manifest: Partial<ManifestOptions> = {
  name: "LinkVault",
  short_name: "LinkVault",
  description: "Save links from Instagram, LinkedIn, YouTube and anywhere else, then find them again.",
  start_url: "/",
  scope: "/",
  display: "standalone",
  orientation: "portrait",
  theme_color: "#4f46e5",
  background_color: "#f8fafc",
  icons: [
    { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
  share_target: {
    action: SHARE_TARGET_PATH,
    method: "GET",
    params: { title: "title", text: "text", url: "url" },
  },
};
