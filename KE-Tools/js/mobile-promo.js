/* ============================================
   ToolNest — Mobile-Only Intro Video Controller
   Plays first on mobile (<= 640px) with Skip after 5s,
   then opens the normal ToolNest application.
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
    // Never load or show on desktop or tablet
    if (!isMobileViewport()) return;

    // Already watched or skipped in this session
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
    video.muted = true;
    video.defaultMuted = true;
    video.autoplay = true;
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    video.preload = "auto";
    video.poster = "assets/toolnest-logo.png";

    const topBar = document.createElement("div");
    topBar.className = "mobile-promo-top-bar";

    const muteBtn = document.createElement("button");
    muteBtn.type = "button";
    muteBtn.className = "mobile-promo-btn";
    muteBtn.textContent = "Unmute";

    const rightWrap = document.createElement("div");
    rightWrap.style.display = "flex";
    rightWrap.style.alignItems = "center";

    const countdownEl = document.createElement("span");
    countdownEl.className = "mobile-promo-countdown";
    countdownEl.textContent = `Skip in ${SKIP_DELAY_SEC}s`;

    const skipBtn = document.createElement("button");
    skipBtn.type = "button";
    skipBtn.className = "mobile-promo-btn mobile-promo-skip is-hidden";
    skipBtn.textContent = "Skip ›";

    rightWrap.appendChild(countdownEl);
    rightWrap.appendChild(skipBtn);

    topBar.appendChild(muteBtn);
    topBar.appendChild(rightWrap);

    stage.appendChild(video);
    stage.appendChild(topBar);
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

    muteBtn.addEventListener("click", () => {
      video.muted = !video.muted;
      muteBtn.textContent = video.muted ? "Unmute" : "Mute";
      if (video.paused) {
        video.play().catch(() => {});
      }
    });

    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        // If browser blocks autoplay, let user tap to play or wait 5s to skip
        muteBtn.textContent = "Tap to Play";
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initMobileIntro);
  } else {
    initMobileIntro();
  }
})();
