/* ============================================
   KE Tools — router.js
   Hash-based routing, sidebar, dashboard, about page,
   and the tool-rendering contract.
   ============================================ */
window.KE = window.KE || {};

KE.tools = {}; // id -> render(container) function

KE.registerTool = function(id, renderFn){
  KE.tools[id] = renderFn;
};

KE.Router = (function(){
  const main = () => document.getElementById("main-content");
  let toolManifestPromise = null;
  const toolModuleLoads = new Map();
  const libraryLoads = new Map();
  const TOOL_LIBRARIES = {
    pdfjs:[
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"
    ],
    pdflib:[
      "https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js"
    ],
    pdfmake:[
      "https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.2.7/pdfmake.min.js",
      "https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.2.7/vfs_fonts.js"
    ],
    tesseract:[
      "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js"
    ],
    qr:[
      "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"
    ],
    barcode:[
      "https://cdnjs.cloudflare.com/ajax/libs/JsBarcode/3.11.6/JsBarcode.all.min.js"
    ],
    three:[
      "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js"
    ]
  };
  const DASHBOARD_PINS_KEY = "dashboard-pinned-tools";
  const DASHBOARD_HIDDEN_CATEGORIES_KEY = "dashboard-hidden-categories";
  const DEFAULT_DASHBOARD_TOOLS = ["sgpa","json","compressor","qr"];
  let activeCleanup = null;
  let dashboardCustomizing = false;

  function currentRoute(){
    const hash = location.hash.replace(/^#\/?/, "");
    return hash || "dashboard";
  }

  function navigate(route){
    location.hash = "#/" + route;
  }

  function init(){
    buildSidebar();
    window.addEventListener("hashchange", render);
    render();
  }

  function buildSidebar(){
    const sidebar = document.getElementById("sidebar");
    let html = `
      <div class="sidebar-section">
        <div class="nav-item" data-route="dashboard"><span class="ico">${KE.Icons.svg("home")}</span> Dashboard</div>
      </div>`;

    KE.CATEGORY_ORDER.forEach(cat => {
      const items = KE.Registry.filter(t => t.cat === cat.id);
      html += `
        <div class="nav-group" data-group="${cat.id}">
          <div class="nav-group-toggle">
            <span>${cat.label}</span>
            <span class="chev">›</span>
          </div>
          <div class="nav-group-items">
            ${items.map(t => `<div class="nav-item" data-route="${t.id}"><span class="ico">${KE.Icons.svg(t.icon)}</span> ${KE.Utils.escapeHtml(t.name)}</div>`).join("")}
          </div>
        </div>`;
    });

    html += `
      <div class="sidebar-section" style="margin-top:14px;">
        <div class="nav-item" data-route="about"><span class="ico">ⓘ</span> About ToolNest</div>
      </div>`;

    sidebar.innerHTML = html;

    sidebar.querySelectorAll(".nav-group-toggle").forEach(t => {
      t.addEventListener("click", () => t.closest(".nav-group").classList.toggle("open"));
    });
    sidebar.querySelectorAll("[data-route]").forEach(n => {
      n.addEventListener("click", () => {
        navigate(n.dataset.route);
        closeMobileSidebar();
      });
    });
  }

  function highlightActive(route){
    document.querySelectorAll(".nav-item").forEach(n => {
      n.classList.toggle("active", n.dataset.route === route);
    });
    const tool = KE.getTool(route);
    if(tool){
      const group = document.querySelector(`.nav-group[data-group="${tool.cat}"]`);
      if(group) group.classList.add("open");
    }
    const bn = document.querySelectorAll(".bn-item");
    bn.forEach(n => n.classList.toggle("active", n.dataset.bn === (route === "dashboard" ? "home" : route === "favorites" ? "favorites" : "")));
  }

  function closeMobileSidebar(){
    document.getElementById("sidebar").classList.remove("open");
    const scrim = document.getElementById("sidebar-scrim");
    if(scrim) scrim.classList.remove("show");
  }

  function render(){
    const route = currentRoute();
    highlightActive(route);
    const container = main();
    if(typeof activeCleanup === "function") { try { activeCleanup(); } catch(e) {} }
    activeCleanup = null;
    container.innerHTML = "";
    container.scrollTop = 0;
    window.scrollTo(0,0);

    if(route === "dashboard"){
      renderDashboard(container);
    } else if(route === "about"){
      renderAbout(container);
    } else if(route === "favorites"){
      renderFavoritesPage(container);
    } else if(KE.getTool(route)){
      renderToolPage(route, container);
    } else {
      renderNotFound(container, route);
    }
  }

  function dashboardPins(){
    const saved = KE.Storage.get(DASHBOARD_PINS_KEY, null);
    const legacy = KE.Favorites.list();
    const ids = Array.isArray(saved) ? saved : legacy.length ? legacy.slice(0, 8) : DEFAULT_DASHBOARD_TOOLS;
    return [...new Set(ids)].filter(id => KE.getTool(id));
  }

  function hiddenDashboardCategories(){
    const saved = KE.Storage.get(DASHBOARD_HIDDEN_CATEGORIES_KEY, []);
    const categoryIds = new Set(KE.CATEGORY_ORDER.map(category => category.id));
    return new Set(Array.isArray(saved) ? saved.filter(id => categoryIds.has(id)) : []);
  }

  function saveDashboardSetting(key, value){
    if(KE.Storage.set(key, value)) return true;
    KE.Utils.toast("Could not save your dashboard settings.", "error");
    return false;
  }

  function createDashboardAction(text, label, onClick, disabled = false){
    const button = KE.Utils.el("button", {
      class:"btn btn-ghost btn-sm dashboard-card-action",
      type:"button",
      title:label,
      "aria-label":label,
      onclick:event => {
        event.stopPropagation();
        onClick();
      },
    }, text);
    button.disabled = disabled;
    return button;
  }

  function toolCard(t, options = {}){
    const fav = KE.Favorites.isFav(t.id);
    const toolIcon = KE.Utils.el("div", { class:"tool-ico" });
    toolIcon.innerHTML = KE.Icons.svg(t.icon);
    const favBtn = KE.Utils.el("button", {
      class:"fav-star" + (fav ? " active" : ""),
      "aria-label":"Toggle favorite",
      onclick:(e) => {
        e.stopPropagation();
        const nowFav = KE.Favorites.toggle(t.id);
        e.currentTarget.classList.toggle("active", nowFav);
        KE.Utils.toast(nowFav ? `Added ${t.name} to favorites` : `Removed ${t.name} from favorites`, "success", 1800);
        if(currentRoute() === "dashboard" || currentRoute() === "favorites") render();
      }
    });
    favBtn.innerHTML = KE.Icons.svg("star");
    const card = KE.Utils.el("div", { class:"tool-card", onclick:() => navigate(t.id) }, [
      favBtn,
      toolIcon,
      KE.Utils.el("div", { class:"tool-name" }, t.name),
      KE.Utils.el("div", { class:"tool-cat" }, t.catLabel),
    ]);
    if(options.customizing){
      const actions = KE.Utils.el("div", { class:"dashboard-card-actions" });
      actions.appendChild(createDashboardAction(
        options.pinned ? "Unpin" : "Pin",
        options.pinned ? `Remove ${t.name} from Quick Access` : `Pin ${t.name} to Quick Access`,
        options.onPin,
      ));
      if(options.canMove){
        actions.appendChild(createDashboardAction("↑", `Move ${t.name} earlier`, options.onMoveUp, options.first));
        actions.appendChild(createDashboardAction("↓", `Move ${t.name} later`, options.onMoveDown, options.last));
      }
      card.appendChild(actions);
    }
    return card;
  }

  function renderDashboard(container){
    const pins = dashboardPins();
    const hiddenCategories = hiddenDashboardCategories();
    const wrap = KE.Utils.el("div");
    wrap.appendChild(KE.Utils.el("div", { class:"page-head paper-hero" }, [
      KE.Utils.el("span", { class:"paper-hero-fold", "aria-hidden":"true" }),
      KE.Utils.el("h1", {}, "Welcome to ToolNest"),
      KE.Utils.el("p", {}, "What do you want to do today?"),
    ]));
    const customizeButton = KE.Utils.el("button", {
      class:"btn btn-secondary",
      type:"button",
      "aria-pressed":String(dashboardCustomizing),
      onclick:() => {
        dashboardCustomizing = !dashboardCustomizing;
        render();
      },
    }, dashboardCustomizing ? "Done customizing" : "Customize dashboard");
    wrap.appendChild(KE.Utils.el("div", { class:"dashboard-customize-toolbar" }, [
      customizeButton,
    ]));

    const dashSearchIcon = KE.Utils.el("span", { class:"ico" });
    dashSearchIcon.innerHTML = KE.Icons.svg("search");
    const searchBar = KE.Utils.el("div", { class:"dash-search", onclick: () => KE.Search.open() }, [
      dashSearchIcon,
      KE.Utils.el("span", {}, "Search tools..."),
      KE.Utils.el("kbd", {}, "Ctrl K"),
    ]);
    wrap.appendChild(searchBar);

    if(dashboardCustomizing){
      const settings = KE.Utils.el("section", { class:"dashboard-customization", "aria-label":"Dashboard customization" });
      settings.appendChild(KE.Utils.el("h2", {}, "Customize your dashboard"));
      settings.appendChild(KE.Utils.el("p", { class:"helper-text" }, "Use Pin on any tool card, then reorder pinned tools in Quick Access. Hidden categories remain available in the sidebar and search."));
      const categoryOptions = KE.Utils.el("div", { class:"dashboard-category-options" });
      KE.CATEGORY_ORDER.forEach(category => {
        const checkbox = KE.Utils.el("input", { type:"checkbox", checked:String(!hiddenCategories.has(category.id)) });
        checkbox.checked = !hiddenCategories.has(category.id);
        checkbox.addEventListener("change", () => {
          const next = hiddenDashboardCategories();
          if(checkbox.checked) next.delete(category.id);
          else next.add(category.id);
          if(saveDashboardSetting(DASHBOARD_HIDDEN_CATEGORIES_KEY, [...next])) render();
        });
        categoryOptions.appendChild(KE.Utils.el("label", { class:"dashboard-category-option" }, [
          checkbox,
          KE.Utils.el("span", {}, category.label),
        ]));
      });
      const showAllButton = KE.Utils.el("button", {
        class:"btn btn-ghost btn-sm",
        type:"button",
        onclick:() => {
          if(saveDashboardSetting(DASHBOARD_HIDDEN_CATEGORIES_KEY, [])) render();
        },
      }, "Show all categories");
      settings.appendChild(categoryOptions);
      settings.appendChild(showAllButton);
      wrap.appendChild(settings);
    }

    const quickTools = pins.map(id => KE.getTool(id)).filter(Boolean);
    wrap.appendChild(KE.Utils.el("div", { class:"section-title" }, [
      "Quick Access",
      KE.Utils.el("span", { class:"count" }, `${quickTools.length} pinned`),
    ]));
    const quickGrid = KE.Utils.el("div", { class:"tool-grid" });
    quickTools.forEach((t, index) => quickGrid.appendChild(toolCard(t, {
      customizing:dashboardCustomizing,
      pinned:true,
      canMove:true,
      first:index === 0,
      last:index === quickTools.length - 1,
      onPin:() => {
        const next = dashboardPins().filter(id => id !== t.id);
        if(saveDashboardSetting(DASHBOARD_PINS_KEY, next)) render();
      },
      onMoveUp:() => {
        const next = dashboardPins(), current = next.indexOf(t.id);
        if(current <= 0) return;
        [next[current - 1], next[current]] = [next[current], next[current - 1]];
        if(saveDashboardSetting(DASHBOARD_PINS_KEY, next)) render();
      },
      onMoveDown:() => {
        const next = dashboardPins(), current = next.indexOf(t.id);
        if(current < 0 || current >= next.length - 1) return;
        [next[current + 1], next[current]] = [next[current], next[current + 1]];
        if(saveDashboardSetting(DASHBOARD_PINS_KEY, next)) render();
      },
    })));
    if(!quickTools.length){
      quickGrid.appendChild(KE.Utils.el("div", { class:"empty-state" }, "No pinned tools yet. Customize your dashboard and pin a tool below."));
    }
    wrap.appendChild(quickGrid);

    // Recently used
    const recentIds = KE.Recent.list();
    wrap.appendChild(KE.Utils.el("div", { class:"section-title" }, "Recently Used"));
    if(recentIds.length === 0){
      wrap.appendChild(KE.Utils.el("div", { class:"empty-state" }, "No recent tools yet — open any tool and it will show up here."));
    } else {
      const recentGrid = KE.Utils.el("div", { class:"tool-grid" });
      recentIds.map(id => KE.getTool(id)).filter(Boolean).forEach(t => recentGrid.appendChild(toolCard(t)));
      wrap.appendChild(recentGrid);
    }

    // Browse all, by category
    KE.CATEGORY_ORDER.forEach((cat, catIndex) => {
      if(hiddenCategories.has(cat.id)) return;
      const items = KE.Registry.filter(t => t.cat === cat.id);
      const band = KE.Utils.el("section", {
        class:"category-band",
        "data-cat":cat.id,
        "data-cat-shade":String(catIndex % 3),
      });
      band.appendChild(KE.Utils.el("div", { class:"section-title" }, [
        cat.label, KE.Utils.el("span", { class:"count" }, `${items.length} tools`)
      ]));
      const grid = KE.Utils.el("div", { class:"tool-grid" });
      items.forEach(t => grid.appendChild(toolCard(t, {
        customizing:dashboardCustomizing,
        pinned:pins.includes(t.id),
        onPin:() => {
          const next = dashboardPins();
          const index = next.indexOf(t.id);
          if(index >= 0) next.splice(index, 1);
          else next.push(t.id);
          if(saveDashboardSetting(DASHBOARD_PINS_KEY, next)) render();
        },
      })));
      band.appendChild(grid);
      wrap.appendChild(band);
    });

    wrap.appendChild(KE.Utils.el("footer", { class:"dashboard-footer" }, [
      "ToolNest by ",
      KE.Utils.el("span", { class:"dashboard-footer-credit" }, "K4RTH!K"),
    ]));
    container.appendChild(wrap);
  }

  function renderFavoritesPage(container){
    const wrap = KE.Utils.el("div");
    wrap.appendChild(KE.Utils.el("div", { class:"page-head" }, [
      KE.Utils.el("h1", {}, "Favorite Tools"),
      KE.Utils.el("p", {}, "Tools you've starred for quick access."),
    ]));
    const favIds = KE.Favorites.list();
    if(favIds.length === 0){
      wrap.appendChild(KE.Utils.el("div", { class:"empty-state" }, "You haven't favorited any tools yet. Tap the ☆ on any tool card to add it here."));
    } else {
      const grid = KE.Utils.el("div", { class:"tool-grid" });
      favIds.map(id => KE.getTool(id)).filter(Boolean).forEach(t => grid.appendChild(toolCard(t)));
      wrap.appendChild(grid);
    }
    container.appendChild(wrap);
  }

  function getToolManifest(){
    if(!toolManifestPromise){
      toolManifestPromise = fetch("tools/module-manifest.json", { cache:"force-cache" })
        .then(response => {
          if(!response.ok) throw new Error(`Tool module manifest failed: ${response.status}`);
          return response.json();
        });
    }
    return toolManifestPromise;
  }

  function loadToolModule(id){
    if(KE.tools[id]) return Promise.resolve();
    if(toolModuleLoads.has(id)) return toolModuleLoads.get(id);
    const promise = getToolManifest()
      .then(manifest => {
        const src = manifest[id];
        if(!src) throw new Error(`No module is registered for ${id}`);
        return KE.Utils.loadScript(src);
      })
      .then(() => {
        if(!KE.tools[id]) throw new Error(`The ${id} tool module did not register`);
      });
    toolModuleLoads.set(id, promise);
    return promise;
  }

  function loadToolLibraries(id){
    const libs = [];
    const pdfIds = new Set([
      "merge","split","extract","delete-pages","reorder","rotate-pdf","images-to-pdf","pdf-editor",
      "write-document","pdf-compress","scan-to-pdf","pdf-ocr","pdf-password-protect","pdf-metadata",
      "pdf-insights",
      "pdf-editor","pdf-form-field-finder","pdf-form-filler","pdf-text-redactor","pdf-compare",
      "pdf-page-size-normalizer","pdf-scan-deskewer","pdf-batch-page-exporter","pdf-table-extractor",
      "pdf-link-extractor","pdf-attachment-extractor"
    ]);
    if(pdfIds.has(id)) libs.push("pdflib");
    if(["pdf-to-images","pdf-editor","pdf-compress","scan-to-pdf","pdf-ocr","pdf-scan-deskewer",
      "pdf-batch-page-exporter","pdf-form-field-finder","pdf-form-filler","pdf-text-redactor","pdf-compare",
      "pdf-page-size-normalizer","pdf-table-extractor","pdf-link-extractor","pdf-attachment-extractor",
      "pdf-metadata"].includes(id)){
      libs.push("pdfjs");
    }
    if(["write-document","pdf-editor","pdf-scan-deskewer","pdf-batch-page-exporter","pdf-ocr","pdf-compress"].includes(id)){
      libs.push("pdfmake");
    }
    if(["pdf-ocr","scan-to-pdf","pdf-editor"].includes(id)) libs.push("tesseract");
    if(id === "qr") libs.push("qr");
    if(id === "barcode") libs.push("barcode");
    if(id === "dice") libs.push("three");
    const unique = [...new Set(libs)];
    return Promise.all(unique.map(name => {
      if(libraryLoads.has(name)) return libraryLoads.get(name);
      const promise = Promise.all(TOOL_LIBRARIES[name].map(src => KE.Utils.loadScript(src)));
      libraryLoads.set(name, promise);
      return promise;
    }));
  }

  function renderToolPage(id, container){
    const t = KE.getTool(id);
    KE.Recent.push(id);

    const header = KE.Utils.el("div", { class:"tool-header" }, [
      KE.Utils.el("div", {}, [
        KE.Utils.el("h2", {}, [KE.Utils.el("span", {class:"tool-title-icon"}), ` ${t.name}`]),
        KE.Utils.el("p", {}, toolDescription(id)),
      ]),
    ]);

    header.querySelector(".tool-title-icon").innerHTML = KE.Icons.svg(t.icon);

    const headerActions = KE.Utils.el("div", { class:"tool-header-actions" });
    const infoBtn = KE.Utils.el("button", {
      class:"icon-btn tool-info-button",
      type:"button",
      "aria-label":`How to use ${t.name}`,
      "aria-expanded":"false",
      "aria-controls":`tool-help-${id}`,
      title:"What this tool does and how to use it",
    }, "i");
    const favBtn = KE.Utils.el("button", {
      class:"icon-btn", type:"button", "aria-label":"Toggle favorite", style:"font-size:17px;",
      onclick:() => {
        const nowFav = KE.Favorites.toggle(id);
        favBtn.innerHTML = KE.Icons.svg("star");
        favBtn.style.color = nowFav ? "var(--gold)" : "";
        KE.Utils.toast(nowFav ? "Added to favorites" : "Removed from favorites", "success", 1800);
      }
    });
    if(KE.Favorites.isFav(id)) favBtn.style.color = "var(--gold)";
    favBtn.innerHTML = KE.Icons.svg("star");
    headerActions.append(infoBtn, favBtn);
    header.appendChild(headerActions);

    const card = KE.Utils.el("div", { class:"card" });
    card.appendChild(header);
    const body = KE.Utils.el("div", { id:"tool-body" });
    const helpPanel = KE.Utils.el("section", { class:"tool-help-panel", id:`tool-help-${id}` });
    helpPanel.hidden = true;
    infoBtn.addEventListener("click", () => {
      const show = helpPanel.hidden;
      if(show) populateToolHelp(helpPanel, id, body);
      helpPanel.hidden = !show;
      infoBtn.setAttribute("aria-expanded", String(show));
    });
    card.appendChild(helpPanel);
    card.appendChild(body);

    container.appendChild(card);
    body.innerHTML = `<div class="helper-text" role="status">Loading ${KE.Utils.escapeHtml(t.name)}...</div>`;

    Promise.all([loadToolModule(id), loadToolLibraries(id)])
      .then(() => {
        if(currentRoute() !== id || !container.isConnected) return;
        body.innerHTML = "";
        try{
          KE.tools[id](body);
          activeCleanup = typeof body._cleanup === "function" ? body._cleanup : null;
        }catch(e){
          console.error(e);
          body.innerHTML = `<div class="code-output error-text">This tool hit an unexpected error: ${KE.Utils.escapeHtml(e.message)}. Try reloading the page.</div>`;
        }
      })
      .catch(e => {
        console.error(e);
        body.innerHTML = `<div class="code-output error-text">${KE.Utils.escapeHtml(e.message || "Could not load this tool.")}</div>`;
      });
  }

  function populateToolHelp(panel, id, body){
    panel.replaceChildren();
    panel.appendChild(KE.Utils.el("h3", {}, "What this tool does"));
    panel.appendChild(KE.Utils.el("p", { class:"tool-help-description" }, toolDescription(id)));
    panel.appendChild(KE.Utils.el("h3", {}, "How to use it"));

    const labels = uniqueText(Array.from(body.querySelectorAll("label"), label => {
      const field = label.htmlFor ? document.getElementById(label.htmlFor) : label.querySelector("input, textarea, select");
      return field && body.contains(field) && (field.disabled || field.readOnly || field.type === "hidden")
        ? ""
        : label.textContent;
    }));
    const placeholders = uniqueText(Array.from(
      body.querySelectorAll("input[placeholder], textarea[placeholder]"),
      field => field.disabled || field.readOnly ? "" : field.getAttribute("placeholder")
    ));
    const fields = labels.length ? labels : placeholders;
    const actions = uniqueText(Array.from(body.querySelectorAll("button"), button => {
      if (button.hidden || button.closest('[role="grid"]') || button.getClientRects().length === 0) return "";
      return button.getAttribute("aria-label") || button.textContent;
    }));
    const primaryActions = actions
      .filter(action => !/\b(clear|reset|copy|download|remove|delete|close|back|undo|redo)\b/i.test(action))
      .slice(0, 3);
    const utilityActions = actions
      .filter(action => /\b(clear|reset|copy|download|remove|delete|close|back|undo|redo)\b/i.test(action))
      .slice(0, 3);

    const steps = [];
    if(id === "chess"){
      steps.push("Choose Two players to play locally, or Play against the bot to play as White against the computer.");
      steps.push("Select one of your pieces, then choose a highlighted square to make a legal move.");
      steps.push("In bot mode, choose Easy or Smart. Set Pawn promotion before moving a pawn to the last rank.");
      steps.push("Use Undo move to take back the last move, or start a New game.");
    }else{
      if(fields.length){
        const listedFields = fields.slice(0, 4).map(field => `“${field}”`).join(", ");
        const extraFields = fields.length > 4 ? `, and ${fields.length - 4} more` : "";
        steps.push(`Enter or choose values for ${listedFields}${extraFields}.`);
      }
      if(primaryActions.length){
        steps.push(`Select ${primaryActions.map(action => `“${action}”`).join(", ")} to run or control the tool.`);
      } else if(!fields.length && actions.length){
        steps.push(`Use ${actions.slice(0, 3).map(action => `“${action}”`).join(", ")} to interact with the tool.`);
      } else if(fields.length){
        steps.push("The result updates as you change the fields.");
      } else {
        steps.push("No setup is needed; the tool updates automatically or follows its on-screen prompts.");
      }
      if(utilityActions.length){
        steps.push(`Optional actions: ${utilityActions.map(action => `“${action}”`).join(", ")}.`);
      }
      steps.push("Follow any prompts shown on the page. Results appear in the tool; use its copy or download option when available.");
    }

    const list = document.createElement("ol");
    steps.forEach(step => list.appendChild(KE.Utils.el("li", {}, step)));
    panel.appendChild(list);
  }

  function uniqueText(values){
    return [...new Set(values
      .map(value => String(value || "").replace(/\s+/g, " ").trim())
      .filter(value => value && value.length <= 90))];
  }

  function toolDescription(id){
    const map = {
      sgpa:"Add your subjects, credits and grades to calculate your semester GPA.",
      cgpa:"Combine SGPA and credits across semesters into a weighted CGPA.",
      attendance:"Check your attendance percentage and how many classes you can safely miss.",
      percentage:"Calculate percentage from obtained and total marks.",
      marks:"Work out total marks, percentage and pass/fail status from internal and external scores.",
      "target-sgpa":"Find the SGPA you need this semester to hit your target CGPA.",
      "attendance-planner":"Plan how many classes you need to attend to reach a target attendance percentage.",
      "resume-builder":"Build a student resume with education, experience and projects, then print it or save it as a PDF.",
      json:"Format, minify and validate JSON — entirely in your browser.",
      base64:"Encode or decode Base64 text.",
      jwt:"Decode a JWT's header and payload. This does not verify the signature.",
      regex:"Test a regular expression against a string and see matches, groups and positions.",
      uuid:"Generate one or many random UUID v4 values.",
      hash:"Generate SHA-256 / SHA-384 / SHA-512 hashes from text or a file, using the Web Crypto API.",
      url:"Encode or decode a URL / URI component.",
      timestamp:"Convert between Unix timestamps and human-readable dates.",
      "html-entities":"Encode or decode HTML entities like &lt; &gt; &amp;.",
      color:"Convert colors between HEX, RGB and HSL with a live preview.",
      "json-csv":"Convert JSON arrays to CSV and back again.",
      compressor:"Compress images in your browser by adjusting quality — no upload required.",
      converter:"Convert images between JPG, PNG and WEBP.",
      resizer:"Resize an image by width/height, with optional locked aspect ratio.",
      cropper:"Crop an image freely or to a fixed aspect ratio.",
      rotate:"Rotate or flip an image.",
      "base64-image":"Convert an image into a Base64 data URL.",
      merge:"Combine multiple PDFs into a single file, in the order you choose.",
      split:"Split a PDF by page range or into individual pages.",
      extract:"Extract specific pages from a PDF into a new file.",
      "delete-pages":"Remove selected pages from a PDF.",
      reorder:"Drag and drop to reorder the pages of a PDF.",
      "rotate-pdf":"Rotate selected pages of a PDF by 90°, 180° or 270°.",
      "images-to-pdf":"Combine multiple images into a single PDF.",
      "pdf-to-images":"Render each page of a PDF as a downloadable image.",
      "pdf-editor":"Add text, highlights, drawings, signatures or images, then reorder or delete pages before exporting.",
      "write-document":"Write and format a document in your browser, then export it as a PDF.",
      "pdf-compress":"Optimize PDF structure or reduce file size by rasterizing pages at a selected image quality.",
      "scan-to-pdf":"Capture multiple pages in one camera session, arrange or rotate scans, enhance them, and export a numbered PDF.",
      "pdf-ocr":"Recognize text in PDF pages or images locally with browser-based OCR.",
      "pdf-password-protect":"Create an encrypted PDF with an open password. Pages are rasterized, so text and forms are not preserved.",
      qr:"Generate a QR code for a URL, text, Wi-Fi, email, phone, SMS, vCard or location.",
      barcode:"Generate a barcode from text or numbers.",
      password:"Generate a strong, random password with a strength indicator.",
      stopwatch:"A simple stopwatch with lap tracking.",
      timer:"A countdown timer with hours, minutes and seconds.",
      pomodoro:"A customizable Pomodoro focus timer.",
      units:"Convert between units of length, weight, temperature, area, volume, speed, time and data.",
      age:"Calculate exact age in years, months and days from a date of birth.",
      date:"Calculate the difference between two dates, or add/subtract days from a date.",
      "time-difference":"Calculate the difference between two times.",
      timezone:"Convert a date and time between common world time zones using your browser's Intl time-zone data.",
      "digital-clock":"A live digital clock and local date display.",
      "analog-clock":"A smooth live analog clock rendered locally on canvas.",
      "scientific-calculator":"Evaluate common scientific expressions with trigonometry, logarithms, roots, powers and factorials.",
      bmi:"Calculate body mass index from height and weight.",
      discount:"Calculate discount amount and final sale price.",
      "fuel-price":"Calculate fuel cost from litres and price per litre.",
      mileage:"Calculate vehicle mileage, fuel cost and cost per kilometre.",
      interest:"Compare simple and compound interest and total amount.",
      electricity:"Estimate energy consumption and electricity cost from appliance usage.",
      currency:"Convert currencies using editable offline reference rates.",
      emi:"Calculate monthly loan EMI, total payment and total interest.",
      "text-binary":"Convert UTF-8 text to binary and binary groups back to text.",
      morse:"Encode text into Morse code or decode Morse code into text.",
      "text-encryption":"Encrypt and decrypt text locally with password-based AES-GCM.",
      "text-counter":"Count words, letters, characters, lines and sentences in text.",
      tts:"Speak text with installed browser voices and male-style, female-style or child-style profiles.",
      quotes:"Get random quotes from sad, happy, crazy, love, nature, motivation and wisdom categories.",
      "typing-test":"Measure typing speed in WPM and accuracy with timed tests.",
      invoice:"Create a simple invoice with items, tax and printable output.",
      dice:"Roll a 3D six-sided die with animated motion and rolling sound.",
      "tic-tac-toe":"Play a local two-player Tic Tac Toe game.",
      chess:"Play a complete chess game locally with another person or against an easy or smart computer opponent.",
      "coin-toss":"Flip a virtual coin and track heads and tails.",
      "text-case-converter":"Change text between uppercase, lowercase, title case and other common text formats.",
      "slug-generator":"Turn a title or phrase into a URL-friendly slug.",
      "json-typescript":"Generate TypeScript types from a JSON sample.",
      "yaml-json":"Convert YAML data to JSON.",
      "xml-formatter":"Format XML with indentation so it is easier to read.",
      "css-minifier":"Remove unnecessary whitespace from CSS to make it smaller.",
      "unicode-inspector":"Inspect the Unicode code points and character details in text.",
      "sql-formatter":"Format SQL queries for easier reading.",
      "html-preview":"Preview HTML in an isolated browser preview.",
      "text-diff":"Compare two text blocks and identify their differences.",
      "uuid-validator":"Check whether a value has a valid UUID format.",
      "json-escape":"Escape text for a JSON string or unescape JSON string content.",
      "json-schema":"Generate a JSON Schema from a sample JSON value.",
      "lorem-generator":"Generate Lorem Ipsum placeholder text.",
      "text-reverser":"Reverse text by character or word.",
      "palindrome-checker":"Check whether text reads the same forward and backward.",
      "duplicate-line-remover":"Remove repeated lines from text.",
      "line-sorter":"Sort lines of text into alphabetical order.",
      "reading-time":"Estimate how long text will take to read.",
      "character-frequency":"Count how often each character appears in text.",
      "word-frequency":"Count how often each word appears in text.",
      "study-planner":"Organize subjects into study sessions based on your available time.",
      "exam-countdown":"Calculate how many days remain until an exam.",
      "flashcards":"Create question-and-answer cards and use them to review a subject.",
      "grade-planner":"Work out the marks needed to reach a target grade.",
      "study-break-planner":"Plan focused study periods and breaks.",
      "audio-trim":"Trim an audio clip by setting its start and end times, then download the result as WAV.",
      "audio-merge":"Join two or more audio files in order into a WAV file.",
      "audio-split":"Split an audio file at a chosen time and download both WAV parts.",
      "audio-reverse":"Reverse the samples of an audio file and download the result as WAV.",
      "ringtone-maker":"Create a short ringtone clip with an optional fade-out and download it as WAV.",
      "audio-volume":"Raise or lower the volume of an audio file and download the result as WAV.",
      "audio-fade":"Apply configurable fade-in and fade-out effects to an audio file.",
      "audio-speed":"Change audio playback speed; pitch changes along with speed.",
      "audio-pitch":"Shift audio pitch by semitones; duration changes along with pitch.",
      "audio-noise-removal":"Reduce quiet background noise with a simple noise gate; this is not AI denoising.",
      "audio-silence-removal":"Remove quiet sections that exceed a chosen threshold and duration.",
      "audio-converter":"Convert browser-decodable audio to WAV or supported Opus, with sample-rate and channel options.",
      "audio-compressor":"Compress audio to Opus using browser-supported encoding and a selected bitrate.",
      "voice-recorder":"Record microphone audio in your browser and download the recording.",
      "speech-to-text":"Dictate speech using your browser's built-in speech recognition where available.",
      "vocal-separator":"Separate center-panned vocals from side-panned sound in stereo audio; results vary by mix.",
      "video-trim":"Set a start and end time and export the selected video segment.",
      "video-merge":"Join multiple clips in the order selected, recording them into one browser-supported video file.",
      "video-crop":"Crop video to a custom rectangular area using percentages of the source frame.",
      "video-rotate":"Rotate a video by 90°, 180° or 270° and export it.",
      "video-speed":"Change video playback speed; audio pitch changes with speed.",
      "video-subtitles":"Burn SRT subtitles or a timed subtitle line into a video.",
      "video-music":"Mix a music track with the original video audio and export the result.",
      "video-text":"Add a styled text overlay at the top, center or bottom of a video.",
      "video-logo":"Place an image logo over a video at a selected corner.",
      "video-compressor":"Reduce video dimensions and bitrate using browser-supported recording codecs.",
      "video-converter":"Re-encode video to WebM or MP4 when supported by your browser.",
      "video-to-gif":"Create a short animated GIF at 10 fps, up to 8 seconds.",
      "video-shorts-resize":"Crop video to a vertical 9:16 frame sized for Reels and Shorts.",
      "screen-recorder":"Record a screen or window selected in the browser's screen-sharing prompt.",
      "video-extract-audio":"Record the audio track from a video to a browser-supported audio file.",
      "video-mute":"Export a video without its original audio track.",
      "video-frame-grabber":"Save a PNG still image from the currently selected video frame.",
      "tip-calculator":"Calculate a tip and the total amount each person should pay.",
      "sales-tax":"Calculate sales tax and the final price.",
      "percentage-change":"Calculate the percentage increase or decrease between two values.",
      "split-bill":"Divide a bill among people, with an optional tip.",
      "average-calculator":"Calculate the average (mean) of a list of numbers.",
      "ratio-calculator":"Simplify a ratio or scale it proportionally.",
      "savings-goal":"Estimate regular savings needed to reach a savings target.",
      "pace-calculator":"Calculate running pace, speed or time from a distance.",
      "image-info":"View an image's dimensions, file size and other available details.",
      "image-palette":"Extract a palette of prominent colors from an image.",
      "grayscale-image":"Convert an image to grayscale.",
      "favicon-maker":"Create downloadable favicon images from a source image.",
      "pdf-info":"View a PDF's page count and available document details.",
      "pdf-metadata":"Edit PDF title, author, subject, keywords and creator metadata.",
      "pdf-watermark":"Add a text watermark to selected pages with adjustable placement, size, rotation, opacity and color.",
      "pdf-page-numbers":"Number selected PDF pages with custom styles, then click the page preview to place the numbers.",
      "pdf-reverse-pages":"Reverse the order of pages in a PDF.",
      "quick-notes":"Write and manage private notes.",
      checklist:"Create a to-do checklist and organize tasks.",
      "random-picker":"Choose a random name from a list.",
      "habit-tracker":"Record daily habits and follow your progress over time.",
      "date-countdown":"See how many days remain until a selected date.",
      "business-days":"Count weekdays between two dates.",
      "time-arithmetic":"Add or subtract a duration from a time.",
      "work-hours":"Calculate shift duration after accounting for breaks.",
      "random-number":"Generate a random number within a range you choose.",
      "base-converter":"Convert numbers between binary, decimal, hexadecimal and other bases.",
      "color-contrast":"Check the contrast ratio between two colors for accessibility.",
      "password-checker":"Check a password's strength locally in your browser.",
      "file-size-converter":"Convert a file size between bytes and larger units.",
      "cooking-converter":"Convert common cooking measurements between units.",
      "network-status":"Show whether this browser currently reports an internet connection.",
      "rock-paper-scissors":"Play Rock Paper Scissors against a random computer choice.",
      "memory-match":"Find matching pairs by turning over cards.",
      "playing-card":"Draw random playing cards from a virtual deck.",
      "reaction-test":"Measure how quickly you respond when the signal appears.",
      "higher-lower":"Guess whether the next number will be higher or lower.",
    };
    if(map[id]) return map[id];
    const tool = KE.getTool(id);
    return tool
      ? `${tool.name} helps with ${tool.kw.replace(/\s+/g, ", ")}.`
      : "Use the controls below and follow the on-screen instructions.";
  }

  function renderAbout(container){
    container.appendChild(KE.Utils.el("div", { class:"page-head" }, [
      KE.Utils.el("h1", {}, "About ToolNest"),
    ]));
    const card = KE.Utils.el("div", { class:"card" });
    card.innerHTML = `
      <div style="display:flex;align-items:center;gap:14px;margin-bottom:18px;">
        <div class="ke-mark" style="--size:52px;"><img src="assets/toolnest-inside-logo.png" alt="" /></div>
        <div>
          <div style="font-size:18px;font-weight:800;">ToolNest</div>
          <div style="color:var(--text-3);font-size:13px;">Your everyday digital toolbox.</div>
        </div>
      </div>
      <p style="color:var(--text-2);font-size:14px;line-height:1.7;max-width:64ch;">
        ToolNest is an all-in-one utility platform designed to bring everyday digital tools into one simple, fast, and beautifully organized space.
      </p>
      <p style="color:var(--text-2);font-size:14px;line-height:1.7;max-width:64ch;margin-top:14px;">
        From student utilities and developer tools to image, productivity, and everyday utilities, ToolNest helps you get things done without jumping between multiple websites or applications.
      </p>
      <p style="color:var(--text-2);font-size:14px;line-height:1.7;max-width:64ch;margin-top:14px;">
        Built around a warm papercut interface, ToolNest combines simplicity, speed, and a polished visual experience while keeping every tool easy to access.
      </p>
      <p style="color:var(--cyan);font-size:15px;font-weight:700;margin-top:22px;">One place. Many tools. Zero clutter.</p>`;
    container.appendChild(card);
    if(window.KE && window.KE.MobilePromo){
      window.KE.MobilePromo.mountAbout(container);
    }
    const reminders = KE.Utils.el("div");
    container.appendChild(reminders);
    KE.Reminders.mountSettings(reminders);
    const updateCard = KE.Utils.el("section", { class:"card pwa-about-updates" }, [
      KE.Utils.el("h3", {}, "App updates"),
      KE.Utils.el("p", { class:"helper-text" }, "ToolNest checks for new versions automatically. Update controls appear here when an update is ready."),
    ]);
    const updateSlot = KE.Utils.el("div", { class:"pwa-update-slot" });
    updateCard.appendChild(updateSlot);
    container.appendChild(updateCard);
    if(KE.PwaUpdates) KE.PwaUpdates.mount(updateSlot);
    container.appendChild(KE.Utils.el("p", {
      style:"margin:22px 0 6px;text-align:center;font-size:11px;color:var(--muted-gray, #8C877E);letter-spacing:.03em;",
    }, "develop & designed by K4RTH!K"));
  }

  function renderNotFound(container, route){
    container.appendChild(KE.Utils.el("div", { class:"empty-state" }, `"${KE.Utils.escapeHtml(route)}" isn't a page in ToolNest. Use the search (Ctrl+K) to find a tool.`));
  }

  return { init, navigate, currentRoute, render };
})();
