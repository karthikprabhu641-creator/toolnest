const PDF_TEXT_LIMIT = 70_000;
const PDF_STOP_WORDS = new Set("a an and are as at be been but by can did do for from had has have he her hers him his how i if in into is it its me more most my no not of on or our ours page she so than that the their them then there these they this to up us was we were what when where which who will with you your".split(" "));

function formatPdfAssistantPages(pages, limit = PDF_TEXT_LIMIT){
  const sections = [];
  let length = 0;
  let truncated = false;
  for(const page of pages){
    const content = String(page.text || "").trim();
    if(!content) continue;
    const section = `--- Page ${page.pageNumber} ---\n${content}`;
    const remaining = limit - length;
    if(remaining <= 0){
      truncated = true;
      break;
    }
    if(section.length > remaining){
      sections.push(section.slice(0, remaining));
      truncated = true;
      break;
    }
    sections.push(section);
    length += section.length + 2;
  }
  return {text:sections.join("\n\n"), truncated};
}

function splitPdfSentences(text){
  const sentences = [];
  let currentPage = null;
  for(const line of String(text || "").split(/\r?\n/)){
    const pageMatch = line.match(/^\s*---\s*Page\s+(\d+)\s*---\s*$/i);
    if(pageMatch){
      currentPage = Number(pageMatch[1]);
      continue;
    }
    const parts = line.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
    for(const part of parts){
      const sentence = part.trim();
      if(sentence) sentences.push({text:sentence, pageNumber:currentPage});
    }
  }
  return sentences;
}

function getPdfTerms(text){
  return String(text || "").toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [];
}

function getPdfKeywords(text, limit = 12){
  const counts = new Map();
  for(const word of getPdfTerms(text)){
    if(PDF_STOP_WORDS.has(word)) continue;
    counts.set(word, (counts.get(word) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a,b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word,count]) => `${word} (${count})`);
}

function summarizePdfText(text, limit = 7){
  const sentences = splitPdfSentences(text);
  if(!sentences.length) return "No readable sentences were found.";
  const formatSentence = item =>
    `${item.pageNumber ? `[Page ${item.pageNumber}] ` : ""}${item.text}`;
  if(sentences.length <= limit) return sentences.map(formatSentence).join("\n");
  const counts = new Map();
  for(const word of getPdfTerms(text)){
    if(PDF_STOP_WORDS.has(word)) continue;
    counts.set(word, (counts.get(word) || 0) + 1);
  }
  const ranked = sentences.map((item,index) => {
    const words = getPdfTerms(item.text).filter(word => !PDF_STOP_WORDS.has(word));
    const score = words.reduce((total,word) => total + Math.log1p(counts.get(word) || 0), 0) /
      Math.max(1, Math.sqrt(words.length));
    return {item,index,score};
  }).sort((a,b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .sort((a,b) => a.index - b.index);
  return ranked.map(({item}) => formatSentence(item)).join("\n");
}

function extractPdfActionItems(text){
  const cues = /\b(must|should|need to|required to|deadline|due by|submit|complete|send|prepare|review|contact|schedule|provide|ensure|please|action required)\b/i;
  const found = splitPdfSentences(text).filter(item => cues.test(item.text));
  if(!found.length) return "No likely action items were identified. Review the document manually.";
  return [...new Set(found.map(item => `${item.pageNumber ? `[Page ${item.pageNumber}] ` : ""}${item.text}`))]
    .slice(0, 30)
    .map((item,index) => `${index + 1}. ${item}`)
    .join("\n");
}

function findPdfPassages(text, query, limit = 5){
  const terms = [...new Set(getPdfTerms(query).filter(word => !PDF_STOP_WORDS.has(word)))];
  if(!terms.length) return "Enter a search term or a question with specific words.";
  const matches = splitPdfSentences(text).map((item,index) => {
    const sentenceTerms = new Set(getPdfTerms(item.text));
    const score = terms.reduce((total,term) => total + (sentenceTerms.has(term) ? 1 : 0), 0);
    return {item,index,score};
  }).filter(result => result.score > 0)
    .sort((a,b) => b.score - a.score || a.index - b.index)
    .slice(0, limit);
  if(!matches.length) return "No matching passage was found. Try different words from the document.";
  return matches.map(({item}) => `${item.pageNumber ? `[Page ${item.pageNumber}] ` : ""}${item.text}`).join("\n\n");
}

function analyzePdfText(text, operation, query = ""){
  if(operation === "summary") return summarizePdfText(text);
  if(operation === "key-points"){
    const summary = summarizePdfText(text, 10);
    const keywords = getPdfKeywords(text);
    return `Key sentences:\n${summary}\n\nFrequent terms:\n${keywords.length ? keywords.join(", ") : "No frequent terms found."}`;
  }
  if(operation === "action-items") return extractPdfActionItems(text);
  if(operation === "search") return findPdfPassages(text, query);
  throw new Error("Choose a supported local document task.");
}

window.KE.PdfAssistantCore = {
  analyzePdfText,
  extractPdfActionItems,
  findPdfPassages,
  formatPdfAssistantPages,
  getPdfKeywords,
  splitPdfSentences,
  summarizePdfText,
};

KE.registerTool("pdf-insights", function(container){
  container.innerHTML = `
    <div class="pdf-ai-privacy">
      <strong>Runs entirely in your browser</strong>
      <p>Text extraction and document insights stay on this device. No account, AI provider, API key, or document upload is used. Summaries and action-item suggestions are heuristic; verify them against the source.</p>
    </div>
    <div class="form-group">
      <label for="pdf-ai-file">Choose a text-based PDF</label>
      <input id="pdf-ai-file" type="file" accept="application/pdf,.pdf">
    </div>
    <div class="btn-row">
      <button type="button" class="btn btn-secondary" id="pdf-ai-extract">Extract text on this device</button>
      <span class="helper-text" id="pdf-ai-progress" role="status" aria-live="polite"></span>
    </div>
    <div class="form-group">
      <label for="pdf-ai-text">Extracted text with page references</label>
      <textarea id="pdf-ai-text" rows="9" placeholder="Choose a PDF and extract its text, or paste OCR text here."></textarea>
    </div>
    <p class="helper-text" id="pdf-ai-text-count">0 / 70,000 characters</p>
    <p class="helper-text" id="pdf-ai-text-note">Scanned PDFs may not contain selectable text. Run PDF OCR first, then paste its result here if needed.</p>
    <div class="form-row">
      <div class="form-group">
        <label for="pdf-ai-operation">Local task</label>
        <select id="pdf-ai-operation">
          <option value="summary">Create an extractive summary</option>
          <option value="key-points">Find key sentences and terms</option>
          <option value="action-items">Find possible action items</option>
          <option value="search">Find relevant passages</option>
        </select>
      </div>
      <div class="form-group pdf-ai-question hidden">
        <label for="pdf-ai-question">Search terms or question</label>
        <input id="pdf-ai-question" type="text" maxlength="1000" placeholder="What are the main deadlines?">
      </div>
    </div>
    <p class="helper-text" id="pdf-ai-task-note">These lightweight text heuristics do not generate or verify facts. Use page references to check important details in the original document.</p>
    <div class="btn-row">
      <button type="button" class="btn btn-accent" id="pdf-ai-run" disabled>Analyze locally</button>
      <button type="button" class="btn btn-ghost" id="pdf-ai-clear">Clear document text</button>
    </div>
    <div class="form-group">
      <label for="pdf-ai-result">Result</label>
      <textarea id="pdf-ai-result" rows="12" readonly placeholder="Your local analysis will appear here."></textarea>
    </div>
    <div class="btn-row">
      <button type="button" class="btn btn-secondary" id="pdf-ai-copy" disabled>Copy result</button>
      <button type="button" class="btn btn-secondary" id="pdf-ai-download" disabled>Download result</button>
    </div>
  `;

  const fileInput = container.querySelector("#pdf-ai-file");
  const extractButton = container.querySelector("#pdf-ai-extract");
  const progress = container.querySelector("#pdf-ai-progress");
  const textBox = container.querySelector("#pdf-ai-text");
  const textNote = container.querySelector("#pdf-ai-text-note");
  const textCount = container.querySelector("#pdf-ai-text-count");
  const operation = container.querySelector("#pdf-ai-operation");
  const questionGroup = container.querySelector(".pdf-ai-question");
  const runButton = container.querySelector("#pdf-ai-run");
  const resultBox = container.querySelector("#pdf-ai-result");
  const copyButton = container.querySelector("#pdf-ai-copy");
  const downloadButton = container.querySelector("#pdf-ai-download");
  let busy = false;
  let extractionId = 0;

  function updateRunButton(){
    runButton.disabled = busy || !textBox.value.trim() || textBox.value.length > PDF_TEXT_LIMIT;
  }
  function clearPreviousResult(){
    resultBox.value = "";
    copyButton.disabled = true;
    downloadButton.disabled = true;
  }
  function updateTaskFields(){
    questionGroup.classList.toggle("hidden", operation.value !== "search");
  }
  container._cleanup = () => { extractionId++; };
  operation.addEventListener("change", () => {
    updateTaskFields();
    clearPreviousResult();
  });
  updateTaskFields();

  fileInput.addEventListener("change", () => {
    extractionId++;
    busy = false;
    extractButton.disabled = false;
    textBox.disabled = false;
    textBox.value = "";
    clearPreviousResult();
    progress.textContent = "";
    textCount.textContent = "0 / 70,000 characters";
    textNote.textContent = "Scanned PDFs may not contain selectable text. Run PDF OCR first, then paste its result here.";
    updateRunButton();
  });
  textBox.addEventListener("input", () => {
    clearPreviousResult();
    textCount.textContent = `${textBox.value.length.toLocaleString()} / 70,000 characters`;
    textNote.textContent = textBox.value.length > PDF_TEXT_LIMIT
      ? `Trim the text to ${PDF_TEXT_LIMIT.toLocaleString()} characters or fewer.`
      : "Page labels help the local analysis show where matching passages came from.";
    updateRunButton();
  });

  extractButton.addEventListener("click", async () => {
    const file = fileInput.files && fileInput.files[0];
    if(!file){
      KE.Utils.toast("Choose a PDF first.", "error");
      return;
    }
    if(file.size > 100 * 1024 * 1024){
      KE.Utils.toast("This tool supports PDFs up to 100 MB. Use the other local PDF tools for larger files.", "error");
      return;
    }
    if(!window.pdfjsLib){
      KE.Utils.toast("PDF rendering library failed to load. Connect to the internet and retry.", "error");
      return;
    }
    const currentExtractionId = ++extractionId;
    busy = true;
    extractButton.disabled = true;
    textBox.disabled = true;
    updateRunButton();
    textBox.value = "";
    clearPreviousResult();
    progress.textContent = "Reading PDF pages locally…";
    try{
      if(!window.pdfjsLib.GlobalWorkerOptions.workerSrc){
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      }
      const pdf = await window.pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
      if(currentExtractionId !== extractionId) return;
      const pages = [];
      let totalTextLength = 0;
      let stoppedAtLimit = false;
      for(let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++){
        if(currentExtractionId !== extractionId) return;
        progress.textContent = `Extracting page ${pageNumber} of ${pdf.numPages} on this device…`;
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        if(currentExtractionId !== extractionId) return;
        let line = "";
        const lines = [];
        for(const item of content.items){
          if(!item || typeof item.str !== "string") continue;
          line += item.str;
          if(item.hasEOL){
            if(line.trim()) lines.push(line.trim());
            line = "";
          }else if(item.str && !/\s$/.test(item.str)){
            line += " ";
          }
        }
        if(line.trim()) lines.push(line.trim());
        pages.push({pageNumber, text:lines.join("\n")});
        if(typeof page.cleanup === "function") page.cleanup();
        totalTextLength += lines.join("\n").length;
        if(totalTextLength >= PDF_TEXT_LIMIT){
          stoppedAtLimit = pageNumber < pdf.numPages;
          break;
        }
      }
      const formatted = formatPdfAssistantPages(pages);
      textBox.value = formatted.text;
      textCount.textContent = `${textBox.value.length.toLocaleString()} / 70,000 characters`;
      if(!formatted.text){
        progress.textContent = "No selectable text was found. Use PDF OCR for a scanned document.";
        textNote.textContent = "This PDF appears to be image-only. Run PDF OCR, then paste the recognized text here.";
      }else{
        const truncated = formatted.truncated || stoppedAtLimit;
        progress.textContent = truncated
          ? `Text extracted from ${pages.length} page(s), limited to ${PDF_TEXT_LIMIT.toLocaleString()} characters.`
          : `Text extracted locally from ${pages.length} page(s).`;
        textNote.textContent = truncated
          ? "Only the beginning of this long document is included. Check the preview and refine the text if needed."
          : "Review the extracted text. Page labels are retained in the local results.";
      }
    }catch(error){
      if(currentExtractionId === extractionId){
        console.error("Could not extract PDF text locally:", error);
        progress.textContent = error.message || "Could not read this PDF.";
      }
    }finally{
      if(currentExtractionId === extractionId){
        busy = false;
        extractButton.disabled = false;
        textBox.disabled = false;
        updateRunButton();
      }
    }
  });

  runButton.addEventListener("click", () => {
    if(textBox.value.length > PDF_TEXT_LIMIT){
      KE.Utils.toast(`Reduce the document text to ${PDF_TEXT_LIMIT.toLocaleString()} characters or fewer.`, "error");
      return;
    }
    if(!textBox.value.trim()){
      KE.Utils.toast("Extract or enter document text first.", "error");
      return;
    }
    const query = container.querySelector("#pdf-ai-question").value.trim();
    if(operation.value === "search" && !query){
      KE.Utils.toast("Enter search terms or a question first.", "error");
      return;
    }
    clearPreviousResult();
    try{
      resultBox.value = analyzePdfText(textBox.value, operation.value, query);
      copyButton.disabled = false;
      downloadButton.disabled = false;
      progress.textContent = "Complete. Verify important details against the source document.";
    }catch(error){
      progress.textContent = error.message || "Could not analyze the document text.";
    }
  });

  container.querySelector("#pdf-ai-clear").addEventListener("click", () => {
    extractionId++;
    busy = false;
    extractButton.disabled = false;
    textBox.disabled = false;
    fileInput.value = "";
    textBox.value = "";
    textCount.textContent = "0 / 70,000 characters";
    textNote.textContent = "Scanned PDFs may not contain selectable text. Run PDF OCR first, then paste its result here.";
    clearPreviousResult();
    progress.textContent = "Document text cleared from this page.";
    updateRunButton();
  });
  copyButton.addEventListener("click", async () => {
    if(!resultBox.value) return;
    try{
      await KE.Utils.copyToClipboard(resultBox.value);
      KE.Utils.toast("Local analysis copied.", "success");
    }catch(error){
      KE.Utils.toast(error.message || "Could not copy the result.", "error");
    }
  });
  downloadButton.addEventListener("click", () => {
    if(resultBox.value) KE.Utils.downloadText("pdf-insights-result.txt", resultBox.value);
  });
});
