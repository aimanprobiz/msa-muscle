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
      includeAssets: ["app-icon.svg", "app-icon-192.png"],
      // The PDF reader is stored with the app. The dictionary, the tashkil model and its engine are fetched when first needed.
      workbox: { globPatterns: ["**/*.{js,mjs,css,html,svg,png,woff2}"], maximumFileSizeToCacheInBytes: 3_000_000 },
      manifest: {
        name: "MSA Muscle",
        short_name: "MSA Muscle",
        description: "Read Arabic books with every word explained",
        display: "standalone",
        start_url: "/",
        background_color: "#0f1d18",
        theme_color: "#0f1d18",
        icons: [
          { src: "/app-icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
        ],
      },
    }),
  ],
});
