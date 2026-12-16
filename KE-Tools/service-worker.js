/* ============================================
   KE Tools — service-worker.js
   Caches the core app shell (HTML/CSS/JS) so the
   UI loads offline. Tool libraries loaded from a
   CDN (pdf-lib, PDF.js, QR/Barcode) still require
   an internet connection the first time they load.
   ============================================ */
const CACHE_NAME = "ke-tools-v27";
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
  "./css/glass.css",
  "./css/papermorphism.css",
  "./js/utils.js",
  "./js/icons.js",
  "./js/storage.js",
  "./js/theme.js",
  "./js/favorites.js",
  "./js/recent.js",
  "./js/search.js",
  "./js/router.js",
  "./js/app.js",
  "./tools/student/sgpa.js",
  "./tools/student/cgpa.js",
  "./tools/student/attendance.js",
  "./tools/student/percentage.js",
  "./tools/student/marks.js",
  "./tools/student/target-sgpa.js",
  "./tools/student/attendance-planner.js",
  "./tools/developer/json.js",
  "./tools/developer/base64.js",
  "./tools/developer/jwt.js",
  "./tools/developer/regex.js",
  "./tools/developer/uuid.js",
  "./tools/developer/hash.js",
  "./tools/developer/url.js",
  "./tools/developer/timestamp.js",
  "./tools/developer/html-entities.js",
  "./tools/developer/color.js",
  "./tools/developer/json-csv.js",
  "./tools/image/compressor.js",
  "./tools/image/converter.js",
  "./tools/image/resizer.js",
  "./tools/image/cropper.js",
  "./tools/image/rotate.js",
  "./tools/image/base64-image.js",
  "./tools/pdf/merge.js",
  "./tools/pdf/split.js",
  "./tools/pdf/extract.js",
  "./tools/pdf/delete-pages.js",
  "./tools/pdf/reorder.js",
  "./tools/pdf/rotate.js",
  "./tools/pdf/images-to-pdf.js",
  "./tools/pdf/pdf-to-images.js",
  "./tools/utilities/qr.js",
  "./tools/utilities/barcode.js",
  "./tools/utilities/password.js",
  "./tools/utilities/stopwatch.js",
  "./tools/utilities/timer.js",
  "./tools/utilities/pomodoro.js",
  "./tools/utilities/units.js",
  "./tools/utilities/age.js",
  "./tools/utilities/date.js",
  "./tools/utilities/time-difference.js",
  "./tools/utilities/extended.js",
  "./tools/utilities/dice.js",
  "./tools/utilities/dice.css",
  "./tools/extra-tools.js",
  "./assets/toolnest-logo-192.png",
  "./assets/toolnest-logo-512.png",
  "./assets/toolnest-logo.png"
];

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
