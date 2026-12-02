/* AzVault service worker — offline app shell.
 * Only same-origin app assets and web fonts are cached. The vault file
 * (.vault) and any secret never pass through here.
 *
 * Notes on correctness:
 * - We intentionally do NOT call skipWaiting()/clients.claim(). Yanking control
 *   toward a freshly installed worker can abort in-flight module/chunk fetches
 *   and surface as "Failed to fetch dynamically imported module". Updates are
 *   picked up on the next natural navigation instead.
 * - The fetch handler must always resolve to a real Response (never undefined),
 *   otherwise `event.respondWith` fails the whole request.
 */
const CACHE = "azvault-shell-v4";
const APP_SHELL = [
  "/",
  "/vault",
  "/manifest.webmanifest",
  "/favicon.ico",
  "/icons/azvault-logo.svg",
  "/icons/azvault-maskable.svg",
  "/icons/favicon-32.png",
];
const BUILD_ASSETS = [];
const FONT_HOSTS = new Set(["fonts.googleapis.com", "fonts.gstatic.com"]);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([...APP_SHELL, ...BUILD_ASSETS]))
      .catch(() => undefined),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)),
        ),
      ),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const cacheable =
    url.origin === self.location.origin || FONT_HOSTS.has(url.hostname);
  if (!cacheable) return;

  // Navigation requests: network-first, fall back to the cached shell offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
          return response;
        })
        .catch(async () => {
          return (
            (await caches.match(request, { ignoreSearch: true })) ||
            (await caches.match("/vault")) ||
            (await caches.match("/")) ||
            (await caches.match("/index.html")) ||
            Response.error()
          );
        }),
    );
    return;
  }

  // Other assets: stale-while-revalidate. Always resolve to a Response.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        // Refresh the cache in the background without blocking the page.
        fetch(request)
          .then((response) => {
            if (response && (response.ok || response.type === "opaque")) {
              const copy = response.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
            }
          })
          .catch(() => undefined);
        return cached;
      }

      return fetch(request)
        .then((response) => {
          if (response && (response.ok || response.type === "opaque")) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(() => Response.error());
    }),
  );
});