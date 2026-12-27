import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  worker: { format: "es" },
  // the same headers as vercel.json: they let the tashkil model use several processor cores
  preview: { headers: { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" } },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg", "icon-192.png"],
      // The PDF reader is stored with the app. The dictionary, the tashkil model and its engine are fetched when first needed.
      workbox: { globPatterns: ["**/*.{js,mjs,css,html,svg,png,woff2}", "samples/*.json"], maximumFileSizeToCacheInBytes: 3_000_000 },
      manifest: {
        name: "MSA Muscle",
        short_name: "MSA Muscle",
        description: "Read Arabic books with every word explained",
        display: "standalone",
        start_url: "/",
        background_color: "#eef1ec",
        theme_color: "#eef1ec",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
        ],
      },
    }),
  ],
});
