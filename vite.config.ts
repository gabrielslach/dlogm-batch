import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import basicSsl from "@vitejs/plugin-basic-ssl";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    basicSsl(),
    VitePWA({
      registerType: "autoUpdate",
      workbox: { globPatterns: ["**/*.{js,css,html,svg}"] },
      manifest: {
        name: "D-Log M Batch",
        short_name: "DLogM",
        description:
          "Batch-apply a LUT to DJI Osmo Pocket 3 D-Log M clips, on-device.",
        display: "standalone",
        orientation: "portrait",
        background_color: "#dde1e3",
        theme_color: "#1b2428",
        icons: [
          {
            src: "icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any maskable",
          },
        ],
      },
    }),
  ],
  worker: { format: "es" },
  base: process.env.BASE_PATH ?? "/",
});
