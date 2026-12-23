/* ============================================
   KE Tools — service-worker.js
   Caches the core app shell (HTML/CSS/JS) so the
   UI loads offline. Tool libraries loaded from CDNs
   (PDF.js, pdf-lib, pdfmake, Tesseract, QR/Barcode) still require
   an internet connection the first time they load.
   ============================================ */
const CACHE_NAME = "ke-tools-v47";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/main.css",
  "./css/auth.css",
  "./css/dashboard.css",
  "./css/components.css",
  "./css/tools.css",
  "./css/responsive.css",
  "./css/papermorphism.css",
  "./js/utils.js",
  "./js/icons.js",
  "./js/storage.js",
  "./js/reminders.js",
  "./js/theme.js",
  "./js/favorites.js",
  "./js/recent.js",
  "./js/search.js",
  "./js/router.js",
  "./tools/utilities/extended.js",
  "./tools/student/resume-builder.js",
  "./tools/utilities/dice.js",
  "./tools/utilities/dice.css",
  "./tools/games/chess-engine.js",
  "./tools/games/chess.js",
  "./tools/games/chess.css",
  "./tools/extra-tools.js",
  "./js/app.js",
  "./tools/audio/audio.js",
  "./tools/video/video.js",
  "./tools/pdf/suite.js",
  "./assets/toolnest-logo-192.png",
  "./assets/toolnest-logo-512.png",
  "./assets/toolnest-logo.png",
  "./assets/toolnest-inside-logo.png",
  "./assets/fonts/outfit-latin.woff2",
  "./assets/fonts/outfit-latin-ext.woff2",
  "./assets/fonts/sora-latin.woff2",
  "./assets/fonts/sora-latin-ext.woff2"
];

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }

  const messages = {
    "quick-notes": { body: "You have notes to revisit.", route: "quick-notes" },
    checklist: { body: "You have checklist items to review.", route: "checklist" },
    "study-planner": { body: "Your study plan is ready to revisit.", route: "study-planner" },
  };
  const reminder = messages[payload.toolId];
  if (!reminder) return;

  event.waitUntil(self.registration.showNotification("ToolNest reminder", {
    body: reminder.body,
    icon: "./assets/toolnest-logo-192.png",
    badge: "./assets/toolnest-logo-192.png",
    tag: `toolnest-reminder-${payload.toolId}`,
    renotify: true,
    data: { route: reminder.route },
  }));
});

self.addEventListener("notificationclick", (event) => {
  const route = event.notification.data && event.notification.data.route;
  const allowedRoutes = new Set(["quick-notes", "checklist", "study-planner"]);
  event.notification.close();
  if (!allowedRoutes.has(route)) return;

  const target = new URL(self.registration.scope);
  target.hash = `/${route}`;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
    for (const client of clients) {
      if (new URL(client.url).origin === target.origin) {
        await client.navigate(target.href);
        return client.focus();
      }
    }
    return self.clients.openWindow(target.href);
  }));
});

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(CORE_ASSETS.map(asset => new Request(asset, { cache:"reload" })))
    ).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  // Only handle same-origin GET requests; let CDN library requests pass through normally.
  if(event.request.method !== "GET" || url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if(cached) return cached;
      return fetch(event.request).then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        return response;
      }).catch(() => cached);
    })
  );
});
