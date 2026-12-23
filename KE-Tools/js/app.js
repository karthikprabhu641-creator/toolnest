/* ToolNest app bootstrap */
(function(){
  const INSTALL_DISMISSED_KEY = "pwa-install-dismissed";
  const INSTALL_COMPLETED_KEY = "pwa-install-completed";
  let deferredInstallPrompt = null;
  let waitingServiceWorker = null;
  let reloadAfterUpdate = false;

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferredInstallPrompt = event;
    updateInstallPrompt();
  });

  window.addEventListener("appinstalled", () => {
    KE.Storage.set(INSTALL_COMPLETED_KEY, true);
    closeInstallPrompt();
  });

  document.addEventListener("DOMContentLoaded", () => {
    KE.Theme.init();
    initInstallPrompt();
    initServiceWorkerUpdates();
    showApp();
    initContentProtection();
    initScrollMotion();
    initClickMotion();
  });

  function initServiceWorkerUpdates(){
    if(!("serviceWorker" in navigator)) return;
    const prompt = document.getElementById("pwa-update-prompt");
    const updateButton = document.getElementById("pwa-update-now");
    const laterButton = document.getElementById("pwa-update-later");
    if(!prompt || !updateButton || !laterButton) return;
    let dismissedUpdateWorker = null;
    let notifiedUpdateWorker = null;
    let updateTimeout = null;

    function updatePromptVisibility(){
      const inAboutPage = prompt.parentElement &&
        prompt.parentElement.classList.contains("pwa-update-slot");
      prompt.hidden = !inAboutPage || !waitingServiceWorker || waitingServiceWorker === dismissedUpdateWorker;
    }

    KE.PwaUpdates = {
      mount(host){
        if(!host) return;
        host.appendChild(prompt);
        updatePromptVisibility();
      },
    };

    function reloadForUpdate(){
      if(!reloadAfterUpdate) return;
      reloadAfterUpdate = false;
      if(updateTimeout){
        clearTimeout(updateTimeout);
        updateTimeout = null;
      }
      window.location.reload();
    }

    function resetFailedUpdate(){
      if(!reloadAfterUpdate) return;
      reloadAfterUpdate = false;
      if(updateTimeout){
        clearTimeout(updateTimeout);
        updateTimeout = null;
      }
      updateButton.disabled = false;
      laterButton.disabled = false;
      updateButton.textContent = "Update now";
      KE.Utils.toast("The update could not be activated. Try again later.", "error");
    }

    navigator.serviceWorker.addEventListener("controllerchange", reloadForUpdate);

    laterButton.addEventListener("click", () => {
      dismissedUpdateWorker = waitingServiceWorker;
      prompt.hidden = true;
    });
    updateButton.addEventListener("click", () => {
      if(!waitingServiceWorker){
        KE.Utils.toast("The update is no longer available. Reload the page to check again.", "error");
        prompt.hidden = true;
        return;
      }
      reloadAfterUpdate = true;
      updateButton.disabled = true;
      laterButton.disabled = true;
      updateButton.textContent = "Updating…";
      const worker = waitingServiceWorker;
      if(typeof worker.addEventListener === "function"){
        worker.addEventListener("statechange", () => {
          if(worker.state === "activated") reloadForUpdate();
          else if(worker.state === "redundant") resetFailedUpdate();
        });
      }
      updateTimeout = window.setTimeout(resetFailedUpdate, 20000);
      try{
        worker.postMessage({ type:"SKIP_WAITING" });
      }catch(error){
        reloadAfterUpdate = false;
        if(updateTimeout){
          clearTimeout(updateTimeout);
          updateTimeout = null;
        }
        updateButton.disabled = false;
        laterButton.disabled = false;
        updateButton.textContent = "Update now";
        console.error("Could not activate the waiting service worker.", error);
        KE.Utils.toast("Could not start the update. Please try again.", "error");
      }
    });

    navigator.serviceWorker.register("service-worker.js", { updateViaCache:"none" })
      .then(registration => {
        function notifyUpdateAvailable(worker){
          if(!worker || worker === notifiedUpdateWorker) return;
          notifiedUpdateWorker = worker;
          if(window.KE && KE.Utils && typeof KE.Utils.toast === "function"){
            KE.Utils.toast("Update available — open More → App updates to update.", "info", 5500);
          }
          if("Notification" in window && Notification.permission === "granted" && typeof registration.showNotification === "function"){
            registration.showNotification("ToolNest update available", {
              body: "A new version is ready. Tap to open App updates and reload.",
              icon: "./assets/toolnest-logo-192.png",
              badge: "./assets/toolnest-logo-192.png",
              tag: "toolnest-update-available",
              renotify: false,
              data: { route: "about" },
            }).catch(() => {});
          }
        }

        function showUpdateIfReady(worker){
          if(!worker || !navigator.serviceWorker.controller) return;
          waitingServiceWorker = worker;
          updatePromptVisibility();
          notifyUpdateAvailable(worker);
        }

        registration.addEventListener("updatefound", () => {
          const installing = registration.installing;
          if(!installing) return;
          installing.addEventListener("statechange", () => {
            if(installing.state === "installed") showUpdateIfReady(registration.waiting || installing);
          });
        });

        showUpdateIfReady(registration.waiting);
        return registration.update();
      })
      .catch(error => console.error("Service worker update failed:", error));
  }

  function initInstallPrompt(){
    const overlay = document.getElementById("install-prompt");
    const button = document.getElementById("install-button");
    const cancel = document.getElementById("install-cancel");
    const neverShow = document.getElementById("install-never");
    if(!overlay || !button || !cancel || !neverShow) return;

    const isStandalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      navigator.standalone === true;
    if(isStandalone || KE.Storage.get(INSTALL_COMPLETED_KEY, false) || KE.Storage.get(INSTALL_DISMISSED_KEY, false)) return;

    overlay.classList.remove("hidden");
    overlay.setAttribute("aria-hidden", "false");
    document.body.classList.add("install-prompt-open");
    const appShell = document.getElementById("app-shell");
    if(appShell) appShell.inert = true;
    updateInstallPrompt();
    button.focus();

    button.addEventListener("click", async () => {
      const help = document.getElementById("install-help");
      const status = document.getElementById("install-status");
      if(neverShow.checked && !KE.Storage.set(INSTALL_DISMISSED_KEY, true)){
        KE.Utils.toast("Could not save this preference. The install card may appear again.", "error");
      }

      if(!deferredInstallPrompt){
        const isAppleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
          (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
        help.textContent = isAppleMobile
          ? "In Safari, tap Share, then choose Add to Home Screen."
          : "Use your browser menu and choose Install app or Add to Home Screen to install ToolNest.";
        status.textContent = "This browser has not offered a one-tap install prompt.";
        return;
      }

      const installEvent = deferredInstallPrompt;
      deferredInstallPrompt = null;
      updateInstallPrompt();
      status.textContent = "Opening the browser's install prompt…";
      try{
        await installEvent.prompt();
        const choice = await installEvent.userChoice;
        if(choice.outcome === "accepted"){
          const saved = KE.Storage.set(INSTALL_COMPLETED_KEY, true);
          closeInstallPrompt();
          if(!saved) KE.Utils.toast("Could not save the installed state.", "error");
        }else{
          status.textContent = "Installation was cancelled. You can try again from your browser menu.";
        }
      }catch(error){
        console.error("Could not open the PWA install prompt.", error);
        status.textContent = "Could not open the install prompt. Use your browser menu to install ToolNest.";
      }
    });

    cancel.addEventListener("click", closeInstallPrompt);
    overlay.addEventListener("click", event => {
      if(event.target === overlay) closeInstallPrompt();
    });
    document.addEventListener("keydown", event => {
      if(event.key === "Escape" && !overlay.classList.contains("hidden")) closeInstallPrompt();
    });
  }

  function updateInstallPrompt(){
    const button = document.getElementById("install-button");
    const help = document.getElementById("install-help");
    if(!button || !help) return;
    if(deferredInstallPrompt){
      button.textContent = "Install app";
      help.textContent = "Your browser can install ToolNest directly on this device.";
    }else{
      button.textContent = "Install steps";
    }
  }

  function closeInstallPrompt(){
    const overlay = document.getElementById("install-prompt");
    if(!overlay || overlay.classList.contains("hidden")) return;
    const neverShow = document.getElementById("install-never");
    if(neverShow && neverShow.checked && !KE.Storage.set(INSTALL_DISMISSED_KEY, true)){
      KE.Utils.toast("Could not save this preference. The install card may appear again.", "error");
    }
    overlay.classList.add("hidden");
    overlay.setAttribute("aria-hidden", "true");
    document.body.classList.remove("install-prompt-open");
    const appShell = document.getElementById("app-shell");
    if(appShell) appShell.inert = false;
  }

  function initContentProtection(){
    document.addEventListener("contextmenu", event => {
      if(event.target instanceof Element && event.target.closest("img")) event.preventDefault();
    });
    document.addEventListener("dragstart", event => {
      if(event.target instanceof Element && event.target.closest("img")) event.preventDefault();
    });
  }

  function initScrollMotion(){
    const progress = document.createElement("div");
    progress.className = "paper-scroll-progress";
    document.body.appendChild(progress);

    const isMobileLike =
      (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
      window.innerWidth <= 768;

    let revealObserver;
    const revealSelector = isMobileLike
      ? "#main-content .page-head, #main-content .dash-search, #main-content .category-band, #main-content .card, #main-content .dashboard-footer"
      : "#main-content .page-head, #main-content .dash-search, #main-content .section-title, " +
        "#main-content .category-band, #main-content .tool-card, #main-content .card, #main-content .empty-state, " +
        "#main-content .result-panel, #main-content .dashboard-footer";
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

    function observeRevealTarget(target){
      if(target.classList.contains("paper-reveal")) return;
      target.classList.add("paper-reveal");
      if(revealObserver) revealObserver.observe(target);
      else target.classList.add("paper-visible");
    }

    function observeRevealTree(root){
      if(root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
      if(root.nodeType === Node.ELEMENT_NODE && root.matches(revealSelector)) observeRevealTarget(root);
      root.querySelectorAll(revealSelector).forEach(observeRevealTarget);
    }

    function setupReveal(){
      observeRevealTree(document.getElementById("main-content"));
    }

    function observeAddedReveals(records){
      records.forEach(record => record.addedNodes.forEach(observeRevealTree));
    }

    let progressFrame = 0;
    function updateProgress(){
      if(progressFrame) return;
      progressFrame = requestAnimationFrame(() => {
        progressFrame = 0;
        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
        progress.style.transform = `scaleX(${scrollHeight > 0 ? Math.min(1, scrollTop / scrollHeight) : 0})`;
      });
    }

    setupReveal();
    new MutationObserver(observeAddedReveals).observe(
      document.getElementById("main-content"),
      { childList:true, subtree:true }
    );
    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive:true });
    window.addEventListener("resize", updateProgress);
  }

  function initClickMotion(){
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarsePointer = window.matchMedia("(pointer: coarse)");
    document.addEventListener("pointerdown", (event) => {
      if(reduceMotion.matches || coarsePointer.matches || !(event.target instanceof Element)) return;
      const target = event.target.closest(
        "button,.btn,.nav-item,.nav-group-toggle,.bn-item,.tool-card,.fav-star,.pm-item,.search-result-item,.tab-btn"
      );
      if(!target) return;

      const rect = target.getBoundingClientRect();
      const ripple = document.createElement("span");
      ripple.className = "paper-ripple";
      ripple.style.left = `${event.clientX - rect.left - 9}px`;
      ripple.style.top = `${event.clientY - rect.top - 9}px`;
      target.classList.add("paper-ripple-host");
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

  const iconObserver = new MutationObserver(records => {
    if(!window.KE || !KE.Icons) return;
    records.forEach(record => record.addedNodes.forEach(node => {
      if(node.nodeType === Node.ELEMENT_NODE || node.nodeType === Node.TEXT_NODE){
        KE.Icons.replaceEmojiText(node);
      }
    }));
  });
  iconObserver.observe(document.body, {childList:true, subtree:true});
})();
