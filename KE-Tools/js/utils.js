/* ============================================
   KE Tools — utils.js
   Generic helpers shared across every tool.
   ============================================ */
window.KE = window.KE || {};

KE.Utils = (function(){

  function escapeHtml(str){
    return String(str)
      .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
      .replace(/"/g,"&quot;").replace(/'/g,"&#039;");
  }

  function formatBytes(bytes, decimals = 2){
    if(bytes === 0) return "0 Bytes";
    if(bytes === undefined || bytes === null || isNaN(bytes)) return "—";
    const k = 1024;
    const sizes = ["Bytes","KB","MB","GB","TB"];
    const i = Math.floor(Math.log(Math.abs(bytes)) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(decimals)) + " " + sizes[i];
  }

  function debounce(fn, wait = 200){
    let t;
    return function(...args){
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  function pad(n, len = 2){
    return String(n).padStart(len, "0");
  }

  function uid(){
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function copyToClipboard(text){
    return new Promise((resolve, reject) => {
      if(navigator.clipboard && window.isSecureContext){
        navigator.clipboard.writeText(text).then(resolve).catch(() => fallback());
      } else {
        fallback();
      }
      function fallback(){
        try{
          const ta = document.createElement("textarea");
          ta.value = text;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.focus(); ta.select();
          document.execCommand("copy");
          document.body.removeChild(ta);
          resolve();
        }catch(e){ reject(e); }
      }
    });
  }

  function downloadText(filename, text, mime = "text/plain"){
    const blob = new Blob([text], { type: mime });
    downloadBlob(filename, blob, {preview:false});
  }

  function mediaPreviewKind(filename, blob){
    const mime = String(blob && blob.type || "").split(";")[0].toLowerCase();
    if(mime === "application/pdf") return "pdf";
    if(mime.startsWith("image/")) return "image";
    if(mime.startsWith("audio/")) return "audio";
    if(mime.startsWith("video/")) return "video";
    const extension = String(filename || "").toLowerCase().split(".").pop();
    if(extension === "pdf") return "pdf";
    if(["png","jpg","jpeg","webp","gif","svg","bmp","avif"].includes(extension)) return "image";
    if(["wav","mp3","ogg","opus","m4a","aac","flac","weba"].includes(extension)) return "audio";
    if(["mp4","webm","mov","m4v","ogv","avi","mkv"].includes(extension)) return "video";
    return null;
  }

  function saveBlob(filename, blob){
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function previewBlob(filename, blob, kind){
    const url = URL.createObjectURL(blob);
    const dialog = document.createElement("dialog");
    dialog.className = "media-preview-dialog";
    dialog.setAttribute("aria-labelledby", "media-preview-title");

    const layout = document.createElement("div");
    layout.className = "media-preview-layout";
    const header = document.createElement("header");
    header.className = "media-preview-header";
    const heading = document.createElement("h2");
    heading.id = "media-preview-title";
    heading.textContent = "Preview before download";
    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "btn btn-secondary";
    closeButton.textContent = "Close";
    closeButton.setAttribute("aria-label", "Close media preview");
    header.append(heading, closeButton);

    const stage = document.createElement("div");
    stage.className = "media-preview-stage";
    let media;
    if(kind === "pdf"){
      media = document.createElement("iframe");
      media.title = `Preview of ${filename}`;
      media.src = url;
      const openLink = document.createElement("a");
      openLink.href = url;
      openLink.target = "_blank";
      openLink.rel = "noopener";
      openLink.className = "media-preview-open";
      openLink.textContent = "Open PDF preview in a new tab";
      stage.append(media, openLink);
    }else if(kind === "image"){
      media = document.createElement("img");
      media.alt = `Preview of ${filename}`;
      media.src = url;
      stage.appendChild(media);
    }else if(kind === "audio"){
      media = document.createElement("audio");
      media.controls = true;
      media.preload = "metadata";
      media.src = url;
      stage.appendChild(media);
    }else{
      media = document.createElement("video");
      media.controls = true;
      media.playsInline = true;
      media.preload = "metadata";
      media.src = url;
      stage.appendChild(media);
    }

    const details = document.createElement("div");
    details.className = "media-preview-details";
    details.textContent = `${filename} · ${formatBytes(blob.size)}`;
    const actions = document.createElement("footer");
    actions.className = "media-preview-actions";
    const downloadButton = document.createElement("button");
    downloadButton.type = "button";
    downloadButton.className = "btn btn-accent";
    downloadButton.textContent = "Download file";
    actions.append(details, downloadButton);
    layout.append(header, stage, actions);
    dialog.appendChild(layout);

    let released = false;
    function releasePreview(){
      if(released) return;
      released = true;
      if(kind === "audio" || kind === "video") media.pause();
      URL.revokeObjectURL(url);
      dialog.remove();
    }
    function closePreview(){
      if(typeof dialog.close === "function") dialog.close();
      else{
        dialog.removeAttribute("open");
        releasePreview();
      }
    }
    closeButton.addEventListener("click", closePreview);
    downloadButton.addEventListener("click", () => {
      saveBlob(filename, blob);
      closePreview();
    });
    dialog.addEventListener("close", releasePreview, {once:true});
    document.body.appendChild(dialog);
    if(typeof dialog.showModal === "function") dialog.showModal();
    else{
      dialog.classList.add("media-preview-dialog-fallback");
      dialog.setAttribute("open", "");
    }
    downloadButton.focus();
  }

  function downloadBlob(filename, blob, options){
    const kind = options && options.preview === false ? null : mediaPreviewKind(filename, blob);
    if(kind) previewBlob(filename, blob, kind);
    else saveBlob(filename, blob);
  }

  function readFileAsText(file){
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.readAsText(file);
    });
  }

  function readFileAsDataURL(file){
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.readAsDataURL(file);
    });
  }

  function readFileAsArrayBuffer(file){
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.readAsArrayBuffer(file);
    });
  }

  function loadImage(src){
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not load image."));
      img.src = src;
    });
  }

  function el(tag, attrs = {}, children = []){
    const node = document.createElement(tag);
    for(const k in attrs){
      if(k === "class") node.className = attrs[k];
      else if(k === "html") node.innerHTML = attrs[k];
      else if(k.startsWith("on") && typeof attrs[k] === "function") node.addEventListener(k.slice(2), attrs[k]);
      else node.setAttribute(k, attrs[k]);
    }
    (Array.isArray(children) ? children : [children]).forEach(c => {
      if(c === null || c === undefined) return;
      node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return node;
  }

  function toast(message, type = "info", timeout = 3200){
    let stack = document.getElementById("toast-stack");
    if(!stack){
      stack = document.createElement("div");
      stack.id = "toast-stack";
      stack.className = "toast-stack";
      document.body.appendChild(stack);
    }
    const icon = type === "success" ? "✓" : type === "error" ? "✕" : "ℹ";
    const t = document.createElement("div");
    t.className = "toast " + type;
    t.innerHTML = `<span>${icon}</span><span>${escapeHtml(message)}</span>`;
    stack.appendChild(t);
    setTimeout(() => { t.remove(); }, timeout);
  }

  function clamp(n, min, max){ return Math.min(max, Math.max(min, n)); }

  function isValidNumber(v){
    return v !== "" && v !== null && v !== undefined && !isNaN(Number(v));
  }

  // Parses a page-range string like "1,3,5-7" into a 0-indexed, de-duplicated,
  // sorted array of page indices. `pageCount` is used to validate bounds.
  function parsePageRange(str, pageCount){
    if(!str || !str.trim()) throw new Error("Enter a page range, e.g. 1,3,5-7");
    if(!Number.isInteger(pageCount) || pageCount < 1){
      throw new Error("The PDF has no pages.");
    }
    const indices = new Set();
    const parts = str.split(",").map(p => p.trim()).filter(Boolean);
    for(const part of parts){
      const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(part);
      if(rangeMatch){
        let [a,b] = [Number(rangeMatch[1]), Number(rangeMatch[2])];
        if(a > b) [a,b] = [b,a];
        if(a < 1 || b > pageCount) throw new Error(`Page ${a < 1 ? a : b} is out of range (this PDF has ${pageCount} pages).`);
        if(b - a + 1 > pageCount) throw new Error(`Page range exceeds this PDF's ${pageCount} pages.`);
        for(let i=a;i<=b;i++) indices.add(i);
      } else if(/^\d+$/.test(part)){
        indices.add(Number(part));
      } else {
        throw new Error(`"${part}" isn't a valid page number or range.`);
      }
    }
    const sorted = [...indices].sort((a,b) => a-b);
    for(const n of sorted){
      if(n < 1 || n > pageCount) throw new Error(`Page ${n} is out of range (this PDF has ${pageCount} pages).`);
    }
    return sorted.map(n => n - 1);
  }

  // Renders every page of a PDF (given as ArrayBuffer) to small canvases using
  // PDF.js. Returns an array of { pageNum, canvas }. Requires pdfjsLib (CDN).
  async function renderPdfThumbnails(arrayBuffer, targetWidth = 130){
    if(typeof pdfjsLib === "undefined") throw new Error("PDF rendering library failed to load. Check your internet connection.");
    if(!pdfjsLib.GlobalWorkerOptions.workerSrc){
      pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    }
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise;
    const thumbs = [];
    for(let i = 1; i <= pdf.numPages; i++){
      const page = await pdf.getPage(i);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = targetWidth / baseViewport.width;
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width; canvas.height = viewport.height;
      await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
      thumbs.push({ pageNum: i, canvas });
    }
    return thumbs;
  }

  return {
    escapeHtml, formatBytes, debounce, pad, uid, copyToClipboard,
    downloadText, downloadBlob, readFileAsText, readFileAsDataURL,
    readFileAsArrayBuffer, loadImage, el, toast, clamp, isValidNumber,
    parsePageRange, renderPdfThumbnails, mediaPreviewKind
  };
})();
