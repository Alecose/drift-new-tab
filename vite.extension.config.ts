// Static, fully self-contained build of the dashboard for the Chrome MV3 extension.
// Everything (React, app code, CSS, images) is bundled into dist/; no remote scripts.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: r("./extension"),
  base: "./",
  publicDir: r("./public"),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      // No server in an extension: call the APIs directly from the page.
      { find: /^@\/lib\/market\.functions$/, replacement: r("./src/lib/market.extension.ts") },
      { find: /^@tanstack\/react-start$/, replacement: r("./src/lib/react-start-shim.ts") },
      { find: /^@\//, replacement: `${r("./src")}/` },
    ],
  },
  build: {
    outDir: r("./dist/extension"),
    emptyOutDir: true,
    target: "chrome110",
    assetsInlineLimit: 0,
  },
});
