/* ToolNest app bootstrap */
(function(){
  document.addEventListener("DOMContentLoaded", () => {
    KE.Theme.init();
    showApp();
    initScrollMotion();
    initClickMotion();
  });

  function initScrollMotion(){
    const progress = document.createElement("div");
    progress.className = "paper-scroll-progress";
    document.body.appendChild(progress);

    let revealObserver;
    if("IntersectionObserver" in window){
      revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if(entry.isIntersecting){
            entry.target.classList.add("paper-visible");
            revealObserver.unobserve(entry.target);
          }
        });
      }, { threshold:.08, rootMargin:"0px 0px -4% 0px" });
    }

    function setupReveal(){
      const targets = document.querySelectorAll(
        "#main-content .page-head, #main-content .dash-search, #main-content .section-title, " +
        "#main-content .tool-card, #main-content .card, #main-content .empty-state, " +
        "#main-content .result-panel"
      );
      targets.forEach(target => {
        if(target.classList.contains("paper-reveal")) return;
        target.classList.add("paper-reveal");
        if(revealObserver) revealObserver.observe(target);
        else target.classList.add("paper-visible");
      });
    }

    function updateProgress(){
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.transform = `scaleX(${scrollHeight > 0 ? Math.min(1, scrollTop / scrollHeight) : 0})`;
    }

    setupReveal();
    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive:true });
    window.addEventListener("resize", updateProgress);
    new MutationObserver(() => setupReveal()).observe(
      document.getElementById("main-content"),
      { childList:true, subtree:true }
    );
  }

  function initClickMotion(){
    document.addEventListener("pointerdown", (event) => {
      if(window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const target = event.target.closest(
        "button,.btn,.nav-item,.nav-group-toggle,.bn-item,.tool-card,.fav-star,.pm-item,.search-result-item,.tab-btn"
      );
      if(!target) return;

      const rect = target.getBoundingClientRect();
      const ripple = document.createElement("span");
      ripple.className = "paper-ripple";
      ripple.style.left = `${event.clientX - rect.left - 9}px`;
      ripple.style.top = `${event.clientY - rect.top - 9}px`;
      if(getComputedStyle(target).position === "static") target.style.position = "relative";
      target.appendChild(ripple);
      ripple.addEventListener("animationend", () => ripple.remove());
    });
  }

  function showApp(){
    const shell = document.getElementById("app-shell");
    shell.classList.remove("hidden");
    document.querySelectorAll(".search-ico").forEach(el => el.innerHTML = KE.Icons.svg("search"));
    const menuIcon = document.querySelector(".menu-ico");
    if(menuIcon) menuIcon.innerHTML = KE.Icons.svg("menu");
    const homeIcon = document.querySelector(".home-ico");
    if(homeIcon) homeIcon.innerHTML = KE.Icons.svg("home");
    const favIcon = document.querySelector(".favorites-ico");
    if(favIcon) favIcon.innerHTML = KE.Icons.svg("star");
    wireShell();
    KE.Search.init();
    KE.Router.init();
  }

  function wireShell(){
    const menuBtn = document.getElementById("menu-btn");
    const sidebar = document.getElementById("sidebar");
    const scrim = document.getElementById("sidebar-scrim");
    menuBtn.addEventListener("click", () => {
      sidebar.classList.add("open");
      scrim.classList.add("show");
    });
    scrim.addEventListener("click", () => {
      sidebar.classList.remove("open");
      scrim.classList.remove("show");
    });

    const avatarBtn = document.getElementById("avatar-btn");
    avatarBtn.textContent = "T";
    avatarBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleProfileMenu();
    });
    document.addEventListener("click", () => closeProfileMenu());

    document.querySelectorAll(".bn-item").forEach(item => {
      item.addEventListener("click", () => {
        const bn = item.dataset.bn;
        if(bn === "home") KE.Router.navigate("dashboard");
        else if(bn === "search") KE.Search.open();
        else if(bn === "favorites") KE.Router.navigate("favorites");
        else if(bn === "more") KE.Router.navigate("about");
      });
    });
  }

  let profileMenuEl = null;
  function toggleProfileMenu(){
    if(profileMenuEl){ closeProfileMenu(); return; }
    profileMenuEl = KE.Utils.el("div", { class:"profile-menu" }, [
      KE.Utils.el("div", { class:"pm-name" }, "ToolNest"),
      KE.Utils.el("div", { class:"pm-item", onclick:() => KE.Router.navigate("about") }, "About ToolNest"),
    ]);
    document.body.appendChild(profileMenuEl);
  }
  function closeProfileMenu(){
    if(profileMenuEl){ profileMenuEl.remove(); profileMenuEl = null; }
  }

  const iconObserver = new MutationObserver(() => {
    if(window.KE && KE.Icons) KE.Icons.replaceEmojiText(document.body);
  });
  iconObserver.observe(document.body, {childList:true, subtree:true});
})();
