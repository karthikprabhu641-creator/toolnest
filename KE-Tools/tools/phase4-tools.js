/* ToolNest Phase 4 tools: PDF extraction and document utilities. */
window.KE = window.KE || {};

(function(){
  const U = KE.Utils;

  function fields(id, items){
    return items.map(item => `
      <div class="form-group">
        <label for="${id}-${item.id}">${U.escapeHtml(item.label)}</label>
        ${item.type === "textarea"
          ? `<textarea id="${id}-${item.id}" placeholder="${U.escapeHtml(item.placeholder || "")}" ${item.style || ""}></textarea>`
          : item.type === "select"
            ? `<select id="${id}-${item.id}">${item.options.map(option => `<option value="${U.escapeHtml(option[0])}">${U.escapeHtml(option[1])}</option>`).join("")}</select>`
            : `<input id="${id}-${item.id}" type="${item.type || "text"}" value="${U.escapeHtml(item.value == null ? "" : item.value)}" ${item.attrs || ""}>`}
      </div>`).join("");
  }

  function getPdfJs(){
    if(!window.pdfjsLib) throw new Error("PDF rendering library failed to load. Connect to the internet and retry.");
    if(!window.pdfjsLib.GlobalWorkerOptions.workerSrc){
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    }
    return window.pdfjsLib;
  }

  function getPdfLib(){
    if(!window.PDFLib) throw new Error("PDF editing library failed to load. Connect to the internet and retry.");
    return window.PDFLib;
  }

  async function readPdfJs(file){
    const bytes = await file.arrayBuffer();
    return getPdfJs().getDocument({data:bytes.slice(0)}).promise;
  }

  function pageRangeFromInput(value, pageCount){
    const text = String(value||"").trim();
    return text ? U.parsePageRange(text,pageCount) : Array.from({length:pageCount},(_,index)=>index);
  }

  async function extractTextItems(file, selectedIndices){
    const pdf = await readPdfJs(file);
    const indices = selectedIndices || Array.from({length:pdf.numPages},(_,index)=>index);
    const pages = [];
    for(const index of indices){
      const page = await pdf.getPage(index+1);
      const content = await page.getTextContent();
      const items = content.items
        .filter(item => item && typeof item.str === "string")
        .map(item => ({text:item.str.trim(), x:item.transform[4], y:item.transform[5], width:item.width||0}))
        .filter(item => item.text);
      pages.push({page:index+1,items});
    }
    return pages;
  }

  function escapeCsv(value){
    const text=String(value||"");
    return /[",\n]/.test(text) ? `"${text.replace(/"/g,'""')}"` : text;
  }

  function tableFromItems(items){
    const rows = [];
    const tolerance = 4;
    const sorted = [...items].sort((a,b)=>b.y-a.y||a.x-b.x);
    for(const item of sorted){
      let row = rows.find(candidate => Math.abs(candidate.y-item.y)<=tolerance);
      if(!row){row={y:item.y,cells:[]};rows.push(row);}
      row.cells.push(item);
    }
    return rows.sort((a,b)=>b.y-a.y).map(row=>row.cells.sort((a,b)=>a.x-b.x).map(cell=>cell.text));
  }

  KE.PdfPhase4 = {
    tableFromItems,
    escapeCsv,
  };

  KE.registerTool("pdf-table-extractor", function(container){
    container.innerHTML=`<div class="form-group"><label for="pdf-table-file">Choose a PDF</label><input type="file" id="pdf-table-file" accept="application/pdf"></div><div class="form-group"><label for="pdf-table-pages">Pages (leave blank for all)</label><input type="text" id="pdf-table-pages" placeholder="1,3-5"></div><div class="btn-row"><button type="button" class="btn btn-accent" id="pdf-table-run">Extract table text</button><button type="button" class="btn btn-secondary" id="pdf-table-copy">Copy CSV</button></div><textarea id="pdf-table-output" readonly style="margin-top:14px"></textarea>`;
    container.querySelector("#pdf-table-run").onclick=async()=>{
      const file=container.querySelector("#pdf-table-file").files[0];if(!file)return U.toast("Choose a PDF first.","error");
      const output=container.querySelector("#pdf-table-output");output.value="Extracting...";
      try{
        const pdf=await readPdfJs(file),indices=pageRangeFromInput(container.querySelector("#pdf-table-pages").value,pdf.numPages),pages=await extractTextItems(file,indices);
        const csv=pages.map(page=>`# Page ${page.page}\n${tableFromItems(page.items).map(row=>row.map(escapeCsv).join(",")).join("\n")}`).join("\n\n");
        output.value=csv||"No table-like text found.";
      }catch(error){output.value=error.message||"Could not extract table text."; }
    };
    container.querySelector("#pdf-table-copy").onclick=()=>U.copyToClipboard(container.querySelector("#pdf-table-output").value).then(()=>U.toast("Copied CSV.","success"));
  });

  KE.registerTool("pdf-link-extractor", function(container){
    container.innerHTML=`<div class="form-group"><label for="pdf-link-file">Choose a PDF</label><input type="file" id="pdf-link-file" accept="application/pdf"></div><button type="button" class="btn btn-accent" id="pdf-link-run">Extract links</button><textarea id="pdf-link-output" readonly style="margin-top:14px"></textarea>`;
    container.querySelector("#pdf-link-run").onclick=async()=>{
      const file=container.querySelector("#pdf-link-file").files[0];if(!file)return U.toast("Choose a PDF first.","error");
      const output=container.querySelector("#pdf-link-output");output.value="Extracting...";
      try{
        const pdf=await readPdfJs(file),links=new Set();
        for(let pageNumber=1;pageNumber<=pdf.numPages;pageNumber++){const page=await pdf.getPage(pageNumber),annotations=await page.getAnnotations();annotations.forEach(annotation=>{if(annotation.url)links.add(annotation.url);if(annotation.unsafeUrl)links.add(annotation.unsafeUrl);});}
        output.value=[...links].join("\n")||"No PDF links found.";
      }catch(error){output.value=error.message||"Could not extract links."; }
    };
  });

  KE.registerTool("pdf-attachment-extractor", function(container){
    container.innerHTML=`<div class="form-group"><label for="pdf-attachment-file">Choose a PDF</label><input type="file" id="pdf-attachment-file" accept="application/pdf"></div><button type="button" class="btn btn-accent" id="pdf-attachment-run">Inspect attachments</button><div id="pdf-attachment-output" class="result-panel"></div>`;
    container.querySelector("#pdf-attachment-run").onclick=async()=>{
      const file=container.querySelector("#pdf-attachment-file").files[0];if(!file)return U.toast("Choose a PDF first.","error");
      const output=container.querySelector("#pdf-attachment-output");output.textContent="Inspecting...";
      try{
        const pdf=await readPdfJs(file);
        const attachments=await pdf.getAttachments();
        const rows=attachments ? Object.keys(attachments) : [];
        if(!rows.length){output.textContent="No attachments found.";return;}
        output.replaceChildren();rows.forEach(name=>{const row=document.createElement("div");row.className="file-item";row.textContent=name;output.appendChild(row);});
      }catch(error){output.textContent=error.message||"Could not inspect attachments."; }
    };
  });

  KE.registerTool("pdf-form-field-finder", function(container){
    container.innerHTML=`<div class="form-group"><label for="pdf-form-file">Choose a PDF</label><input type="file" id="pdf-form-file" accept="application/pdf"></div><button type="button" class="btn btn-accent" id="pdf-form-run">Find form fields</button><textarea id="pdf-form-output" readonly style="margin-top:14px"></textarea>`;
    container.querySelector("#pdf-form-run").onclick=async()=>{
      const file=container.querySelector("#pdf-form-file").files[0];if(!file)return U.toast("Choose a PDF first.","error");
      const output=container.querySelector("#pdf-form-output");output.value="Inspecting...";
      try{
        const pdf=await getPdfLib().PDFDocument.load(await file.arrayBuffer(),{ignoreEncryption:true});const form=pdf.getForm();const fields=form.getFields();
        output.value=fields.length?fields.map(field=>`${field.constructor.name}: ${field.getName()}`).join("\n"):"No interactive form fields found.";
      }catch(error){output.value=error.message||"Could not inspect form fields."; }
    };
  });

  KE.registerTool("pdf-form-filler", function(container){
    container.innerHTML=`<div class="form-group"><label for="pdf-fill-file">Choose a fillable PDF</label><input type="file" id="pdf-fill-file" accept="application/pdf"></div><div class="form-group"><label for="pdf-fill-fields">Field values (Field name=value, one per line)</label><textarea id="pdf-fill-fields" placeholder="Name=Jane Doe&#10;Address=1 Main Street"></textarea></div><button type="button" class="btn btn-accent" id="pdf-fill-run">Fill PDF</button><div id="pdf-fill-output" class="result-panel"></div>`;
    container.querySelector("#pdf-fill-run").onclick=async()=>{
      const file=container.querySelector("#pdf-fill-file").files[0];if(!file)return U.toast("Choose a PDF first.","error");
      try{
        const PDFLib=getPdfLib(),pdf=await PDFLib.PDFDocument.load(await file.arrayBuffer(),{ignoreEncryption:true}),form=pdf.getForm();
        for(const line of container.querySelector("#pdf-fill-fields").value.split(/\r?\n/).map(value=>value.trim()).filter(Boolean)){const index=line.indexOf("=");if(index<1)throw new Error(`Invalid field line: ${line}`);const name=line.slice(0,index).trim(),value=line.slice(index+1),field=form.getTextField(name);field.setText(value);}
        const bytes=await pdf.save(),blob=new Blob([bytes],{type:"application/pdf"});const output=container.querySelector("#pdf-fill-output");output.replaceChildren();const button=document.createElement("button");button.type="button";button.className="btn btn-accent";button.textContent="Download filled PDF";button.onclick=()=>U.downloadBlob("filled-form.pdf",blob,{preview:false});output.appendChild(button);
      }catch(error){container.querySelector("#pdf-fill-output").textContent=error.message||"Could not fill PDF."; }
    };
  });

  KE.registerTool("pdf-text-redactor", function(container){
    container.innerHTML=`<div class="form-group"><label for="pdf-redact-file">Choose a PDF</label><input type="file" id="pdf-redact-file" accept="application/pdf"></div><div class="form-group"><label for="pdf-redact-term">Text to redact (one term per line)</label><textarea id="pdf-redact-term" placeholder="John Doe&#10;123-45-6789"></textarea></div><button type="button" class="btn btn-accent" id="pdf-redact-run">Create redacted PDF</button><div id="pdf-redact-output" class="result-panel"></div>`;
    container.querySelector("#pdf-redact-run").onclick=async()=>{
      const file=container.querySelector("#pdf-redact-file").files[0];if(!file)return U.toast("Choose a PDF first.","error");
      const terms=container.querySelector("#pdf-redact-term").value.split(/\r?\n/).map(value=>value.trim()).filter(Boolean);if(!terms.length)return U.toast("Enter at least one term.","error");
      try{
        const pdfjs=getPdfJs(),pdf=await pdfjs.getDocument({data:(await file.arrayBuffer()).slice(0)}).promise,PDFLib=getPdfLib(),outputPdf=await PDFLib.PDFDocument.create();
        for(let pageNumber=1;pageNumber<=pdf.numPages;pageNumber++){
          const sourcePage=await pdf.getPage(pageNumber),viewport=sourcePage.getViewport({scale:1.5}),canvas=document.createElement("canvas");canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);const context=canvas.getContext("2d",{willReadFrequently:true});
          await sourcePage.render({canvasContext:context,viewport}).promise;
          const text=await sourcePage.getTextContent();
          context.fillStyle="#000";
          for(const item of text.items){
            if(!terms.some(term=>item.str.toLowerCase().includes(term.toLowerCase())))continue;
            const scale=1.5;const tx=item.transform[4]*scale,ty=canvas.height-item.transform[5]*scale;
            context.fillRect(tx,ty-item.height*scale,(item.width||item.str.length*item.height*0.6)*scale,item.height*scale+4);
          }
          const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",0.92));const bytes=await blob.arrayBuffer(),image=await outputPdf.embedJpg(bytes),page=outputPdf.addPage([viewport.width/1.5,viewport.height/1.5]);page.drawImage(image,{x:0,y:0,width:page.getWidth(),height:page.getHeight()});
        }
        const bytes=await outputPdf.save(),blob=new Blob([bytes],{type:"application/pdf"}),output=container.querySelector("#pdf-redact-output");output.replaceChildren();const button=document.createElement("button");button.type="button";button.className="btn btn-accent";button.textContent="Download redacted PDF";button.onclick=()=>U.downloadBlob("redacted.pdf",blob,{preview:false});output.appendChild(button);
      }catch(error){container.querySelector("#pdf-redact-output").textContent=error.message||"Could not create redacted PDF."; }
    };
  });

  KE.registerTool("pdf-compare", function(container){
    container.innerHTML=`<div class="form-row"><div class="form-group"><label for="pdf-compare-a">First PDF</label><input type="file" id="pdf-compare-a" accept="application/pdf"></div><div class="form-group"><label for="pdf-compare-b">Second PDF</label><input type="file" id="pdf-compare-b" accept="application/pdf"></div></div><button type="button" class="btn btn-accent" id="pdf-compare-run">Compare text</button><textarea id="pdf-compare-output" readonly style="margin-top:14px"></textarea>`;
    container.querySelector("#pdf-compare-run").onclick=async()=>{
      const fileA=container.querySelector("#pdf-compare-a").files[0],fileB=container.querySelector("#pdf-compare-b").files[0];if(!fileA||!fileB)return U.toast("Choose both PDFs.","error");
      const output=container.querySelector("#pdf-compare-output");output.value="Comparing...";
      try{
        const pagesA=await extractTextItems(fileA),pagesB=await extractTextItems(fileB),linesA=pagesA.map(page=>page.items.map(item=>item.text).join(" ")),linesB=pagesB.map(page=>page.items.map(item=>item.text).join(" "));
        const max=Math.max(linesA.length,linesB.length),diff=[];
        for(let i=0;i<max;i++){if(linesA[i]===linesB[i])diff.push(`  Page ${i+1}: unchanged`);else{if(linesA[i]!==undefined)diff.push(`- Page ${i+1}: ${linesA[i]||"[empty]"}`);if(linesB[i]!==undefined)diff.push(`+ Page ${i+1}: ${linesB[i]||"[empty]"}`);}}
        output.value=diff.join("\n");
      }catch(error){output.value=error.message||"Could not compare PDFs."; }
    };
  });

  KE.registerTool("pdf-page-size-normalizer", function(container){
    container.innerHTML=`<div class="form-group"><label for="pdf-normalize-file">Choose a PDF</label><input type="file" id="pdf-normalize-file" accept="application/pdf"></div><div class="form-row"><div class="form-group"><label for="pdf-normalize-size">Target size</label><select id="pdf-normalize-size"><option value="a4">A4 (595 × 842 pt)</option><option value="letter">US Letter (612 × 792 pt)</option><option value="legal">US Legal (612 × 1008 pt)</option></select></div><div class="form-group"><label for="pdf-normalize-pages">Pages (leave blank for all)</label><input type="text" id="pdf-normalize-pages" placeholder="1,3-5"></div></div><button type="button" class="btn btn-accent" id="pdf-normalize-run">Normalize pages</button><div id="pdf-normalize-output" class="result-panel"></div>`;
    container.querySelector("#pdf-normalize-run").onclick=async()=>{
      const file=container.querySelector("#pdf-normalize-file").files[0];if(!file)return U.toast("Choose a PDF first.","error");
      try{
        const PDFLib=getPdfLib(),pdf=await PDFLib.PDFDocument.load(await file.arrayBuffer(),{ignoreEncryption:true}),selected=new Set(pageRangeFromInput(container.querySelector("#pdf-normalize-pages").value,pdf.getPageCount()));
        const size=container.querySelector("#pdf-normalize-size").value,sizes={a4:[595.28,841.89],letter:[612,792],legal:[612,1008]},[targetWidth,targetHeight]=sizes[size];
        pdf.getPages().forEach((page,index)=>{if(!selected.has(index))return;const {width,height}=page.getSize(),scale=Math.min(targetWidth/width,targetHeight/height);page.setSize(targetWidth,targetHeight);page.setMediaBox(0,0,targetWidth,targetHeight);page.scaleContent(scale,scale);});
        const bytes=await pdf.save(),blob=new Blob([bytes],{type:"application/pdf"}),output=container.querySelector("#pdf-normalize-output");output.replaceChildren();const button=document.createElement("button");button.type="button";button.className="btn btn-accent";button.textContent="Download normalized PDF";button.onclick=()=>U.downloadBlob("normalized-pages.pdf",blob,{preview:false});output.appendChild(button);
      }catch(error){container.querySelector("#pdf-normalize-output").textContent=error.message||"Could not normalize PDF pages."; }
    };
  });

  KE.registerTool("pdf-scan-deskewer", function(container){
    container.innerHTML=`<div class="form-group"><label for="pdf-deskew-file">Choose a scanned image</label><input type="file" id="pdf-deskew-file" accept="image/*"></div><div class="form-row">${fields("deskew",[{id:"angle",label:"Rotation angle (degrees)",type:"number",value:"0",attrs:"min=\"-45\" max=\"45\" step=\"0.5\""}])}</div><canvas id="pdf-deskew-canvas" style="max-width:100%;border:1px solid var(--border)"></canvas><button type="button" class="btn btn-accent" id="pdf-deskew-run" style="margin-top:14px">Apply deskew</button><div id="pdf-deskew-output"></div>`;
    let image=null;
    container.querySelector("#pdf-deskew-file").onchange=async event=>{
      const file=event.target.files&&event.target.files[0];if(!file)return;const data=await U.readFileAsDataURL(file);image=await U.loadImage(data);draw();
    };
    function draw(){
      if(!image)return;const angle=Number(container.querySelector("#deskew-angle").value)||0,radians=angle*Math.PI/180,canvas=container.querySelector("#pdf-deskew-canvas"),w=Math.ceil(image.naturalWidth*Math.abs(Math.cos(radians))+image.naturalHeight*Math.abs(Math.sin(radians))),h=Math.ceil(image.naturalWidth*Math.abs(Math.sin(radians))+image.naturalHeight*Math.abs(Math.cos(radians)));canvas.width=w;canvas.height=h;const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,w,h);ctx.translate(w/2,h/2);ctx.rotate(radians);ctx.drawImage(image,-image.naturalWidth/2,-image.naturalHeight/2);
    }
    container.querySelector("#deskew-angle").oninput=draw;
    container.querySelector("#pdf-deskew-run").onclick=async()=>{
      if(!image)return U.toast("Choose a scanned image first.","error");draw();const canvas=container.querySelector("#pdf-deskew-canvas");const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));const output=container.querySelector("#pdf-deskew-output");output.replaceChildren();const button=document.createElement("button");button.type="button";button.className="btn btn-accent";button.textContent="Download deskewed PNG";button.onclick=()=>U.downloadBlob("deskewed.png",blob,{preview:false});output.appendChild(button);
    };
  });

  KE.registerTool("pdf-batch-page-exporter", function(container){
    container.innerHTML=`<div class="form-group"><label for="pdf-batch-file">Choose a PDF</label><input type="file" id="pdf-batch-file" accept="application/pdf"></div><div class="form-row">${fields("batch",[
      {id:"pages",label:"Pages (leave blank for all)",placeholder:"1,3-5"},
      {id:"format",label:"Image format",type:"select",options:[["png","PNG"],["jpeg","JPEG"]]},
      {id:"scale",label:"Render scale",type:"number",value:"1.5",attrs:"min=\"0.5\" max=\"3\" step=\"0.25\""},
      {id:"prefix",label:"Filename prefix",value:"page"}
    ])}</div><button type="button" class="btn btn-accent" id="pdf-batch-run">Export selected pages</button><div id="pdf-batch-output" class="result-panel"></div>`;
    container.querySelector("#pdf-batch-run").onclick=async()=>{
      const file=container.querySelector("#pdf-batch-file").files[0];if(!file)return U.toast("Choose a PDF first.","error");
      const output=container.querySelector("#pdf-batch-output");output.textContent="Rendering...";
      try{
        const pdf=await readPdfJs(file),indices=pageRangeFromInput(container.querySelector("#batch-pages").value,pdf.numPages),format=container.querySelector("#batch-format").value,scale=Number(container.querySelector("#batch-scale").value)||1.5,prefix=container.querySelector("#batch-prefix").value.trim()||"page";
        const blobs=[];
        for(const index of indices){const page=await pdf.getPage(index+1),viewport=page.getViewport({scale}),canvas=document.createElement("canvas");canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);await page.render({canvasContext:canvas.getContext("2d"),viewport}).promise;const blob=await new Promise(resolve=>canvas.toBlob(resolve,format==="png"?"image/png":"image/jpeg",0.92));blobs.push({name:`${prefix}-${String(index+1).padStart(3,"0")}.${format==="png"?"png":"jpg"}`,blob});}
        output.replaceChildren();
        blobs.forEach(({name,blob})=>{const button=document.createElement("button");button.type="button";button.className="btn btn-secondary";button.textContent=`Download ${name}`;button.onclick=()=>U.downloadBlob(name,blob,{preview:false});output.appendChild(button);});
        if(!blobs.length)output.textContent="No pages selected.";
      }catch(error){output.textContent=error.message||"Could not export PDF pages."; }
    };
  });
})();
