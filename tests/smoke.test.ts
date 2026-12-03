import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

import { cn } from "../src/client/lib/utils";
import app from "../src/server/index";

describe("cn()", () => {
  test("joins class names", () => {
    expect(cn("inline-flex", "gap-2")).toBe("inline-flex gap-2");
  });

  test("lets later Tailwind utilities win", () => {
    expect(cn("p-2", "p-4")).toBe("p-4");
  });
});

describe("PWA shell assets", () => {
  test("manifest is valid and opens the vault", () => {
    const manifest = JSON.parse(
      readFileSync(new URL("../public/manifest.webmanifest", import.meta.url), "utf8"),
    ) as {
      name?: string;
      start_url?: string;
      icons?: unknown[];
      display?: string;
    };
    expect(manifest.name).toBeTruthy();
    expect(manifest.start_url).toBe("/vault");
    expect(manifest.display).toBe("standalone");
    expect(Array.isArray(manifest.icons)).toBe(true);
    expect(manifest.icons?.length ?? 0).toBeGreaterThan(0);
  });

  test("service worker registers install/activate/fetch handlers", () => {
    const sw = readFileSync(
      new URL("../public/sw.js", import.meta.url),
      "utf8",
    );
    expect(sw).toContain('addEventListener("install"');
    expect(sw).toContain('addEventListener("activate"');
    expect(sw).toContain('addEventListener("fetch"');
    expect(sw).toContain("BUILD_ASSETS");
    expect(sw).toContain("caches.match");
  });

  test("service worker only intercepts same-origin requests so strict connect-src 'self' holds", () => {
    const sw = readFileSync(
      new URL("../public/sw.js", import.meta.url),
      "utf8",
    );
    expect(sw).toContain("url.origin !== self.location.origin");
    expect(sw).not.toContain("fonts.googleapis.com");
    expect(sw).not.toContain("fonts.gstatic.com");
  });
});

describe("edge server", () => {
  test("health probe responds without touching storage", async () => {
    const res = await app.request("/healthz");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", service: "azvault-id" });
  });

  test("security headers are applied", async () => {
    const res = await app.request("/healthz");
    expect(res.headers.get("content-security-policy")).toContain(
      "default-src 'self'",
    );
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
  });

  test("CSP allows WebAssembly for Argon2id without allowing eval", async () => {
    const res = await app.request("/healthz");
    const csp = res.headers.get("content-security-policy") ?? "";
    // hash-wasm instantiates a WASM module for Argon2id.
    expect(csp).toContain("script-src 'self' 'wasm-unsafe-eval'");
    // Never widen to full eval.
    expect(csp).not.toContain("'unsafe-eval'");
  });

  test("SPA fallback serves the shell only for extensionless 404s", async () => {
    const env = {
      ASSETS: {
        fetch: async (request: Request): Promise<Response> => {
          const pathname = new URL(request.url).pathname;
          if (pathname === "/index.html") {
            return new Response("<html>shell</html>", {
              status: 200,
              headers: { "content-type": "text/html" },
            });
          }
          return new Response("nope", { status: 404 });
        },
      },
    };

    const appShell = await app.request("/vault", {}, env);
    expect(appShell.status).toBe(200);
    expect(await appShell.text()).toContain("shell");

    const missingAsset = await app.request("/missing-asset.js", {}, env);
    expect(missingAsset.status).toBe(404);
  });
});
