KE.registerTool("pdf-studio", function(container){
  const workflows = [
    {
      title:"Organize pages and files",
      description:"Combine PDFs, split documents, extract pages, reorder, rotate, or remove pages.",
      tools:["merge","split","extract","reorder","rotate-pdf","delete-pages","pdf-reverse-pages"],
    },
    {
      title:"Edit and protect",
      description:"Annotate pages, create documents, compress files, scan pages, or add an open password.",
      tools:["pdf-editor","write-document","pdf-compress","scan-to-pdf","pdf-password-protect"],
    },
    {
      title:"Convert and export",
      description:"Move between PDF and images, standardize page sizes, or export selected pages in batches.",
      tools:["images-to-pdf","pdf-to-images","pdf-page-size-normalizer","pdf-batch-page-exporter","pdf-scan-deskewer"],
    },
    {
      title:"Extract and inspect",
      description:"Recognize scanned text, extract tables, links, attachments, form fields, or compare versions.",
      tools:["pdf-ocr","pdf-table-extractor","pdf-link-extractor","pdf-attachment-extractor","pdf-form-field-finder","pdf-form-filler","pdf-text-redactor","pdf-compare","pdf-metadata","pdf-watermark","pdf-page-numbers","pdf-info"],
    },
    {
      title:"Understand your document",
      description:"Create a local extractive summary, find likely action items, or search for passages with page references.",
      tools:["pdf-insights"],
    },
  ];

  container.innerHTML = `
    <section class="pdf-studio-intro">
      <p class="helper-text">PDF text processing stays on this device. No AI provider or per-use service is required.</p>
      <label class="form-group" for="pdf-studio-search">Find a PDF task</label>
      <input id="pdf-studio-search" type="search" placeholder="Try “combine”, “OCR”, or “summary”" autocomplete="off">
    </section>
    <div class="pdf-studio-workflows" id="pdf-studio-workflows"></div>
    <p class="helper-text pdf-studio-empty" id="pdf-studio-empty" hidden>No matching PDF tasks. Try a different search.</p>
  `;
  const search = container.querySelector("#pdf-studio-search");
  const list = container.querySelector("#pdf-studio-workflows");
  const empty = container.querySelector("#pdf-studio-empty");
  const toolMap = new Map(KE.Registry.filter(tool => tool.cat === "pdf").map(tool => [tool.id, tool]));
  const cards = [];

  workflows.forEach(workflow => {
    const tools = workflow.tools.map(id => toolMap.get(id)).filter(Boolean);
    if(!tools.length) return;
    const section = document.createElement("section");
    section.className = "pdf-studio-workflow";
    section.append(
      KE.Utils.el("h3", {}, workflow.title),
      KE.Utils.el("p", {class:"helper-text"}, workflow.description),
    );
    const grid = document.createElement("div");
    grid.className = "pdf-studio-tool-grid";
    tools.forEach(tool => {
      const card = KE.Utils.el("button", {
        type:"button",
        class:"pdf-studio-tool",
        onclick:() => { location.hash = `#/${tool.id}`; },
      }, [
        KE.Utils.el("strong", {}, tool.name),
        KE.Utils.el("span", {}, tool.kw),
      ]);
      const searchText = `${tool.name} ${tool.kw} ${workflow.title} ${workflow.description}`.toLowerCase();
      cards.push({card, section, searchText});
      grid.appendChild(card);
    });
    section.appendChild(grid);
    list.appendChild(section);
  });

  search.addEventListener("input", () => {
    const query = search.value.trim().toLowerCase();
    const sectionVisibility = new Map();
    cards.forEach(({card, section, searchText}) => {
      const visible = !query || searchText.includes(query);
      card.hidden = !visible;
      sectionVisibility.set(section, (sectionVisibility.get(section) || false) || visible);
    });
    sectionVisibility.forEach((visible, section) => { section.hidden = !visible; });
    empty.hidden = cards.some(({card}) => !card.hidden);
  });
});
