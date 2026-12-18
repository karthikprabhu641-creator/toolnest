/* ============================================
   ToolNest — Mobile-Only About Promo Video
   Shown only in About section on mobile (<= 640px).
   Plays with voice & sound when "Watch Video" is clicked.
   Never loads or shows on desktop/tablet (> 640px).
   ============================================ */
(function () {
  const MOBILE_QUERY = "(max-width: 640px)";
  const VIDEO_SRC = "assets/toolnest-mobile-promo.mp4";

  function isMobileViewport() {
    return window.matchMedia && window.matchMedia(MOBILE_QUERY).matches;
  }

  function openVideoModal() {
    if (!isMobileViewport()) return;

    const overlay = document.createElement("div");
    overlay.className = "mobile-promo-intro";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "ToolNest Explainer Video");

    const stage = document.createElement("div");
    stage.className = "mobile-promo-stage";

    const video = document.createElement("video");
    video.className = "mobile-promo-video";
    video.src = VIDEO_SRC;
    video.muted = false;
    video.defaultMuted = false;
    video.volume = 1;
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    video.controls = true;
    video.preload = "auto";
    video.poster = "assets/toolnest-logo.png";

    const topBar = document.createElement("div");
    topBar.className = "mobile-promo-top-bar";
    topBar.style.justifyContent = "flex-end";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "mobile-promo-btn mobile-promo-skip";
    closeBtn.textContent = "Close ✕";

    topBar.appendChild(closeBtn);
    stage.appendChild(video);
    stage.appendChild(topBar);
    overlay.appendChild(stage);
    document.body.appendChild(overlay);

    let closed = false;
    const mq = window.matchMedia ? window.matchMedia(MOBILE_QUERY) : null;
    function onViewportChange() {
      if (!isMobileViewport()) closeModal();
    }
    if (mq && mq.addEventListener) mq.addEventListener("change", onViewportChange);

    function closeModal() {
      if (closed) return;
      closed = true;
      if (mq && mq.removeEventListener) mq.removeEventListener("change", onViewportChange);
      video.pause();
      overlay.classList.add("is-closing");
      setTimeout(() => {
        video.removeAttribute("src");
        video.load();
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }, 300);
    }

    closeBtn.addEventListener("click", closeModal);
    video.addEventListener("ended", closeModal);

    // Triggered directly by user click on "Watch Video", so unmuted playback starts immediately
    video.play().catch(() => {});
  }

  function mountAbout(container) {
    if (!container || !isMobileViewport()) return;

    const card = document.createElement("div");
    card.className = "card mobile-promo-about-card";
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <div>
          <div style="font-size:16px;font-weight:700;color:var(--text-1);">ToolNest Explainer Video</div>
          <div style="font-size:13px;color:var(--text-3);margin-top:4px;">Watch a 1-minute mobile tour of all 180+ tools.</div>
        </div>
        <button type="button" class="btn btn-accent" id="about-watch-video">▶ Watch Video</button>
      </div>
    `;
    card.querySelector("#about-watch-video").addEventListener("click", openVideoModal);
    container.appendChild(card);
  }

  window.KE = window.KE || {};
  window.KE.MobilePromo = {
    mountAbout,
    open: openVideoModal,
  };
})();
