import fs from "node:fs";
import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Pages read data files that scripts/prerender.mjs writes, so the dev server takes them from the last build.
const builtData = {
  name: "built-data",
  configureServer(server) {
    server.middlewares.use("/mining/data", (request, response, next) => {
      const file = path.join(import.meta.dirname, "dist/mining/data", decodeURIComponent(new URL(request.url, "http://localhost").pathname));
      if (!file.endsWith(".json") || !fs.existsSync(file)) return next();
      response.setHeader("Content-Type", "application/json");
      response.end(fs.readFileSync(file));
    });
  },
};

// Served at www.kadoa.com/mining via the kadoa dashboard's reverse proxy (see kadoa-backend
// apps/dashboard/next.config.mjs). The site lives natively under /mining/: `base` prefixes all asset URLs and the build
// output sits in dist/mining/ so the proxy needs no path rewriting.
export default defineConfig({
  base: "/mining/",
  plugins: [react(), builtData],
  server: { port: 5180 },
  build: { outDir: "dist/mining" },
});
