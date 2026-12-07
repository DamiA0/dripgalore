// DripGalore service worker: makes the shop installable and lets it open offline.
// IMPORTANT: if you change this file, bump VERSION (v1 -> v2) so phones pick up the change.
const VERSION = "v1";
const SHELL = `dg-shell-${VERSION}`;     // the app itself (page, JS, CSS)
const RUNTIME = `dg-runtime-${VERSION}`; // photos, icons and other files
const API = `dg-api-${VERSION}`;         // the product list from /api/products

const STATIC_FILES = [
  "/manifest.webmanifest",
  "/favicon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

// 1. Install: save the page plus the JS/CSS files it uses
//    (their file names change on every build, so we read them from the page)
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      const res = await fetch("/", { cache: "no-store" });
      const html = await res.clone().text();
      const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
      await cache.put("/", res);
      await cache.addAll([...new Set([...STATIC_FILES, ...assets])]);
      await self.skipWaiting();
    })()
  );
});

// 2. Activate: delete caches from older versions
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = [SHELL, RUNTIME, API];
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => !keep.includes(k)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

// 3. Fetch: decide where each request is answered from
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // Product list: show the saved copy instantly, refresh it in the background
  if (url.pathname === "/api/products") {
    event.respondWith(staleWhileRevalidate(request, API));
    return;
  }

  // Everything else under /api/ (checkout, AI help, orders) always needs the internet
  if (url.pathname.startsWith("/api/")) return;

  // Pages: try the internet first (so updates show), fall back to the saved app
  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
    return;
  }

  // Built JS/CSS/photos never change once built (new builds get new names): cache first
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(cacheFirst(request, RUNTIME));
    return;
  }

  // Icons and anything else
  event.respondWith(staleWhileRevalidate(request, RUNTIME));
});

async function networkFirstPage(request) {
  try {
    const res = await fetch(request);
    if (res.ok) {
      const cache = await caches.open(SHELL);
      cache.put("/", res.clone()); // every page is the same React app
    }
    return res;
  } catch {
    const cached = await caches.match("/");
    return cached || new Response("You're offline.", { status: 503, headers: { "Content-Type": "text/plain" } });
  }
}

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (res.ok) (await caches.open(cacheName)).put(request, res.clone());
  return res;
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((res) => {
      if (res.ok) cache.put(request, res.clone());
      return res;
    })
    .catch(() => undefined);
  return cached || (await network) || new Response("", { status: 504 });
}