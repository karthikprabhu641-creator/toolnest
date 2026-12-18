/* ============================================
   ToolNest — Mobile-Only Intro Video Controller
   Plays first on mobile (<= 640px) with voice & sound,
   Skip button after 5s, then opens the normal app.
   Never loads or plays on desktop/tablet (> 640px).
   ============================================ */
(function () {
  const MOBILE_QUERY = "(max-width: 640px)";
  const VIDEO_SRC = "assets/toolnest-mobile-promo.mp4";
  const SEEN_KEY = "toolnest-mobile-intro-seen";
  const SKIP_DELAY_SEC = 5;

  function isMobileViewport() {
    return window.matchMedia && window.matchMedia(MOBILE_QUERY).matches;
  }

  function initMobileIntro() {
    if (!isMobileViewport()) return;

    try {
      if (sessionStorage.getItem(SEEN_KEY) === "1") return;
    } catch (_) {}

    const overlay = document.createElement("div");
    overlay.className = "mobile-promo-intro";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "ToolNest Intro Video");

    const stage = document.createElement("div");
    stage.className = "mobile-promo-stage";

    const video = document.createElement("video");
    video.className = "mobile-promo-video";
    video.src = VIDEO_SRC;
    video.muted = false;
    video.defaultMuted = false;
    video.volume = 1;
    video.autoplay = true;
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    video.preload = "auto";
    video.poster = "assets/toolnest-logo.png";

    const topBar = document.createElement("div");
    topBar.className = "mobile-promo-top-bar";
    topBar.style.justifyContent = "flex-end";

    const countdownEl = document.createElement("span");
    countdownEl.className = "mobile-promo-countdown";
    countdownEl.textContent = `Skip in ${SKIP_DELAY_SEC}s`;

    const skipBtn = document.createElement("button");
    skipBtn.type = "button";
    skipBtn.className = "mobile-promo-btn mobile-promo-skip is-hidden";
    skipBtn.textContent = "Skip ›";

    topBar.appendChild(countdownEl);
    topBar.appendChild(skipBtn);

    const playTapOverlay = document.createElement("button");
    playTapOverlay.type = "button";
    playTapOverlay.className = "mobile-promo-tap-play is-hidden";
    playTapOverlay.textContent = "▶ Tap to Play";

    stage.appendChild(video);
    stage.appendChild(topBar);
    stage.appendChild(playTapOverlay);
    overlay.appendChild(stage);
    document.body.appendChild(overlay);

    let closed = false;
    let skipUnlocked = false;
    let elapsed = 0;

    function closeIntro() {
      if (closed) return;
      closed = true;
      clearInterval(timer);
      try {
        sessionStorage.setItem(SEEN_KEY, "1");
      } catch (_) {}
      video.pause();
      overlay.classList.add("is-closing");
      setTimeout(() => {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }, 360);
    }

    function unlockSkip() {
      if (skipUnlocked) return;
      skipUnlocked = true;
      countdownEl.style.display = "none";
      skipBtn.classList.remove("is-hidden");
    }

    const timer = setInterval(() => {
      if (!isMobileViewport()) {
        closeIntro();
        return;
      }
      elapsed += 1;
      const remaining = Math.max(0, SKIP_DELAY_SEC - elapsed);
      if (remaining > 0) {
        countdownEl.textContent = `Skip in ${remaining}s`;
      } else {
        unlockSkip();
      }
    }, 1000);

    video.addEventListener("timeupdate", () => {
      if (video.currentTime >= SKIP_DELAY_SEC) {
        unlockSkip();
      }
    });

    video.addEventListener("ended", closeIntro);
    video.addEventListener("error", closeIntro);
    skipBtn.addEventListener("click", closeIntro);

    playTapOverlay.addEventListener("click", () => {
      video.muted = false;
      video.play().then(() => {
        playTapOverlay.classList.add("is-hidden");
      }).catch(() => {});
    });

    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        // Mobile browser blocked unmuted autoplay before gesture: show clean tap-to-play button
        playTapOverlay.classList.remove("is-hidden");
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initMobileIntro);
  } else {
    initMobileIntro();
  }
})();
