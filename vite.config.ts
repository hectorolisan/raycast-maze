import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // GitHub Pages serves from /<repo>/
  base: `${process.env.PAGES_BASE_PATH ?? ""}/`,
  plugins: [tailwindcss()],
});
