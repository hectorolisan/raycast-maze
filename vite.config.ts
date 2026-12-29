import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

// GitHub Pages cannot send headers, so the policy travels in the page
const CSP = "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'";

export default defineConfig({
  // GitHub Pages serves from /<repo>/
  base: `${process.env.PAGES_BASE_PATH ?? ""}/`,
  plugins: [
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Raycast Maze",
        short_name: "Raycast Maze",
        description: "Laberinto de setos en primera persona, distinto en cada partida",
        lang: "es",
        display: "fullscreen",
        theme_color: "#0a0a0a",
        background_color: "#0a0a0a",
        icons: [{ src: "favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
      },
      workbox: { globPatterns: ["**/*.{js,css,html,svg,woff2}"] },
    }),
    {
      name: "csp",
      // the dev server needs inline styles for hot reload
      apply: "build",
      transformIndexHtml: () => [
        { tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: CSP }, injectTo: "head-prepend" },
      ],
    },
  ],
});
