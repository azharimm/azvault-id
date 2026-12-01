import { Hono } from "hono";

/**
 * AzVault edge server (Cloudflare Workers).
 *
 * Guardrail: this Worker only serves the static PWA + landing page and applies
 * strict security headers. It never stores vault data — D1, R2, KV, Queue and
 * Email Routing are intentionally unused so the app stays zero-knowledge and
 * non-SaaS (see PRD "Explicit Non-Goals").
 */

type Bindings = {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
};

const app = new Hono<{ Bindings: Bindings }>();

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "img-src 'self' data:",
  "font-src 'self' https://fonts.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  // Argon2id runs in a Web Worker and instantiates a WebAssembly module
  // (hash-wasm). `'wasm-unsafe-eval'` permits exactly that and nothing else —
  // it does not allow arbitrary JS `eval`, unlike `'unsafe-eval'`.
  "script-src 'self' 'wasm-unsafe-eval'",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
].join("; ");

const SECURITY_HEADERS: ReadonlyArray<[string, string]> = [
  ["Content-Security-Policy", CONTENT_SECURITY_POLICY],
  ["X-Content-Type-Options", "nosniff"],
  ["X-Frame-Options", "DENY"],
  ["Referrer-Policy", "strict-origin-when-cross-origin"],
  [
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  ],
  ["Cross-Origin-Opener-Policy", "same-origin"],
  ["Cross-Origin-Resource-Policy", "same-origin"],
  ["Strict-Transport-Security", "max-age=31536000; includeSubDomains"],
];

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of SECURITY_HEADERS) headers.set(key, value);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

app.use("*", async (c, next) => {
  await next();
  c.res = withSecurityHeaders(c.res);
});

// Lightweight liveness probe (no data, no secrets).
app.get("/healthz", (c) => c.json({ status: "ok", service: "azvault-id" }));

// Static assets + SPA fallback for client-side routes (/, /vault, ...).
app.all("*", async (c) => {
  const url = new URL(c.req.url);
  const response = await c.env.ASSETS.fetch(c.req.raw);

  if (response.status !== 404) return response;

  // Only fall back to the SPA shell for navigation-style paths (no file
  // extension). Missing static files must keep returning 404.
  const lastSegment = url.pathname.split("/").pop() ?? "";
  if (lastSegment.includes(".")) return response;

  const indexRequest = new Request(new URL("/index.html", url.origin), {
    method: "GET",
    headers: { accept: "text/html" },
  });
  return c.env.ASSETS.fetch(indexRequest);
});

export default app;
