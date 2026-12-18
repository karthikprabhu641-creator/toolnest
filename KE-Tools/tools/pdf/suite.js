/* Browser-local PDF editing, authoring, OCR, and export tools. */
window.KE = window.KE || {};

(function(){
  const U = KE.Utils;
  const PAGE_SIZES = {
    a4:[595.28, 841.89],
    letter:[612, 792],
  };

  function getPdfLib(){
    if(!window.PDFLib) throw new Error("The PDF editing library failed to load. Connect to the internet and retry.");
    return window.PDFLib;
  }

  function getPdfJs(){
    if(!window.pdfjsLib) throw new Error("The PDF rendering library failed to load. Connect to the internet and retry.");
    if(!window.pdfjsLib.GlobalWorkerOptions.workerSrc){
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    }
    return window.pdfjsLib;
  }

  function getPdfMake(){
    if(!window.pdfMake || typeof window.pdfMake.createPdf !== "function"){
      throw new Error("The PDF writing library failed to load. Connect to the internet and retry.");
    }
    return window.pdfMake;
  }

  async function loadPdfJs(bytes){
    const pdfjs = getPdfJs();
    const data = bytes instanceof Uint8Array ? bytes.slice() : new Uint8Array(bytes.slice(0));
    return pdfjs.getDocument({data}).promise;
  }

  async function renderPdfPages(file, scale, onPage, shouldCancel){
    const bytes = await file.arrayBuffer();
    const pdf = await loadPdfJs(bytes);
    for(let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++){
      if(shouldCancel && shouldCancel()) break;
      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({scale});
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext("2d", {willReadFrequently:true});
      if(!context) throw new Error("Canvas rendering is unavailable in this browser.");
      await page.render({canvasContext:context, viewport}).promise;
      await onPage({
        pageNumber,
        pageCount:pdf.numPages,
        width:viewport.width / scale,
        height:viewport.height / scale,
        canvas,
      });
      canvas.width = 0;
      canvas.height = 0;
    }
    return pdf.numPages;
  }

  function canvasJpeg(canvas, quality){
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if(blob) resolve(blob);
        else reject(new Error("Could not encode the PDF page image."));
      }, "image/jpeg", quality);
    });
  }

  function showDownload(status, filename, blob, detail){
    status.replaceChildren();
    const panel = U.el("div", {class:"result-panel"});
    const detailText = U.el("div", {class:"helper-text"}, detail);
    const filenameField = U.createFilenameField(filename);
    const previewButton = U.el("button", {type:"button", class:"btn btn-accent"}, `Preview & download ${filename}`);
    const shareButton = U.createShareButton(filename, blob, null, filenameField.getFilename);
    filenameField.input.addEventListener("input", () => {
      const outputFilename = filenameField.getFilename();
      previewButton.textContent = `Preview & download ${outputFilename || "PDF"}`;
      detailText.textContent = outputFilename ? detail.split(filename).join(outputFilename) : detail;
      shareButton.setAttribute("aria-label", `Share ${outputFilename || filename}`);
    });
    previewButton.addEventListener("click", () => {
      const outputFilename = filenameField.getFilename();
      if(!outputFilename){
        U.toast("Enter a file name before previewing or downloading.", "error");
        filenameField.input.focus();
        return;
      }
      U.downloadBlob(outputFilename, blob, {hideShare:true});
    });
    panel.append(
      detailText,
      filenameField.element,
      U.el("div", {class:"btn-row"}, [
        previewButton,
        shareButton,
      ])
    );
    status.appendChild(panel);
  }

  function parseHexColor(hex, pdf){
    const value = /^#?([0-9a-f]{6})$/i.exec(hex);
    if(!value) return pdf.rgb(0, 0, 0);
    const number = parseInt(value[1], 16);
    return pdf.rgb(((number >> 16) & 255) / 255, ((number >> 8) & 255) / 255, (number & 255) / 255);
  }

  function pointerToPagePoint(x, y, canvasWidth, canvasHeight, pageWidth, pageHeight){
    return {
      x:x * pageWidth / canvasWidth,
      y:pageHeight - y * pageHeight / canvasHeight,
    };
  }

  function makeShapeAnnotation(type, start, end, color, strokeWidth){
    if(!start || !end || !["rectangle", "ellipse", "arrow", "whiteout"].includes(type) ||
      ![start.x, start.y, end.x, end.y, strokeWidth].every(Number.isFinite) || strokeWidth <= 0){
      throw new Error("Choose a valid shape and stroke width.");
    }
    if(type === "arrow"){
      return {type, x1:start.x, y1:start.y, x2:end.x, y2:end.y, color, strokeWidth};
    }
    return {
      type,
      x:Math.min(start.x, end.x),
      y:Math.min(start.y, end.y),
      width:Math.abs(end.x - start.x),
      height:Math.abs(end.y - start.y),
      color,
      strokeWidth,
    };
  }

  function validatePassword(password, confirmation){
    if(typeof password !== "string" || password.length < 8){
      throw new Error("Use a password with at least 8 characters.");
    }
    if(password !== confirmation) throw new Error("The passwords do not match.");
    return password;
  }

  function buildProtectedDefinition(images, width, height, password){
    return {
      userPassword:password,
      version:"1.7",
      pageSize:{width, height},
      pageMargins:[0, 0, 0, 0],
      defaultStyle:{font:"Roboto"},
      content:images.map((image, index) => ({
        image,
        fit:[width, height],
        alignment:"center",
        pageBreak:index < images.length - 1 ? "after" : undefined,
      })),
    };
  }

  function getScannerCanvasSize(width, height, rotation){
    if(!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0 ||
      ![0, 90, 180, 270].includes(rotation)){
      throw new Error("Choose a valid scanned image size and rotation.");
    }
    return rotation === 90 || rotation === 270
      ? {width:height, height:width}
      : {width, height};
  }

  KE.PdfCore = {pointerToPagePoint, makeShapeAnnotation, validatePassword, buildProtectedDefinition, getScannerCanvasSize};

  function registerEditor(){
    KE.registerTool("pdf-editor", function(container){
      container.innerHTML = `
        
        <div class="form-group"><label for="pdf-editor-file">Choose a PDF</label><input id="pdf-editor-file" type="file" accept="application/pdf"></div>
        <div class="pdf-editor-toolbar">
          <div class="form-group"><label for="pdf-editor-mode">Edit tool</label><select id="pdf-editor-mode">
            <option value="select">Select page</option><option value="text">Add text</option>
            <option value="highlight">Highlight</option><option value="draw">Draw</option>
            <option value="signature">Draw signature</option><option value="image">Place image</option>
            <option value="rectangle">Rectangle</option><option value="ellipse">Ellipse</option>
            <option value="arrow">Arrow</option><option value="whiteout">Cover area (not secure redaction)</option>
          </select></div>
          <div class="form-group"><label for="pdf-editor-text">Text to add</label><input id="pdf-editor-text" type="text" maxlength="160" placeholder="Enter text"></div>
          <div class="form-group"><label for="pdf-editor-size">Text size</label><input id="pdf-editor-size" type="number" min="6" max="96" value="18"></div>
          <div class="form-group"><label for="pdf-editor-stroke">Shape line width</label><input id="pdf-editor-stroke" type="number" min="1" max="20" value="3"></div>
          <div class="form-group"><label for="pdf-editor-color">Mark color</label><input id="pdf-editor-color" type="color" value="#202020"></div>
          <div class="form-group"><label for="pdf-editor-image">Image / signature image (PNG or JPG)</label><input id="pdf-editor-image" type="file" accept="image/png,image/jpeg"></div>
        </div>
        <div class="helper-text" id="pdf-editor-hint">Upload a PDF, choose a page and tool, then click or drag on the preview. Use the arrows to reorder pages. Whiteout only covers content visually; it does not securely remove underlying text or data. A drawn signature is a visual mark, not a cryptographic certificate.</div>
        <div class="pdf-editor-layout">
          <div class="pdf-editor-pages" id="pdf-editor-pages"></div>
          <div class="pdf-editor-workspace">
            <div class="pdf-editor-preview" id="pdf-editor-preview"><canvas id="pdf-editor-base"></canvas><canvas id="pdf-editor-overlay"></canvas></div>
            <div class="btn-row"><button type="button" class="btn btn-secondary" id="pdf-editor-undo" disabled>Undo last mark</button><button type="button" class="btn btn-accent" id="pdf-editor-export" disabled>Export edited PDF</button></div>
          </div>
        </div>
        <div id="pdf-editor-status" aria-live="polite"></div>`;

      const input = container.querySelector("#pdf-editor-file");
      const modeInput = container.querySelector("#pdf-editor-mode");
      const textInput = container.querySelector("#pdf-editor-text");
      const sizeInput = container.querySelector("#pdf-editor-size");
      const strokeInput = container.querySelector("#pdf-editor-stroke");
      const colorInput = container.querySelector("#pdf-editor-color");
      const imageInput = container.querySelector("#pdf-editor-image");
      const pagesBox = container.querySelector("#pdf-editor-pages");
      const base = container.querySelector("#pdf-editor-base");
      const overlay = container.querySelector("#pdf-editor-overlay");
      const exportButton = container.querySelector("#pdf-editor-export");
      const undoButton = container.querySelector("#pdf-editor-undo");
      const status = container.querySelector("#pdf-editor-status");
      const hint = container.querySelector("#pdf-editor-hint");
      let pdfView = null, pdfBytes = null, entries = [], selectedIndex = -1;
      let selectedImage = null, dragging = false, dragStart = null, currentStroke = null;
      let pageWidth = 0, pageHeight = 0;
      function updateUndoButton(){
        undoButton.disabled = selectedIndex < 0 || !entries[selectedIndex] || !entries[selectedIndex].annotations.length;
      }

      undoButton.addEventListener("click", () => {
        const entry = entries[selectedIndex];
        if(!entry || !entry.annotations.length) return;
        entry.annotations.pop();
        updateUndoButton();
        renderSelectedPage();
      });

      modeInput.addEventListener("change", () => {
        if(modeInput.value === "highlight") colorInput.value = "#ffe66d";
        else if(colorInput.value.toLowerCase() === "#ffe66d") colorInput.value = "#202020";
      });

      async function renderPageList(){
        pagesBox.replaceChildren();
        for(let index = 0; index < entries.length; index++){
          const entry = entries[index];
          const card = U.el("div", {class:`pdf-editor-page${index === selectedIndex ? " selected" : ""}`});
          const select = U.el("button", {type:"button", class:"pdf-editor-page-select"});
          const thumb = document.createElement("canvas");
          const pdfPage = await pdfView.getPage(entry.originalIndex + 1);
          const pageViewport = pdfPage.getViewport({scale:Math.min(0.2, 110 / pdfPage.getViewport({scale:1, rotation:0}).width), rotation:0});
          thumb.width = Math.ceil(pageViewport.width);
          thumb.height = Math.ceil(pageViewport.height);
          await pdfPage.render({canvasContext:thumb.getContext("2d"), viewport:pageViewport}).promise;
          select.append(thumb, U.el("span", {}, `Page ${index + 1}`));
          select.addEventListener("click", () => {
            selectedIndex = index;
            renderPageList();
            renderSelectedPage();
          });
          const controls = U.el("div", {class:"pdf-editor-page-controls"});
          const up = U.el("button", {type:"button", class:"btn btn-sm", title:"Move page up"}, "↑");
          const down = U.el("button", {type:"button", class:"btn btn-sm", title:"Move page down"}, "↓");
          const remove = U.el("button", {type:"button", class:"btn btn-sm", title:"Delete page"}, "×");
          up.disabled = index === 0;
          down.disabled = index === entries.length - 1;
          up.addEventListener("click", () => movePage(index, index - 1));
          down.addEventListener("click", () => movePage(index, index + 1));
          remove.addEventListener("click", () => deletePage(index));
          controls.append(up, down, remove);
          card.append(select, controls);
          pagesBox.appendChild(card);
        }
      }

      function movePage(from, to){
        if(to < 0 || to >= entries.length) return;
        const [page] = entries.splice(from, 1);
        entries.splice(to, 0, page);
        selectedIndex = to;
        renderPageList();
        renderSelectedPage();
      }

      function deletePage(index){
        if(entries.length <= 1){
          U.toast("Keep at least one page in the exported PDF.", "error");
          return;
        }
        entries.splice(index, 1);
        if(selectedIndex >= entries.length) selectedIndex = entries.length - 1;
        else if(index < selectedIndex) selectedIndex--;
        renderPageList();
        renderSelectedPage();
      }

      function paintAnnotation(context, annotation, scaleX, scaleY, canvasHeight){
        if(annotation.type === "text" || annotation.type === "signature-text"){
          context.save();
          context.fillStyle = annotation.color;
          context.font = `${annotation.type === "signature-text" ? "italic " : ""}${annotation.size * scaleX}px sans-serif`;
          context.fillText(annotation.text, annotation.x * scaleX, canvasHeight - annotation.y * scaleY);
          context.restore();
        }else if(annotation.type === "highlight"){
          context.save();
          context.fillStyle = annotation.color;
          context.globalAlpha = 0.32;
          context.fillRect(annotation.x * scaleX, canvasHeight - (annotation.y + annotation.height) * scaleY,
            annotation.width * scaleX, annotation.height * scaleY);
          context.restore();
        }else if(annotation.type === "image" && annotation.image){
          const width = annotation.width * scaleX, height = annotation.height * scaleY;
          context.drawImage(annotation.image, annotation.x * scaleX - width / 2,
            canvasHeight - annotation.y * scaleY - height / 2, width, height);
        }else if(annotation.type === "draw" || annotation.type === "signature"){
          if(!annotation.points.length) return;
          context.save();
          context.strokeStyle = annotation.color;
          context.lineWidth = annotation.thickness * scaleX;
          context.lineCap = "round";
          context.lineJoin = "round";
          context.beginPath();
          annotation.points.forEach((point, index) => {
            const x = point.x * scaleX, y = canvasHeight - point.y * scaleY;
            if(index === 0) context.moveTo(x, y);
            else context.lineTo(x, y);
          });
          if(annotation.points.length === 1){
            const point = annotation.points[0];
            context.arc(point.x * scaleX, canvasHeight - point.y * scaleY, Math.max(1, context.lineWidth / 2), 0, Math.PI * 2);
            context.fillStyle = annotation.color;
            context.fill();
          }else context.stroke();
          context.restore();
        }else if(["rectangle", "ellipse", "arrow", "whiteout"].includes(annotation.type)){
          context.save();
          context.strokeStyle = annotation.color;
          context.lineWidth = annotation.strokeWidth * scaleX;
          if(annotation.type === "whiteout"){
            context.fillStyle = "#ffffff";
            context.fillRect(annotation.x * scaleX, canvasHeight - (annotation.y + annotation.height) * scaleY,
              annotation.width * scaleX, annotation.height * scaleY);
          }else if(annotation.type === "rectangle"){
            context.strokeRect(annotation.x * scaleX, canvasHeight - (annotation.y + annotation.height) * scaleY,
              annotation.width * scaleX, annotation.height * scaleY);
          }else if(annotation.type === "ellipse"){
            context.beginPath();
            context.ellipse(
              (annotation.x + annotation.width / 2) * scaleX,
              canvasHeight - (annotation.y + annotation.height / 2) * scaleY,
              annotation.width * scaleX / 2,
              annotation.height * scaleY / 2,
              0, 0, Math.PI * 2
            );
            context.stroke();
          }else{
            const startX = annotation.x1 * scaleX, startY = canvasHeight - annotation.y1 * scaleY;
            const endX = annotation.x2 * scaleX, endY = canvasHeight - annotation.y2 * scaleY;
            const angle = Math.atan2(endY - startY, endX - startX);
            const headLength = Math.max(8, annotation.strokeWidth * scaleX * 3);
            context.beginPath();
            context.moveTo(startX, startY);
            context.lineTo(endX, endY);
            context.lineTo(endX - headLength * Math.cos(angle - Math.PI / 6),
              endY - headLength * Math.sin(angle - Math.PI / 6));
            context.moveTo(endX, endY);
            context.lineTo(endX - headLength * Math.cos(angle + Math.PI / 6),
              endY - headLength * Math.sin(angle + Math.PI / 6));
            context.stroke();
          }
          context.restore();
        }
      }

      async function renderSelectedPage(){
        overlay.width = overlay.height = base.width = base.height = 0;
        if(!pdfView || selectedIndex < 0 || !entries[selectedIndex]) return;
        const entry = entries[selectedIndex];
        const page = await pdfView.getPage(entry.originalIndex + 1);
        const pageSize = page.getViewport({scale:1, rotation:0});
        pageWidth = pageSize.width;
        pageHeight = pageSize.height;
        const scale = Math.min(1.35, 900 / pageWidth);
        const viewport = page.getViewport({scale, rotation:0});
        base.width = overlay.width = Math.ceil(viewport.width);
        base.height = overlay.height = Math.ceil(viewport.height);
        const context = base.getContext("2d");
        await page.render({canvasContext:context, viewport}).promise;
        const overlayContext = overlay.getContext("2d");
        const scaleX = base.width / pageWidth, scaleY = base.height / pageHeight;
        entry.annotations.forEach(annotation => paintAnnotation(overlayContext, annotation, scaleX, scaleY, overlay.height));
        updateUndoButton();
      }

      input.addEventListener("change", async () => {
        const file = input.files[0];
        if(!file) return;
        status.textContent = "Loading PDF pages…";
        pagesBox.replaceChildren();
        try{
          pdfBytes = await file.arrayBuffer();
          pdfView = await loadPdfJs(pdfBytes);
          const source = await getPdfLib().PDFDocument.load(pdfBytes);
          if(!source.getPageCount()) throw new Error("This PDF has no pages.");
          entries = Array.from({length:source.getPageCount()}, (_, originalIndex) => ({originalIndex, annotations:[]}));
          selectedIndex = 0;
          exportButton.disabled = false;
          await renderPageList();
          await renderSelectedPage();
          status.textContent = `${entries.length} page(s) loaded.`;
        }catch(error){
          pdfView = null;
          entries = [];
          selectedIndex = -1;
          exportButton.disabled = true;
          status.textContent = error.message || "Could not open this PDF.";
          U.toast(status.textContent, "error");
        }
      });

      imageInput.addEventListener("change", async () => {
        const file = imageInput.files[0];
        if(!file) return;
        if(!["image/png", "image/jpeg"].includes(file.type)){
          selectedImage = null;
          U.toast("Choose a PNG or JPEG image.", "error");
          return;
        }
        try{
          const dataUrl = await U.readFileAsDataURL(file);
          const image = await U.loadImage(dataUrl);
          selectedImage = {file, image};
          modeInput.value = "image";
          hint.textContent = "Click on the page preview to place the selected image.";
        }catch(error){
          selectedImage = null;
          U.toast(error.message || "Could not load that image.", "error");
        }
      });

      function pointFromEvent(event){
        const bounds = overlay.getBoundingClientRect();
        const px = (event.clientX - bounds.left) * overlay.width / bounds.width;
        const py = (event.clientY - bounds.top) * overlay.height / bounds.height;
        const point = pointerToPagePoint(px, py, overlay.width, overlay.height, pageWidth, pageHeight);
        return {x:point.x, y:point.y, px, py};
      }

      overlay.addEventListener("pointerdown", event => {
        if(selectedIndex < 0 || !overlay.width) return;
        const mode = modeInput.value;
        if(mode === "select") return;
        event.preventDefault();
        const point = pointFromEvent(event);
        const entry = entries[selectedIndex];
        if(mode === "text"){
          const text = textInput.value.trim();
          const size = Number(sizeInput.value);
          if(!text){ U.toast("Enter the text to add first.", "error"); return; }
          if(!Number.isFinite(size) || size < 6 || size > 96){ U.toast("Text size must be from 6 to 96 points.", "error"); return; }
          entry.annotations.push({type:"text", text, x:point.x, y:point.y, size, color:colorInput.value});
          renderSelectedPage();
          return;
        }
        if(mode === "image"){
          if(!selectedImage){ U.toast("Choose a PNG or JPEG image first.", "error"); return; }
          const scale = Math.min(
            120 / selectedImage.image.naturalWidth,
            pageWidth * 0.4 / selectedImage.image.naturalWidth,
            pageHeight * 0.4 / selectedImage.image.naturalHeight,
          );
          const width = selectedImage.image.naturalWidth * scale;
          const height = selectedImage.image.naturalHeight * scale;
          entry.annotations.push({
            type:"image",
            x:U.clamp(point.x, width / 2, pageWidth - width / 2),
            y:U.clamp(point.y, height / 2, pageHeight - height / 2),
            width, height, image:selectedImage.image, file:selectedImage.file,
          });
          renderSelectedPage();
          return;
        }
        if(["rectangle", "ellipse", "arrow", "whiteout"].includes(mode)){
          const strokeWidth = Number(strokeInput.value);
          if(!Number.isFinite(strokeWidth) || strokeWidth < 1 || strokeWidth > 20){
            U.toast("Shape line width must be from 1 to 20 points.", "error");
            return;
          }
        }
        dragging = true;
        overlay.setPointerCapture(event.pointerId);
        dragStart = point;
        if(mode === "draw" || mode === "signature"){
          currentStroke = {type:mode, color:colorInput.value, thickness:mode === "signature" ? 2.5 : 1.8, points:[{x:point.x, y:point.y}]};
        }
      });

      overlay.addEventListener("pointermove", event => {
        if(!dragging || selectedIndex < 0) return;
        const point = pointFromEvent(event);
        const context = overlay.getContext("2d");
        context.clearRect(0, 0, overlay.width, overlay.height);
        const entry = entries[selectedIndex];
        const scaleX = overlay.width / pageWidth, scaleY = overlay.height / pageHeight;
        entry.annotations.forEach(annotation => paintAnnotation(context, annotation, scaleX, scaleY, overlay.height));
        if(currentStroke){
          currentStroke.points.push({x:point.x, y:point.y});
          paintAnnotation(context, currentStroke, scaleX, scaleY, overlay.height);
        }else if(modeInput.value === "highlight"){
          const x = Math.min(dragStart.px, point.px), y = Math.min(dragStart.py, point.py);
          context.save();
          context.fillStyle = colorInput.value;
          context.globalAlpha = 0.32;
          context.fillRect(x, y, Math.abs(point.px - dragStart.px), Math.abs(point.py - dragStart.py));
          context.restore();
        }else if(["rectangle", "ellipse", "arrow", "whiteout"].includes(modeInput.value)){
          const preview = makeShapeAnnotation(modeInput.value, dragStart, point, colorInput.value, Number(strokeInput.value));
          paintAnnotation(context, preview, scaleX, scaleY, overlay.height);
        }
      });

      function finishPointer(event){
        if(!dragging || selectedIndex < 0) return;
        dragging = false;
        const point = pointFromEvent(event);
        const entry = entries[selectedIndex];
        if(currentStroke && currentStroke.points.length){
          entry.annotations.push(currentStroke);
        }else if(modeInput.value === "highlight"){
          const left = Math.min(dragStart.px, point.px), top = Math.min(dragStart.py, point.py);
          const width = Math.abs(point.px - dragStart.px), height = Math.abs(point.py - dragStart.py);
          if(width > 2 && height > 2){
            const topLeft = pointerToPagePoint(left, top, overlay.width, overlay.height, pageWidth, pageHeight);
            entry.annotations.push({
              type:"highlight", x:topLeft.x, y:topLeft.y - height * pageHeight / overlay.height,
              width:width * pageWidth / overlay.width, height:height * pageHeight / overlay.height,
              color:colorInput.value,
            });
          }
        }else if(["rectangle", "ellipse", "arrow", "whiteout"].includes(modeInput.value)){
          const width = Math.abs(point.px - dragStart.px), height = Math.abs(point.py - dragStart.py);
          if(Math.hypot(width, height) > 2){
            entry.annotations.push(makeShapeAnnotation(
              modeInput.value, dragStart, point, colorInput.value, Number(strokeInput.value)
            ));
          }
        }
        dragStart = null;
        currentStroke = null;
        renderSelectedPage();
      }
      overlay.addEventListener("pointerup", finishPointer);
      overlay.addEventListener("pointercancel", finishPointer);

      exportButton.addEventListener("click", async () => {
        if(!pdfBytes || entries.length === 0) return;
        exportButton.disabled = true;
        status.textContent = "Applying edits and exporting…";
        try{
          const pdf = getPdfLib();
          const source = await pdf.PDFDocument.load(pdfBytes);
          const regularFont = await source.embedFont(pdf.StandardFonts.Helvetica);
          const signatureFont = await source.embedFont(pdf.StandardFonts.HelveticaOblique);
          const embeddedImages = new Map();
          for(const entry of entries){
            const page = source.getPages()[entry.originalIndex];
            const {height} = page.getSize();
            for(const annotation of entry.annotations){
              if(annotation.type === "text"){
                page.drawText(annotation.text, {
                  x:annotation.x, y:annotation.y, size:annotation.size,
                  font:regularFont, color:parseHexColor(annotation.color, pdf),
                });
              }else if(annotation.type === "highlight"){
                page.drawRectangle({
                  x:annotation.x, y:annotation.y, width:annotation.width, height:annotation.height,
                  color:parseHexColor(annotation.color, pdf), opacity:0.32,
                });
              }else if(annotation.type === "whiteout"){
                page.drawRectangle({
                  x:annotation.x, y:annotation.y, width:annotation.width, height:annotation.height,
                  color:pdf.rgb(1, 1, 1), opacity:1,
                });
              }else if(annotation.type === "rectangle"){
                page.drawRectangle({
                  x:annotation.x, y:annotation.y, width:annotation.width, height:annotation.height,
                  borderColor:parseHexColor(annotation.color, pdf), borderWidth:annotation.strokeWidth,
                });
              }else if(annotation.type === "ellipse"){
                page.drawEllipse({
                  x:annotation.x + annotation.width / 2,
                  y:annotation.y + annotation.height / 2,
                  xScale:annotation.width / 2,
                  yScale:annotation.height / 2,
                  borderColor:parseHexColor(annotation.color, pdf),
                  borderWidth:annotation.strokeWidth,
                });
              }else if(annotation.type === "arrow"){
                const color = parseHexColor(annotation.color, pdf);
                page.drawLine({
                  start:{x:annotation.x1, y:annotation.y1},
                  end:{x:annotation.x2, y:annotation.y2},
                  thickness:annotation.strokeWidth, color,
                });
                const angle = Math.atan2(annotation.y2 - annotation.y1, annotation.x2 - annotation.x1);
                const headLength = Math.max(8, annotation.strokeWidth * 3);
                for(const offset of [-Math.PI / 6, Math.PI / 6]){
                  page.drawLine({
                    start:{x:annotation.x2, y:annotation.y2},
                    end:{
                      x:annotation.x2 - headLength * Math.cos(angle + offset),
                      y:annotation.y2 - headLength * Math.sin(angle + offset),
                    },
                    thickness:annotation.strokeWidth, color,
                  });
                }
              }else if(annotation.type === "draw" || annotation.type === "signature"){
                const color = parseHexColor(annotation.color, pdf);
                if(annotation.points.length === 1){
                  page.drawCircle({x:annotation.points[0].x, y:annotation.points[0].y, size:annotation.thickness / 2, color});
                }else{
                  for(let i = 1; i < annotation.points.length; i++){
                    page.drawLine({
                      start:annotation.points[i - 1], end:annotation.points[i],
                      thickness:annotation.thickness, color,
                    });
                  }
                }
              }else if(annotation.type === "image"){
                let image = embeddedImages.get(annotation.file);
                if(!image){
                  const bytes = await annotation.file.arrayBuffer();
                  image = annotation.file.type === "image/png" ? await source.embedPng(bytes) : await source.embedJpg(bytes);
                  embeddedImages.set(annotation.file, image);
                }
                page.drawImage(image, {
                  x:annotation.x - annotation.width / 2,
                  y:Math.max(0, Math.min(height - annotation.height, annotation.y - annotation.height / 2)),
                  width:annotation.width, height:annotation.height,
                });
              }
            }
          }
          const output = await pdf.PDFDocument.create();
          const pages = await output.copyPages(source, entries.map(entry => entry.originalIndex));
          pages.forEach(page => output.addPage(page));
          const bytes = await output.save();
          const blob = new Blob([bytes], {type:"application/pdf"});
          showDownload(status, "edited.pdf", blob, `${entries.length} page(s) exported with annotations and current page order.`);
        }catch(error){
          status.textContent = error.message || "Could not export the edited PDF.";
          U.toast(status.textContent, "error");
        }finally{
          exportButton.disabled = false;
        }
      });
    });
  }

  function collectRichRuns(node, inherited){
    if(node.nodeType === 3){
      return node.nodeValue ? [{text:node.nodeValue, ...inherited}] : [];
    }
    if(node.nodeType !== 1) return [];
    if(node.tagName === "BR") return [{text:"\n"}];
    const next = {...inherited};
    const tag = node.tagName.toLowerCase();
    if(tag === "b" || tag === "strong") next.bold = true;
    if(tag === "i" || tag === "em") next.italics = true;
    if(tag === "u") next.decoration = "underline";
    return Array.from(node.childNodes).flatMap(child => collectRichRuns(child, next));
  }

  function registerDocumentWriter(){
    KE.registerTool("write-document", function(container){
      container.innerHTML = `
        
        <div class="form-row">
          <div class="form-group"><label for="write-document-title">Document title</label><input id="write-document-title" type="text" maxlength="100" value="Untitled document"></div>
          <div class="form-group"><label for="write-document-size">Page size</label><select id="write-document-size"><option value="A4">A4</option><option value="LETTER">Letter</option></select></div>
        </div>
        <div class="pdf-document-toolbar" role="toolbar" aria-label="Document formatting">
          <button type="button" class="btn btn-sm" data-command="bold" aria-label="Bold"><strong>B</strong></button>
          <button type="button" class="btn btn-sm" data-command="italic" aria-label="Italic"><em>I</em></button>
          <button type="button" class="btn btn-sm" data-command="underline" aria-label="Underline"><u>U</u></button>
          <select id="write-document-block" aria-label="Text style"><option value="P">Paragraph</option><option value="H1">Heading 1</option><option value="H2">Heading 2</option></select>
          <button type="button" class="btn btn-sm" data-command="insertUnorderedList">Bulleted list</button>
          <button type="button" class="btn btn-sm" data-command="insertOrderedList">Numbered list</button>
        </div>
        <div id="write-document-editor" class="pdf-document-editor" contenteditable="true" role="textbox" aria-multiline="true" spellcheck="true"><p><br></p></div>
        <div class="btn-row"><button type="button" class="btn btn-accent" id="write-document-export">Export PDF</button></div>
        <div id="write-document-status" aria-live="polite"></div>`;
      const editor = container.querySelector("#write-document-editor");
      const status = container.querySelector("#write-document-status");
      container.querySelectorAll("[data-command]").forEach(button => {
        button.addEventListener("mousedown", event => event.preventDefault());
        button.addEventListener("click", () => {
          editor.focus();
          document.execCommand(button.dataset.command, false, null);
        });
      });
      container.querySelector("#write-document-block").addEventListener("change", event => {
        editor.focus();
        document.execCommand("formatBlock", false, event.target.value);
      });
      container.querySelector("#write-document-export").addEventListener("click", async () => {
        try{
          const pdfMake = getPdfMake();
          const blocks = Array.from(editor.children).map(element => {
            const runs = collectRichRuns(element, {});
            const tag = element.tagName.toLowerCase();
            if(tag === "ul" || tag === "ol"){
              const items = Array.from(element.children).map(item => ({text:collectRichRuns(item, {})}));
              return tag === "ul" ? {ul:items} : {ol:items};
            }
            return {text:runs, style:tag === "h1" ? "documentHeadingOne" : tag === "h2" ? "documentHeadingTwo" : undefined};
          }).filter(block => JSON.stringify(block).replace(/[^a-z0-9]/gi, "").length > 0);
          if(!blocks.length || !editor.innerText.trim()) throw new Error("Write some content before exporting.");
          const rawTitle = container.querySelector("#write-document-title").value.trim() || "document";
          const filename = `${rawTitle.replace(/[<>:"/\\|?*]+/g, "-").slice(0, 80)}.pdf`;
          const definition = {
            info:{title:rawTitle},
            pageSize:container.querySelector("#write-document-size").value,
            pageMargins:[54, 54, 54, 54],
            defaultStyle:{font:"Roboto", fontSize:12, lineHeight:1.25},
            styles:{
              documentHeadingOne:{fontSize:24, bold:true, margin:[0, 12, 0, 8]},
              documentHeadingTwo:{fontSize:18, bold:true, margin:[0, 10, 0, 6]},
            },
            content:blocks,
          };
          status.textContent = "Creating PDF…";
          const blob = await new Promise((resolve, reject) => {
            try{ pdfMake.createPdf(definition).getBlob(resolve); }
            catch(error){ reject(error); }
          });
          showDownload(status, filename, blob, `Created ${filename} · ${U.formatBytes(blob.size)}.`);
        }catch(error){
          status.textContent = error.message || "Could not export this document.";
          U.toast(status.textContent, "error");
        }
      });
    });
  }

  function registerCompressor(){
    KE.registerTool("pdf-compress", function(container){
      container.innerHTML = `
        
        <div class="form-group"><label for="pdf-compress-file">Choose a PDF</label><input id="pdf-compress-file" type="file" accept="application/pdf"></div>
        <div class="form-row">
          <div class="form-group"><label for="pdf-compress-mode">Compression mode</label><select id="pdf-compress-mode"><option value="structure">Optimize PDF structure (keeps text and vectors)</option><option value="raster">Reduce size by rasterizing pages</option></select></div>
          <div class="form-group pdf-compress-raster hidden"><label for="pdf-compress-quality">JPEG quality</label><input id="pdf-compress-quality" type="range" min="0.35" max="0.9" step="0.05" value="0.65"></div>
          <div class="form-group pdf-compress-raster hidden"><label for="pdf-compress-scale">Render resolution</label><select id="pdf-compress-scale"><option value="1">Standard</option><option value="1.5" selected>High</option><option value="2">Very high</option></select></div>
        </div>
        <p class="helper-text">Raster mode is lossy: it can reduce image-heavy files, but text will no longer be selectable or searchable.</p>
        <div class="btn-row"><button type="button" class="btn btn-accent" id="pdf-compress-run">Compress PDF</button></div>
        <div id="pdf-compress-status" aria-live="polite"></div>`;
      const mode = container.querySelector("#pdf-compress-mode");
      const rasterOptions = container.querySelectorAll(".pdf-compress-raster");
      mode.addEventListener("change", () => rasterOptions.forEach(option => option.classList.toggle("hidden", mode.value !== "raster")));
      container.querySelector("#pdf-compress-run").addEventListener("click", async () => {
        const file = container.querySelector("#pdf-compress-file").files[0];
        const status = container.querySelector("#pdf-compress-status");
        const run = container.querySelector("#pdf-compress-run");
        if(!file){ U.toast("Choose a PDF file first.", "error"); return; }
        run.disabled = true;
        status.textContent = "Optimizing PDF…";
        try{
          const pdf = getPdfLib();
          let outputBytes;
          if(mode.value === "structure"){
            const doc = await pdf.PDFDocument.load(await file.arrayBuffer());
            outputBytes = await doc.save({useObjectStreams:true});
          }else{
            const scale = Number(container.querySelector("#pdf-compress-scale").value);
            const quality = Number(container.querySelector("#pdf-compress-quality").value);
            const output = await pdf.PDFDocument.create();
            await renderPdfPages(file, scale, async ({pageNumber, pageCount, width, height, canvas}) => {
              status.textContent = `Compressing page ${pageNumber} of ${pageCount}…`;
              const blob = await canvasJpeg(canvas, quality);
              const image = await output.embedJpg(await blob.arrayBuffer());
              const page = output.addPage([width, height]);
              page.drawImage(image, {x:0, y:0, width, height});
            });
            outputBytes = await output.save({useObjectStreams:true});
          }
          const blob = new Blob([outputBytes], {type:"application/pdf"});
          const change = Math.round((1 - blob.size / file.size) * 100);
          const detail = change >= 0
            ? `${U.formatBytes(file.size)} → ${U.formatBytes(blob.size)} (${change}% smaller).`
            : `${U.formatBytes(file.size)} → ${U.formatBytes(blob.size)} (${Math.abs(change)}% larger; this file did not compress further).`;
          showDownload(status, "compressed.pdf", blob, detail);
        }catch(error){
          status.textContent = error.message || "Could not compress this PDF.";
          U.toast(status.textContent, "error");
        }finally{
          run.disabled = false;
        }
      });
    });
  }

  function registerScanner(){
    KE.registerTool("scan-to-pdf", function(container){
      container.innerHTML = `
        <div class="helper-text">Keep the camera open while you capture every page. You can also add several photos from your device.</div>
        <div class="btn-row">
          <button type="button" class="btn btn-secondary" id="scan-to-pdf-camera-start">Open camera</button>
          <button type="button" class="btn btn-accent" id="scan-to-pdf-camera-capture" disabled>Capture page</button>
          <button type="button" class="btn btn-ghost" id="scan-to-pdf-camera-stop" disabled>Close camera</button>
        </div>
        <video id="scan-to-pdf-camera" class="scan-camera-preview hidden" autoplay playsinline muted aria-label="Live camera preview"></video>
        <div class="helper-text" id="scan-to-pdf-camera-status" role="status" aria-live="polite">Camera is closed. You can still add photos from your device.</div>
        <div class="form-group"><label for="scan-to-pdf-files">Add photos from your device</label><input id="scan-to-pdf-files" type="file" accept="image/*" multiple></div>
        <div class="form-row">
          <div class="form-group"><label for="scan-to-pdf-size">Page size</label><select id="scan-to-pdf-size"><option value="a4">A4</option><option value="letter">Letter</option><option value="fit">Fit to photo</option></select></div>
          <div class="form-group"><label for="scan-to-pdf-orientation">Page orientation</label><select id="scan-to-pdf-orientation"><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></div>
          <div class="form-group"><label for="scan-to-pdf-filter">Document enhancement</label><select id="scan-to-pdf-filter"><option value="original">Original color</option><option value="gray">Grayscale</option><option value="contrast">High contrast</option></select></div>
          <div class="form-group"><label for="scan-to-pdf-margin">Page margin (points)</label><input id="scan-to-pdf-margin" type="number" min="0" max="48" step="4" value="24"></div>
          <div class="form-group"><label for="scan-to-pdf-quality">Image quality <output id="scan-to-pdf-quality-value">85%</output></label><input id="scan-to-pdf-quality" type="range" min="0.5" max="0.95" step="0.05" value="0.85"></div>
        </div>
        <div class="scan-numbering-options">
          <label class="scan-option"><input id="scan-to-pdf-page-numbers" type="checkbox"> Add page numbers</label>
          <div class="form-group"><label for="scan-to-pdf-number-position">Number position</label><select id="scan-to-pdf-number-position"><option value="center">Bottom center</option><option value="left">Bottom left</option><option value="right">Bottom right</option></select></div>
        </div>
        <section class="scan-page-manager" aria-label="Scanned pages">
          <div class="scan-page-manager-header"><strong>Pages (<span id="scan-to-pdf-count">0</span>)</strong><button type="button" class="btn btn-ghost btn-sm" id="scan-to-pdf-clear" disabled>Remove all</button></div>
          <div class="scan-page-grid" id="scan-to-pdf-pages" aria-live="polite"></div>
          <div class="helper-text" id="scan-to-pdf-list">Capture pages or add photos to begin. Reorder, rotate, or remove pages before creating the PDF.</div>
        </section>
        <div class="btn-row"><button type="button" class="btn btn-accent" id="scan-to-pdf-run">Create scanned PDF</button></div>
        <div id="scan-to-pdf-status" aria-live="polite"></div>`;
      const filesInput = container.querySelector("#scan-to-pdf-files");
      const list = container.querySelector("#scan-to-pdf-list");
      const status = container.querySelector("#scan-to-pdf-status");
      const pageGrid = container.querySelector("#scan-to-pdf-pages");
      const pageCount = container.querySelector("#scan-to-pdf-count");
      const clearButton = container.querySelector("#scan-to-pdf-clear");
      const camera = container.querySelector("#scan-to-pdf-camera");
      const cameraStart = container.querySelector("#scan-to-pdf-camera-start");
      const cameraCapture = container.querySelector("#scan-to-pdf-camera-capture");
      const cameraStop = container.querySelector("#scan-to-pdf-camera-stop");
      const cameraStatus = container.querySelector("#scan-to-pdf-camera-status");
      const pages = [];
      let cameraStream = null;
      let cameraRequest = 0;
      let captureCount = 0;

      function addPage(blob, name, render = true){
        pages.push({blob, name, rotation:0, previewUrl:URL.createObjectURL(blob)});
        if(render)renderPages();
      }

      function renderPages(){
        pageGrid.replaceChildren();
        pageCount.textContent = String(pages.length);
        clearButton.disabled = pages.length === 0;
        if(!pages.length){
          list.textContent = "Capture pages or add photos to begin. Reorder, rotate, or remove pages before creating the PDF.";
          return;
        }
        list.textContent = `${pages.length} page(s) ready. Use the controls on each thumbnail to arrange your document.`;
        pages.forEach((page, index) => {
          const card = document.createElement("article");
          card.className = "scan-page-card";
          const image = document.createElement("img");
          image.className = "scan-page-thumbnail";
          image.src = page.previewUrl;
          image.alt = `Preview of page ${index + 1}`;
          image.style.transform = `rotate(${page.rotation}deg)`;
          const imageWrap = document.createElement("div");
          imageWrap.className = "scan-page-image-wrap";
          imageWrap.appendChild(image);
          const title = document.createElement("div");
          title.className = "scan-page-title";
          title.textContent = `Page ${index + 1} · ${page.name}`;
          const actions = document.createElement("div");
          actions.className = "scan-page-actions";
          const moveUp = U.el("button", {type:"button", class:"btn btn-ghost btn-sm", "aria-label":`Move page ${index + 1} up`}, "Up");
          moveUp.disabled = index === 0;
          moveUp.addEventListener("click", () => movePage(index, -1));
          const moveDown = U.el("button", {type:"button", class:"btn btn-ghost btn-sm", "aria-label":`Move page ${index + 1} down`}, "Down");
          moveDown.disabled = index === pages.length - 1;
          moveDown.addEventListener("click", () => movePage(index, 1));
          const rotate = U.el("button", {type:"button", class:"btn btn-ghost btn-sm", "aria-label":`Rotate page ${index + 1}`}, "Rotate");
          rotate.addEventListener("click", () => {
            pages[index].rotation = (pages[index].rotation + 90) % 360;
            renderPages();
          });
          const remove = U.el("button", {type:"button", class:"btn btn-ghost btn-sm btn-danger", "aria-label":`Remove page ${index + 1}`}, "Remove");
          remove.addEventListener("click", () => removePage(index));
          actions.append(moveUp, moveDown, rotate, remove);
          card.append(imageWrap, title, actions);
          pageGrid.appendChild(card);
        });
      }

      function movePage(index, direction){
        const nextIndex = index + direction;
        if(nextIndex < 0 || nextIndex >= pages.length)return;
        [pages[index], pages[nextIndex]] = [pages[nextIndex], pages[index]];
        renderPages();
      }

      function removePage(index){
        const [page] = pages.splice(index, 1);
        if(page)URL.revokeObjectURL(page.previewUrl);
        renderPages();
      }

      function stopCamera(message){
        cameraRequest++;
        if(cameraStream){
          cameraStream.getTracks().forEach(track => track.stop());
          cameraStream = null;
        }
        camera.pause();
        camera.srcObject = null;
        camera.classList.add("hidden");
        cameraStart.disabled = false;
        cameraCapture.disabled = true;
        cameraStop.disabled = true;
        cameraStatus.textContent = message || "Camera is closed. You can still add photos from your device.";
      }

      cameraStart.addEventListener("click", async () => {
        if(cameraStream)return;
        const request = ++cameraRequest;
        let openedStream = null;
        cameraStart.disabled = true;
        cameraStatus.textContent = "Requesting camera access…";
        try{
          if(!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function"){
            throw new Error("Camera access requires a supported browser and a secure connection. You can still add photos from your device.");
          }
          const stream = openedStream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}}, audio:false});
          if(request !== cameraRequest || !container.isConnected){
            stream.getTracks().forEach(track => track.stop());
            return;
          }
          cameraStream = stream;
          stream.getVideoTracks().forEach(track => track.addEventListener("ended", () => {
            if(cameraStream === stream)stopCamera("Camera disconnected. You can still add photos from your device.");
          }, {once:true}));
          camera.srcObject = stream;
          camera.classList.remove("hidden");
          await camera.play();
          cameraCapture.disabled = false;
          cameraStop.disabled = false;
          cameraStatus.textContent = "Camera ready. Capture each page; the camera will stay open.";
        }catch(error){
          if(openedStream){
            openedStream.getTracks().forEach(track => track.stop());
            if(cameraStream === openedStream)cameraStream = null;
            camera.srcObject = null;
            camera.classList.add("hidden");
            cameraCapture.disabled = true;
            cameraStop.disabled = true;
          }
          const message = error.name === "NotAllowedError"
            ? "Camera permission was denied. Allow camera access and try again, or add photos from your device."
            : error.name === "NotFoundError"
              ? "No camera was found. You can still add photos from your device."
              : error.message || "Could not open the camera. Check browser permissions and try again.";
          cameraStatus.textContent = message;
          U.toast(message, "error");
        }finally{
          if(request === cameraRequest)cameraStart.disabled = Boolean(cameraStream);
        }
      });

      cameraCapture.addEventListener("click", async () => {
        if(!cameraStream || !camera.videoWidth || !camera.videoHeight){
          const message = "Wait for the camera preview before capturing a page.";
          cameraStatus.textContent = message;
          U.toast(message, "error");
          return;
        }
        cameraCapture.disabled = true;
        try{
          const canvas = document.createElement("canvas");
          canvas.width = camera.videoWidth;
          canvas.height = camera.videoHeight;
          const context = canvas.getContext("2d");
          if(!context)throw new Error("Camera capture is unavailable in this browser.");
          context.drawImage(camera, 0, 0, canvas.width, canvas.height);
          const blob = await canvasJpeg(canvas, 0.92);
          canvas.width = 0;
          canvas.height = 0;
          captureCount++;
          addPage(blob, `Camera ${captureCount}`);
          cameraStatus.textContent = `Captured page ${pages.length}. The camera is still ready for the next page.`;
        }catch(error){
          const message = error.message || "Could not capture this page.";
          cameraStatus.textContent = message;
          U.toast(message, "error");
        }finally{
          cameraCapture.disabled = !cameraStream;
        }
      });
      cameraStop.addEventListener("click", () => stopCamera());

      filesInput.addEventListener("change", () => {
        const files = Array.from(filesInput.files || []);
        const images = files.filter(file => file.type.startsWith("image/"));
        images.forEach(file => addPage(file, file.name || `Photo ${pages.length + 1}`, false));
        if(images.length)renderPages();
        if(images.length !== files.length){
          const message = "Some selected files were skipped because they are not images.";
          cameraStatus.textContent = message;
          U.toast(message, "error");
        }
        filesInput.value = "";
      });
      clearButton.addEventListener("click", () => {
        pages.forEach(page => URL.revokeObjectURL(page.previewUrl));
        pages.length = 0;
        renderPages();
      });
      container.querySelector("#scan-to-pdf-quality").addEventListener("input", event => {
        container.querySelector("#scan-to-pdf-quality-value").textContent = `${Math.round(Number(event.target.value) * 100)}%`;
      });
      container.querySelector("#scan-to-pdf-size").addEventListener("change", event => {
        container.querySelector("#scan-to-pdf-orientation").disabled = event.target.value === "fit";
      });

      container.querySelector("#scan-to-pdf-run").addEventListener("click", async () => {
        if(!pages.length){ U.toast("Capture or add at least one page photo.", "error"); return; }
        const run = container.querySelector("#scan-to-pdf-run");
        run.disabled = true;
        try{
          const pdf = getPdfLib();
          const output = await pdf.PDFDocument.create();
          const sizeKey = container.querySelector("#scan-to-pdf-size").value;
          const orientation = container.querySelector("#scan-to-pdf-orientation").value;
          const filter = container.querySelector("#scan-to-pdf-filter").value;
          const quality = Number(container.querySelector("#scan-to-pdf-quality").value);
          const margin = Number(container.querySelector("#scan-to-pdf-margin").value);
          const selectedPages = pages.slice();
          if(!Number.isFinite(quality) || quality < 0.5 || quality > 0.95)throw new Error("Image quality must be from 50% to 95%.");
          if(!Number.isFinite(margin) || margin < 0 || margin > 48)throw new Error("Page margin must be from 0 to 48 points.");
          for(let index = 0; index < selectedPages.length; index++){
            const scannedPage = selectedPages[index];
            status.textContent = `Preparing page ${index + 1} of ${selectedPages.length}…`;
            const image = await U.loadImage(await U.readFileAsDataURL(scannedPage.blob));
            const dimensions = getScannerCanvasSize(image.naturalWidth, image.naturalHeight, scannedPage.rotation);
            const canvas = document.createElement("canvas");
            canvas.width = dimensions.width;
            canvas.height = dimensions.height;
            const context = canvas.getContext("2d");
            if(!context) throw new Error("Canvas image processing is unavailable.");
            context.filter = filter === "gray" ? "grayscale(1)" : filter === "contrast" ? "grayscale(1) contrast(1.35)" : "none";
            context.translate(canvas.width / 2, canvas.height / 2);
            context.rotate(scannedPage.rotation * Math.PI / 180);
            context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
            const blob = await canvasJpeg(canvas, quality);
            const embedded = await output.embedJpg(await blob.arrayBuffer());
            let pageWidth, pageHeight;
            if(sizeKey === "fit"){
              pageWidth = embedded.width + margin * 2;
              pageHeight = embedded.height + margin * 2;
            }else{
              [pageWidth, pageHeight] = PAGE_SIZES[sizeKey];
              if(orientation === "landscape")[pageWidth, pageHeight] = [pageHeight, pageWidth];
            }
            const page = output.addPage([pageWidth, pageHeight]);
            const availableWidth = Math.max(1, pageWidth - margin * 2);
            const availableHeight = Math.max(1, pageHeight - margin * 2);
            const scale = Math.min(availableWidth / embedded.width, availableHeight / embedded.height);
            const width = embedded.width * scale, height = embedded.height * scale;
            page.drawImage(embedded, {x:(pageWidth - width) / 2, y:(pageHeight - height) / 2, width, height});
            canvas.width = 0;
            canvas.height = 0;
          }
          const addNumbers = container.querySelector("#scan-to-pdf-page-numbers").checked;
          if(addNumbers){
            const font = await output.embedFont(pdf.StandardFonts.Helvetica);
            const position = container.querySelector("#scan-to-pdf-number-position").value;
            output.getPages().forEach((page, index) => {
              const label = `${index + 1} / ${selectedPages.length}`;
              const size = 10;
              const textWidth = font.widthOfTextAtSize(label, size);
              const {width, height} = page.getSize();
              const x = position === "left" ? margin
                : position === "right" ? width - margin - textWidth
                  : (width - textWidth) / 2;
              page.drawText(label, {x:Math.max(0, Math.min(width - textWidth, x)), y:Math.min(height - size, margin + 6), size, font, color:pdf.rgb(0.2, 0.2, 0.2)});
            });
          }
          const bytes = await output.save();
          const blob = new Blob([bytes], {type:"application/pdf"});
          const detail = `Created ${selectedPages.length} page(s) · ${sizeKey === "fit" ? "fit to photo" : `${sizeKey.toUpperCase()} ${orientation}`} · ${filter === "original" ? "original color" : filter === "gray" ? "grayscale" : "high contrast"} · ${U.formatBytes(blob.size)}${addNumbers ? " · page numbers added" : ""}.`;
          showDownload(status, "scanned-document.pdf", blob, detail);
        }catch(error){
          status.textContent = error.message || "Could not create the scanned PDF.";
          U.toast(status.textContent, "error");
        }finally{
          run.disabled = false;
        }
      });
      container._cleanup = () => {
        stopCamera();
        pages.forEach(page => URL.revokeObjectURL(page.previewUrl));
      };
    });
  }

  function registerOcr(){
    KE.registerTool("pdf-ocr", function(container){
      container.innerHTML = `
        
        <div class="form-row">
          <div class="form-group"><label for="pdf-ocr-file">Choose a PDF or image</label><input id="pdf-ocr-file" type="file" accept="application/pdf,image/*"></div>
          <div class="form-group"><label for="pdf-ocr-language">OCR language</label><select id="pdf-ocr-language"><option value="eng">English</option><option value="eng+spa">English + Spanish</option><option value="eng+fra">English + French</option><option value="eng+deu">English + German</option><option value="eng+hin">English + Hindi</option></select></div>
          <div class="form-group"><label for="pdf-ocr-scale">Page resolution</label><select id="pdf-ocr-scale"><option value="1.25">Standard</option><option value="1.75" selected>High</option><option value="2.25">Very high</option></select></div>
        </div>
        <div class="btn-row"><button type="button" class="btn btn-accent" id="pdf-ocr-run">Recognize text</button><button type="button" class="btn btn-ghost" id="pdf-ocr-cancel" disabled>Cancel</button></div>
        <div class="helper-text">OCR downloads the selected language model on first use.</div>
        <div class="helper-text" id="pdf-ocr-status" aria-live="polite"></div>
        <div class="form-group"><label for="pdf-ocr-output">Recognized text</label><textarea id="pdf-ocr-output" rows="12" readonly placeholder="Recognized text will appear here."></textarea></div>
        <div class="btn-row"><button type="button" class="btn btn-secondary" id="pdf-ocr-copy" disabled>Copy text</button><button type="button" class="btn btn-secondary" id="pdf-ocr-download" disabled>Download text</button></div>`;
      const status = container.querySelector("#pdf-ocr-status");
      const output = container.querySelector("#pdf-ocr-output");
      const run = container.querySelector("#pdf-ocr-run");
      const cancel = container.querySelector("#pdf-ocr-cancel");
      const copy = container.querySelector("#pdf-ocr-copy");
      const download = container.querySelector("#pdf-ocr-download");
      let worker = null, cancelled = false;
      async function terminateWorker(){
        const active = worker;
        worker = null;
        if(active) await active.terminate();
      }
      container._cleanup = () => {
        cancelled = true;
        const active = worker;
        worker = null;
        if(active) active.terminate().catch(error => console.error("Could not stop the OCR worker:", error));
      };
      cancel.addEventListener("click", async () => {
        cancelled = true;
        try{ await terminateWorker(); }
        catch(error){ U.toast(error.message || "Could not stop the OCR worker.", "error"); }
      });
      run.addEventListener("click", async () => {
        const file = container.querySelector("#pdf-ocr-file").files[0];
        if(!file){ U.toast("Choose a PDF or image first.", "error"); return; }
        if(!window.Tesseract || typeof window.Tesseract.createWorker !== "function"){
          U.toast("The OCR engine failed to load. Connect to the internet and retry.", "error");
          return;
        }
        cancelled = false;
        run.disabled = true;
        cancel.disabled = false;
        output.value = "";
        try{
          const language = container.querySelector("#pdf-ocr-language").value;
          worker = await window.Tesseract.createWorker(language, 1, {
            workerPath:"https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js",
            corePath:"https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1",
            langPath:"https://tessdata.projectnaptha.com/4.0.0",
            logger(message){
              if(message.status) status.textContent = `${message.status}${message.progress ? ` · ${Math.round(message.progress * 100)}%` : ""}`;
            },
          });
          let text = "";
          const type = file.type.toLowerCase();
          if(type === "application/pdf" || /\.pdf$/i.test(file.name)){
            await renderPdfPages(file, Number(container.querySelector("#pdf-ocr-scale").value), async ({pageNumber, pageCount, canvas}) => {
              if(cancelled) return;
              status.textContent = `Recognizing page ${pageNumber} of ${pageCount}…`;
              const result = await worker.recognize(canvas);
              text += `${text ? "\n\n" : ""}--- Page ${pageNumber} ---\n${result.data.text.trim()}`;
            }, () => cancelled);
          }else{
            const image = await U.loadImage(await U.readFileAsDataURL(file));
            const canvas = document.createElement("canvas");
            canvas.width = image.naturalWidth;
            canvas.height = image.naturalHeight;
            const context = canvas.getContext("2d");
            if(!context) throw new Error("Canvas image processing is unavailable.");
            context.drawImage(image, 0, 0);
            const result = await worker.recognize(canvas);
            text = result.data.text.trim();
          }
          if(!cancelled){
            output.value = text;
            status.textContent = text ? "Text recognition complete." : "No text was recognized.";
            copy.disabled = download.disabled = !text;
          }
        }catch(error){
          if(!cancelled){
            status.textContent = error.message || "Could not recognize text.";
            U.toast(status.textContent, "error");
          }
        }finally{
          try{ await terminateWorker(); }
          catch(error){ U.toast(error.message || "Could not stop the OCR worker.", "error"); }
          run.disabled = false;
          cancel.disabled = true;
        }
      });
      copy.addEventListener("click", async () => {
        if(!output.value) return;
        try{ await U.copyToClipboard(output.value); U.toast("Recognized text copied.", "success"); }
        catch(error){ U.toast(error.message || "Could not copy the text.", "error"); }
      });
      download.addEventListener("click", () => {
        if(output.value) U.downloadText("recognized-text.txt", output.value);
      });
    });
  }

  function registerPasswordProtection(){
    KE.registerTool("pdf-password-protect", function(container){
      container.innerHTML = `
        
        <div class="form-group"><label for="pdf-protect-file">Choose a PDF</label><input id="pdf-protect-file" type="file" accept="application/pdf"></div>
        <div class="form-row">
          <div class="form-group"><label for="pdf-protect-password">Open password</label><input id="pdf-protect-password" type="password" autocomplete="new-password" minlength="8"></div>
          <div class="form-group"><label for="pdf-protect-confirm">Confirm password</label><input id="pdf-protect-confirm" type="password" autocomplete="new-password" minlength="8"></div>
          <div class="form-group"><label for="pdf-protect-quality">Page image quality</label><select id="pdf-protect-quality"><option value="0.72">Smaller file</option><option value="0.88" selected>Balanced</option><option value="0.96">Higher quality</option></select></div>
        </div>
        <p class="helper-text">The browser PDF library cannot encrypt existing PDF objects, so this tool renders each page into a new password-protected PDF. Text becomes an image, pages share the first page's size, and text/forms/links are not preserved. Keep the original.</p>
        <div class="btn-row"><button type="button" class="btn btn-accent" id="pdf-protect-run">Create protected PDF</button></div>
        <div class="helper-text" id="pdf-protect-status" aria-live="polite"></div>`;
      const status = container.querySelector("#pdf-protect-status");
      const run = container.querySelector("#pdf-protect-run");
      run.addEventListener("click", async () => {
        const file = container.querySelector("#pdf-protect-file").files[0];
        if(!file){ U.toast("Choose a PDF file first.", "error"); return; }
        let password;
        try{
          password = validatePassword(
            container.querySelector("#pdf-protect-password").value,
            container.querySelector("#pdf-protect-confirm").value,
          );
        }catch(error){
          U.toast(error.message, "error");
          return;
        }
        run.disabled = true;
        try{
          const pdfMake = getPdfMake();
          let pageSize = null;
          const images = [];
          const quality = Number(container.querySelector("#pdf-protect-quality").value);
          const pages = await renderPdfPages(file, 1.5, async ({pageNumber, pageCount, width, height, canvas}) => {
            if(!pageSize) pageSize = {width, height};
            status.textContent = `Preparing page ${pageNumber} of ${pageCount} for encryption…`;
            images.push(canvas.toDataURL("image/jpeg", quality));
          });
          if(!images.length || !pageSize) throw new Error("No pages were rendered.");
          const definition = buildProtectedDefinition(images, pageSize.width, pageSize.height, password);
          status.textContent = "Encrypting and exporting…";
          const blob = await new Promise((resolve, reject) => {
            try{ pdfMake.createPdf(definition).getBlob(resolve); }
            catch(error){ reject(error); }
          });
          showDownload(status, "protected.pdf", blob, `Created an encrypted PDF with ${pages} page(s) · ${U.formatBytes(blob.size)}.`);
        }catch(error){
          status.textContent = error.message || "Could not protect this PDF.";
          U.toast(status.textContent, "error");
        }finally{
          run.disabled = false;
        }
      });
    });
  }

  registerEditor();
  registerDocumentWriter();
  registerCompressor();
  registerScanner();
  registerOcr();
  registerPasswordProtection();
})();
