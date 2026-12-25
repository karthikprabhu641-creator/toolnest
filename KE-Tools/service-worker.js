/* ============================================
   KE Tools — service-worker.js
   Caches the core app shell (HTML/CSS/JS) so the
   UI loads offline. Tool libraries loaded from CDNs
   (PDF.js, pdf-lib, pdfmake, Tesseract, QR/Barcode) still require
   an internet connection the first time they load.
   ============================================ */
const CACHE_NAME = "ke-tools-v89";
const UPDATE_PROMPT_CACHE_VERSION = 59;
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./tools/module-manifest.json",
  "./css/main.css",
  "./css/auth.css",
  "./css/dashboard.css",
  "./css/components.css",
  "./css/tools.css",
  "./css/responsive.css",
  "./css/glass.css",
  "./css/papermorphism.css",
  "./css/mobile-promo.css",
  "./js/utils.js",
  "./js/icons.js",
  "./js/storage.js",
  "./js/reminders.js",
  "./js/theme.js",
  "./js/favorites.js",
  "./js/recent.js",
  "./js/search.js",
  "./js/mobile-promo.js",
  "./js/router.js",
  "./js/app.js",
  "./tools/audio/audio.js",
  "./tools/video/video.js",
  "./tools/student/sgpa.js",
  "./tools/student/cgpa.js",
  "./tools/student/attendance.js",
  "./tools/student/percentage.js",
  "./tools/student/marks.js",
  "./tools/student/target-sgpa.js",
  "./tools/student/attendance-planner.js",
  "./tools/student/resume-builder.js",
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
  "./tools/pdf/suite.js",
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
  "./tools/games/chess-engine.js",
  "./tools/games/chess.js",
  "./tools/games/chess.css",
  "./tools/games/more-games.js",
  "./tools/extra-tools.js",
  "./tools/phase1-tools.js",
  "./tools/phase2-tools.js",
  "./tools/phase3-tools.js",
  "./tools/phase4-tools.js",
  "./assets/toolnest-logo-192.png",
  "./assets/toolnest-logo-512.png",
  "./assets/toolnest-logo.png",
  "./assets/toolnest-inside-logo.png",
  "./assets/fonts/outfit-latin.woff2",
  "./assets/fonts/outfit-latin-ext.woff2",
  "./assets/fonts/sora-latin.woff2",
  "./assets/fonts/sora-latin-ext.woff2",
  "./assets/textures/paper-white.webp",
  "./assets/textures/paper-cream.webp",
  "./assets/textures/paper-aged.webp",
  "./assets/textures/paper-orange.webp"
];

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }

  if (payload.kind === "daily") {
    const dailyDate = typeof payload.dailyDate === "string" ? payload.dailyDate : "";
    event.waitUntil((async () => {
      if (!dailyDate) return;
      const dedupeUrl = new URL(`./daily-reminder-${encodeURIComponent(dailyDate)}.sent`, self.registration.scope).href;
      const cache = await caches.open("ke-tools-daily-dedupe-v1");
      if (await cache.match(dedupeUrl)) return;
      await cache.put(dedupeUrl, new Response("sent"));
      await self.registration.showNotification("Good morning from ToolNest", {
        body: "Your 180+ everyday tools, calculators, PDF utilities & games are ready whenever you need them.",
        icon: "./assets/toolnest-logo-192.png",
        badge: "./assets/toolnest-logo-192.png",
        tag: `toolnest-daily-${dailyDate}`,
        renotify: true,
        data: { route: "dashboard" },
      });
    })());
    return;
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
  const allowedRoutes = new Set(["quick-notes", "checklist", "study-planner", "about", "dashboard"]);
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

self.addEventListener("periodicsync", (event) => {
  // Daily 8 AM delivery is server-scheduled and does not use arbitrary periodic sync.
  event.waitUntil(Promise.resolve());
});

async function notifyUpdateAvailableOnce(cacheNames) {
  try {
    if (!self.registration || typeof self.registration.showNotification !== "function") return;
    if (typeof Notification !== "undefined" && Notification.permission !== "granted") return;
    const isUpdate = cacheNames.some(name => {
      const match = /^ke-tools-v(\d+)$/.exec(name);
      return match && name !== CACHE_NAME && Number(match[1]) >= UPDATE_PROMPT_CACHE_VERSION;
    });
    if (!isUpdate) return;
    const cache = await caches.open("ke-tools-update-notify-v1");
    const dedupeReq = `./update-notified-${encodeURIComponent(CACHE_NAME)}.sent`;
    if (await cache.match(dedupeReq)) return;
    await cache.put(dedupeReq, new Response("sent"));
    await self.registration.showNotification("ToolNest update available", {
      body: "A new version of ToolNest is ready. Tap to open App updates and reload.",
      icon: "./assets/toolnest-logo-192.png",
      badge: "./assets/toolnest-logo-192.png",
      tag: `toolnest-update-${CACHE_NAME}`,
      renotify: false,
      data: { route: "about" },
    });
  } catch {
    // Ignore when notification permission is not granted or unsupported.
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_NAME).then((cache) =>
        cache.addAll(CORE_ASSETS.map(asset => new Request(asset, { cache:"reload" })))
      ).catch(() => {}),
      caches.keys().then(names => {
        // Older clients cannot display the opt-in update prompt.
        const hasLegacyCache = names.some(name => {
          const match = /^ke-tools-v(\d+)$/.exec(name);
          return match && Number(match[1]) < UPDATE_PROMPT_CACHE_VERSION;
        });
        return Promise.all([
          hasLegacyCache ? self.skipWaiting() : Promise.resolve(),
          notifyUpdateAvailableOnce(names),
        ]);
      }),
    ])
  );
});

self.addEventListener("message", (event) => {
  if(event.data && event.data.type === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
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
  // Only handle same-origin GET requests; let CDN and video/range requests pass through normally.
  if(event.request.method !== "GET" || url.origin !== self.location.origin) return;
  if(event.request.headers.has("range") || url.pathname.endsWith(".mp4")) return;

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
