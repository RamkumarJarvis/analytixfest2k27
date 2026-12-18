import tailwind from "@tailwindcss/vite";
import react from "@astrojs/react";
import { defineConfig } from "astro/config";
import node from "@astrojs/node";
// Vercel gets a static preview: no server, API route or database.
const preview = Boolean(process.env.VERCEL);
export default defineConfig({
  vite: { plugins: [tailwind()] },
  integrations: [react()],
  devToolbar: { enabled: false },
  output: preview ? "static" : "server",
  adapter: preview ? undefined : node({ mode: "standalone" }),
});
