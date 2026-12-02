import { defineConfig, type Plugin } from "vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const clientDir = fileURLToPath(new URL("./src/client", import.meta.url));
const distClientDir = fileURLToPath(new URL("./dist/client", import.meta.url));

/** Injects built Vite chunk/asset URLs into dist/client/sw.js for first-visit offline reload. */
function precacheSwPlugin(): Plugin {
  return {
    name: "azvault-precache-sw",
    writeBundle() {
      const swPath = join(distClientDir, "sw.js");
      const assetsDir = join(distClientDir, "assets");
      if (!existsSync(swPath) || !existsSync(assetsDir)) return;

      const assetPaths = readdirSync(assetsDir)
        .filter((name) => !name.endsWith(".map"))
        .sort()
        .map((name) => `/assets/${name}`);
      const hash = createHash("sha256")
        .update(assetPaths.join("\n"))
        .digest("hex")
        .slice(0, 8);

      const original = readFileSync(swPath, "utf8");
      const updated = original
        .replace(`"azvault-shell-v4"`, `"azvault-shell-${hash}"`)
        .replace(
          "const BUILD_ASSETS = [];",
          `const BUILD_ASSETS = ${JSON.stringify(assetPaths)};`,
        );
      writeFileSync(swPath, updated, "utf8");
    },
  };
}

export default defineConfig({
  plugins: [
    // File-based routing: generates src/client/routeTree.gen.ts
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
      routesDirectory: "src/client/routes",
      generatedRouteTree: "src/client/routeTree.gen.ts",
    }),
    react(),
    tailwindcss(),
    precacheSwPlugin(),
  ],
  resolve: {
    alias: {
      "@": clientDir,
    },
  },
  build: {
    outDir: "dist/client",
    emptyOutDir: true,
    sourcemap: false,
  },
});
