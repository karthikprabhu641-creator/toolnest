/* ToolNest app bootstrap */
(function(){
  document.addEventListener("DOMContentLoaded", () => {
    KE.Theme.init();
    showApp();
  });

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
