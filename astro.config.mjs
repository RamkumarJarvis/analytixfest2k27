import tailwind from "@tailwindcss/vite";
import react from "@astrojs/react";
import { defineConfig } from "astro/config";
import node from "@astrojs/node";
export default defineConfig({
  vite: { plugins: [tailwind()] },
  integrations: [react()],
  devToolbar: { enabled: false },
  output: "server",
  adapter: node({ mode: "standalone" }),
});
