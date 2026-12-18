/* ============================================
   KE Tools — Resume Builder
   ============================================ */
window.KE = window.KE || {};

KE.registerTool("resume-builder", function(container){
  const U = KE.Utils;
  const sections = {
    education:{
      title:"Education",
      fields:[
        {key:"qualification",label:"Degree or qualification",placeholder:"B.Sc. Computer Science"},
        {key:"institution",label:"School or institution",placeholder:"University or college"},
        {key:"dates",label:"Dates",placeholder:"2023 – 2027"},
        {key:"details",label:"Highlights",multiline:true,placeholder:"Relevant coursework, honors, or achievements (one per line)"},
      ],
    },
    experience:{
      title:"Experience",
      fields:[
        {key:"role",label:"Role",placeholder:"Intern"},
        {key:"organization",label:"Organization",placeholder:"Company or group"},
        {key:"dates",label:"Dates",placeholder:"Jun 2025 – Aug 2025"},
        {key:"details",label:"Achievements",multiline:true,placeholder:"Describe contributions or results (one per line)"},
      ],
    },
    projects:{
      title:"Projects",
      fields:[
        {key:"name",label:"Project name",placeholder:"Campus events app"},
        {key:"technologies",label:"Technologies",placeholder:"JavaScript, Node.js"},
        {key:"details",label:"What you built",multiline:true,placeholder:"Describe the project and its impact"},
      ],
    },
    certifications:{
      title:"Certifications",
      fields:[
        {key:"name",label:"Certification",placeholder:"AWS Cloud Practitioner"},
        {key:"organization",label:"Issuing organization",placeholder:"Amazon Web Services"},
        {key:"dates",label:"Date or expiry",placeholder:"2025"},
        {key:"details",label:"Details",multiline:true,placeholder:"Credential ID or relevant details"},
      ],
    },
    volunteering:{
      title:"Volunteering",
      fields:[
        {key:"role",label:"Role",placeholder:"Volunteer tutor"},
        {key:"organization",label:"Organization",placeholder:"Community learning center"},
        {key:"dates",label:"Dates",placeholder:"2024 – Present"},
        {key:"details",label:"Contributions",multiline:true,placeholder:"Describe your contributions (one per line)"},
      ],
    },
    awards:{
      title:"Awards",
      fields:[
        {key:"name",label:"Award",placeholder:"Dean's List"},
        {key:"organization",label:"Organization",placeholder:"University"},
        {key:"dates",label:"Date",placeholder:"2025"},
        {key:"details",label:"Details",multiline:true,placeholder:"Why it was awarded or selection criteria"},
      ],
    },
  };
  const sectionOrder = ["summary", ...Object.keys(sections), "skills"];
  const defaultTemplate = "classic";
  const themeAccent = window.getComputedStyle
    ? window.getComputedStyle(document.documentElement).getPropertyValue("--blue").trim()
    : "";
  const defaultAccent = /^#[\da-f]{6}$/i.test(themeAccent) ? themeAccent : "#df6647";
  let entrySequence = 0;
  let photoDataUrl = "";
  let photoRevision = 0;

  container.innerHTML = `
    <div class="resume-builder-toolbar">
      <p class="helper-text">Choose a template, customize the design, and use Print / Save PDF to export.</p>
      <div class="btn-row">
        <button type="button" class="btn btn-accent" id="resume-print">Print / Save PDF</button>
        <button type="button" class="btn btn-ghost" id="resume-clear">Clear form</button>
      </div>
    </div>
    <div class="resume-builder-layout">
      <div class="resume-builder-form">
        <section class="resume-builder-group">
          <h3>Design and template</h3>
          <div class="form-row">
            <div class="form-group"><label for="resume-template">Template</label><select id="resume-template">
              <option value="classic">Classic</option><option value="modern">Modern</option>
              <option value="minimal">Minimal</option><option value="academic">Academic</option>
              <option value="ats">ATS-friendly</option>
            </select></div>
            <div class="form-group"><label for="resume-accent">Accent color</label><input id="resume-accent" type="color" value="${defaultAccent}"></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label for="resume-font">Font</label><select id="resume-font">
              <option value="Arial, Helvetica, sans-serif">Arial</option>
              <option value="Georgia, 'Times New Roman', serif">Georgia</option>
              <option value="'Trebuchet MS', Arial, sans-serif">Trebuchet</option>
            </select></div>
            <div class="form-group"><label for="resume-density">Text size</label><select id="resume-density">
              <option value="compact">Compact</option><option value="regular" selected>Regular</option>
              <option value="large">Large</option>
            </select></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label for="resume-photo">Profile photo (optional, max 5 MB)</label><input id="resume-photo" type="file" accept="image/png,image/jpeg,image/webp"></div>
            <div class="form-group resume-photo-action"><label>&nbsp;</label><button type="button" class="btn btn-ghost btn-sm" id="resume-photo-remove" disabled>Remove photo</button></div>
          </div>
        </section>
        <section class="resume-builder-group">
          <h3>Personal details</h3>
          <div class="form-row">
            <div class="form-group"><label for="resume-name">Full name</label><input id="resume-name" type="text" autocomplete="name" placeholder="Your name"></div>
            <div class="form-group"><label for="resume-headline">Headline</label><input id="resume-headline" type="text" placeholder="Student / aspiring role"></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label for="resume-email">Email</label><input id="resume-email" type="email" autocomplete="email" placeholder="you@example.com"></div>
            <div class="form-group"><label for="resume-phone">Phone</label><input id="resume-phone" type="tel" autocomplete="tel" placeholder="+1 555 0100"></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label for="resume-location">Location</label><input id="resume-location" type="text" autocomplete="address-level2" placeholder="City, Country"></div>
            <div class="form-group"><label for="resume-link">Portfolio or LinkedIn</label><input id="resume-link" type="text" placeholder="https://..."></div>
          </div>
        </section>
        <section class="resume-builder-group" data-resume-section="summary">
          <div class="resume-builder-group-heading"><h3>Summary</h3></div>
          <div class="form-row">
            <div class="form-group"><label for="resume-summary-title">Section heading</label><input id="resume-summary-title" type="text" value="Summary"></div>
            <div class="form-group"><label for="resume-summary">Summary</label><textarea id="resume-summary" rows="4" placeholder="A short introduction highlighting your strengths and goals"></textarea></div>
          </div>
        </section>
        <section class="resume-builder-group" data-resume-section="education">
          <div class="resume-builder-group-heading"><input class="resume-section-title" type="text" data-resume-title="education" aria-label="Education section title" value="Education"><div class="resume-section-actions"><button type="button" class="btn btn-ghost btn-sm" data-resume-move="up" data-resume-type="education" aria-label="Move education section up" title="Move up">↑</button><button type="button" class="btn btn-ghost btn-sm" data-resume-move="down" data-resume-type="education" aria-label="Move education section down" title="Move down">↓</button><button type="button" class="btn btn-secondary btn-sm" data-resume-add="education">Add education</button></div></div>
          <div class="resume-entry-list" data-resume-list="education"></div>
        </section>
        <section class="resume-builder-group" data-resume-section="experience">
          <div class="resume-builder-group-heading"><input class="resume-section-title" type="text" data-resume-title="experience" aria-label="Experience section title" value="Experience"><div class="resume-section-actions"><button type="button" class="btn btn-ghost btn-sm" data-resume-move="up" data-resume-type="experience" aria-label="Move experience section up" title="Move up">↑</button><button type="button" class="btn btn-ghost btn-sm" data-resume-move="down" data-resume-type="experience" aria-label="Move experience section down" title="Move down">↓</button><button type="button" class="btn btn-secondary btn-sm" data-resume-add="experience">Add experience</button></div></div>
          <div class="resume-entry-list" data-resume-list="experience"></div>
        </section>
        <section class="resume-builder-group" data-resume-section="projects">
          <div class="resume-builder-group-heading"><input class="resume-section-title" type="text" data-resume-title="projects" aria-label="Projects section title" value="Projects"><div class="resume-section-actions"><button type="button" class="btn btn-ghost btn-sm" data-resume-move="up" data-resume-type="projects" aria-label="Move projects section up" title="Move up">↑</button><button type="button" class="btn btn-ghost btn-sm" data-resume-move="down" data-resume-type="projects" aria-label="Move projects section down" title="Move down">↓</button><button type="button" class="btn btn-secondary btn-sm" data-resume-add="projects">Add project</button></div></div>
          <div class="resume-entry-list" data-resume-list="projects"></div>
        </section>
        <section class="resume-builder-group" data-resume-section="certifications">
          <div class="resume-builder-group-heading"><input class="resume-section-title" type="text" data-resume-title="certifications" aria-label="Certifications section title" value="Certifications"><div class="resume-section-actions"><button type="button" class="btn btn-ghost btn-sm" data-resume-move="up" data-resume-type="certifications" aria-label="Move certifications section up" title="Move up">↑</button><button type="button" class="btn btn-ghost btn-sm" data-resume-move="down" data-resume-type="certifications" aria-label="Move certifications section down" title="Move down">↓</button><button type="button" class="btn btn-secondary btn-sm" data-resume-add="certifications">Add certification</button></div></div>
          <div class="resume-entry-list" data-resume-list="certifications"></div>
        </section>
        <section class="resume-builder-group" data-resume-section="volunteering">
          <div class="resume-builder-group-heading"><input class="resume-section-title" type="text" data-resume-title="volunteering" aria-label="Volunteering section title" value="Volunteering"><div class="resume-section-actions"><button type="button" class="btn btn-ghost btn-sm" data-resume-move="up" data-resume-type="volunteering" aria-label="Move volunteering section up" title="Move up">↑</button><button type="button" class="btn btn-ghost btn-sm" data-resume-move="down" data-resume-type="volunteering" aria-label="Move volunteering section down" title="Move down">↓</button><button type="button" class="btn btn-secondary btn-sm" data-resume-add="volunteering">Add volunteering</button></div></div>
          <div class="resume-entry-list" data-resume-list="volunteering"></div>
        </section>
        <section class="resume-builder-group" data-resume-section="awards">
          <div class="resume-builder-group-heading"><input class="resume-section-title" type="text" data-resume-title="awards" aria-label="Awards section title" value="Awards"><div class="resume-section-actions"><button type="button" class="btn btn-ghost btn-sm" data-resume-move="up" data-resume-type="awards" aria-label="Move awards section up" title="Move up">↑</button><button type="button" class="btn btn-ghost btn-sm" data-resume-move="down" data-resume-type="awards" aria-label="Move awards section down" title="Move down">↓</button><button type="button" class="btn btn-secondary btn-sm" data-resume-add="awards">Add award</button></div></div>
          <div class="resume-entry-list" data-resume-list="awards"></div>
        </section>
        <section class="resume-builder-group" data-resume-section="skills">
          <h3>Skills</h3>
          <div class="form-group"><label for="resume-skills-title">Section heading</label><input id="resume-skills-title" type="text" value="Skills"></div>
          <div class="form-group"><label for="resume-skills">Skills</label><textarea id="resume-skills" rows="3" placeholder="Separate skills with commas or new lines"></textarea></div>
        </section>
      </div>
      <article id="resume-builder-print" class="resume-page" aria-label="Resume preview"></article>
    </div>
  `;

  function createEntry(type){
    const config = sections[type];
    const prefix = `resume-${type}-${++entrySequence}`;
    const fields = config.fields.map(field => {
      const id = `${prefix}-${field.key}`;
      if(field.multiline){
        return `<div class="form-group resume-entry-wide"><label for="${id}">${field.label}</label><textarea id="${id}" data-field="${field.key}" rows="3" placeholder="${field.placeholder}"></textarea></div>`;
      }
      return `<div class="form-group"><label for="${id}">${field.label}</label><input id="${id}" data-field="${field.key}" type="text" placeholder="${field.placeholder}"></div>`;
    }).join("");
    const entry = document.createElement("div");
    entry.className = "resume-entry";
    entry.innerHTML = `<div class="form-row">${fields}</div><button type="button" class="btn btn-ghost btn-sm resume-entry-remove" data-resume-remove aria-label="Remove ${config.title.toLowerCase()} entry">Remove entry</button>`;
    return entry;
  }

  function addText(parent, tag, text, className){
    const value = String(text || "").trim();
    if(!value) return null;
    const node = document.createElement(tag);
    if(className) node.className = className;
    node.textContent = value;
    parent.appendChild(node);
    return node;
  }

  function collectEntries(type){
    const list = container.querySelector(`[data-resume-list="${type}"]`);
    return Array.from(list.querySelectorAll(".resume-entry"), entry => {
      const values = {};
      sections[type].fields.forEach(field => {
        values[field.key] = entry.querySelector(`[data-field="${field.key}"]`).value.trim();
      });
      return values;
    }).filter(values => Object.values(values).some(Boolean));
  }

  function addResumeSection(preview, title, type){
    const entries = collectEntries(type);
    if(!entries.length) return;
    const section = document.createElement("section");
    section.className = "resume-preview-section";
    applyPreviewSectionSettings(section, type);
    addText(section, "h2", title);
    entries.forEach(item => {
      const row = document.createElement("div");
      row.className = "resume-preview-entry";
      const heading = document.createElement("div");
      heading.className = "resume-preview-entry-heading";
      const primary = type === "education" ? item.qualification || item.institution
        : type === "experience" || type === "volunteering" ? item.role || item.organization : item.name;
      addText(heading, "h3", primary);
      addText(heading, "span", item.dates, "resume-preview-dates");
      row.appendChild(heading);
      const secondary = type === "education" && item.qualification && item.institution
        ? item.institution
        : (type === "experience" || type === "volunteering") && item.role && item.organization
          ? item.organization
          : type === "projects" ? item.technologies
            : (type === "certifications" || type === "awards") ? item.organization : "";
      addText(row, "p", secondary, "resume-preview-subtitle");
      const details = item.details.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      if(details.length){
        const list = document.createElement("ul");
        details.forEach(detail => addText(list, "li", detail));
        row.appendChild(list);
      }
      section.appendChild(row);
    });
    preview.appendChild(section);
  }

  function applyPreviewSectionSettings(section, type){
    const breakBefore = container.querySelector(`[data-resume-break="${type}"]`);
    if(breakBefore && breakBefore.checked) section.classList.add("resume-page-break-before");
  }

  function createSectionManagement(section, type, title){
    section.dataset.resumeSection = type;
    let heading = section.querySelector(".resume-builder-group-heading");
    let actions;
    if(!heading){
      heading = document.createElement("div");
      heading.className = "resume-builder-group-heading";
      const headingTitle = section.querySelector("h3");
      if(headingTitle) heading.appendChild(headingTitle);
      actions = document.createElement("div");
      actions.className = "resume-section-actions";
      heading.appendChild(actions);
      section.insertBefore(heading, section.firstChild);
    }else{
      actions = heading.querySelector(".resume-section-actions");
    }

    if(!actions){
      actions = document.createElement("div");
      actions.className = "resume-section-actions";
      heading.appendChild(actions);
    }
    if(!actions.querySelector(`[data-resume-move][data-resume-type="${type}"]`)){
      ["up", "down"].forEach(direction => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "btn btn-ghost btn-sm";
        button.dataset.resumeMove = direction;
        button.dataset.resumeType = type;
        button.setAttribute("aria-label", `Move ${title.toLowerCase()} section ${direction}`);
        button.title = direction === "up" ? "Move up" : "Move down";
        button.textContent = direction === "up" ? "↑" : "↓";
        actions.appendChild(button);
      });
    }

    const visibleLabel = document.createElement("label");
    visibleLabel.className = "resume-section-setting";
    const visible = document.createElement("input");
    visible.type = "checkbox";
    visible.checked = true;
    visible.dataset.resumeVisible = type;
    visible.setAttribute("aria-label", `Show ${title.toLowerCase()} section`);
    visibleLabel.append(visible, document.createTextNode(" Show"));

    const breakLabel = document.createElement("label");
    breakLabel.className = "resume-section-setting";
    const breakBefore = document.createElement("input");
    breakBefore.type = "checkbox";
    breakBefore.dataset.resumeBreak = type;
    breakBefore.setAttribute("aria-label", `Start ${title.toLowerCase()} on a new page when printing`);
    breakLabel.append(breakBefore, document.createTextNode(" New page"));
    actions.append(visibleLabel, breakLabel);
  }

  createSectionManagement(container.querySelector('[data-resume-section="summary"]'), "summary", "Summary");
  createSectionManagement(container.querySelector('[data-resume-section="skills"]'), "skills", "Skills");
  Object.keys(sections).forEach(type => {
    createSectionManagement(container.querySelector(`[data-resume-section="${type}"]`), type, sections[type].title);
  });

  function updatePreview(){
    const preview = container.querySelector("#resume-builder-print");
    preview.replaceChildren();
    preview.dataset.template = container.querySelector("#resume-template").value;
    preview.dataset.density = container.querySelector("#resume-density").value;
    preview.style.setProperty("--resume-accent", container.querySelector("#resume-accent").value);
    preview.style.fontFamily = container.querySelector("#resume-font").value;
    const header = document.createElement("header");
    header.className = "resume-page-header";
    const headerContent = document.createElement("div");
    headerContent.className = "resume-page-header-content";
    addText(headerContent, "h1", container.querySelector("#resume-name").value || "Your Name", "resume-preview-name");
    addText(headerContent, "p", container.querySelector("#resume-headline").value || "Student Resume", "resume-preview-headline");
    const contact = [
      container.querySelector("#resume-email").value,
      container.querySelector("#resume-phone").value,
      container.querySelector("#resume-location").value,
      container.querySelector("#resume-link").value,
    ].map(value => value.trim()).filter(Boolean);
    addText(headerContent, "p", contact.join("  |  "), "resume-preview-contact");
    if(photoDataUrl){
      const photo = document.createElement("img");
      photo.className = "resume-preview-photo";
      photo.src = photoDataUrl;
      photo.alt = "Profile";
      header.appendChild(photo);
    }
    header.appendChild(headerContent);
    preview.appendChild(header);

    sectionOrder.forEach(type => {
      if(!container.querySelector(`[data-resume-visible="${type}"]`).checked) return;
      if(type === "summary"){
        const summary = container.querySelector("#resume-summary").value.trim();
        if(!summary) return;
        const section = document.createElement("section");
        section.className = "resume-preview-section";
        applyPreviewSectionSettings(section, type);
        addText(section, "h2", container.querySelector("#resume-summary-title").value || "Summary");
        addText(section, "p", summary, "resume-preview-summary");
        preview.appendChild(section);
        return;
      }
      if(type === "skills"){
        const skills = container.querySelector("#resume-skills").value
          .split(/[,\n;]/).map(skill => skill.trim()).filter(Boolean);
        if(!skills.length) return;
        const section = document.createElement("section");
        section.className = "resume-preview-section";
        applyPreviewSectionSettings(section, type);
        addText(section, "h2", container.querySelector("#resume-skills-title").value || "Skills");
        addText(section, "p", skills.join("  ·  "), "resume-preview-skills");
        preview.appendChild(section);
        return;
      }
      const titleInput = container.querySelector(`[data-resume-title="${type}"]`);
      addResumeSection(preview, titleInput.value.trim() || sections[type].title, type);
    });

  }

  Object.keys(sections).forEach(type => {
    container.querySelector(`[data-resume-list="${type}"]`).appendChild(createEntry(type));
  });
  function updateSectionOrderButtons(){
    sectionOrder.forEach((type, index) => {
      const up = container.querySelector(`[data-resume-move="up"][data-resume-type="${type}"]`);
      const down = container.querySelector(`[data-resume-move="down"][data-resume-type="${type}"]`);
      up.disabled = index === 0;
      down.disabled = index === sectionOrder.length - 1;
    });
  }

  container.addEventListener("input", updatePreview);
  container.addEventListener("change", event => {
    if(event.target instanceof HTMLInputElement && (event.target.matches("[data-resume-visible]") || event.target.matches("[data-resume-break]"))) updatePreview();
  });
  ["#resume-template", "#resume-accent", "#resume-font", "#resume-density"].forEach(selector => {
    container.querySelector(selector).addEventListener("change", updatePreview);
  });
  container.addEventListener("click", event => {
    if(!(event.target instanceof Element)) return;
    const moveButton = event.target.closest("[data-resume-move]");
    if(moveButton){
      const index = sectionOrder.indexOf(moveButton.dataset.resumeType);
      const target = moveButton.dataset.resumeMove === "up" ? index - 1 : index + 1;
      if(index >= 0 && target >= 0 && target < sectionOrder.length){
        [sectionOrder[index], sectionOrder[target]] = [sectionOrder[target], sectionOrder[index]];
        updateSectionOrderButtons();
        updatePreview();
      }
      return;
    }
    const addButton = event.target.closest("[data-resume-add]");
    if(addButton){
      const type = addButton.dataset.resumeAdd;
      const list = container.querySelector(`[data-resume-list="${type}"]`);
      if(sections[type] && list) list.appendChild(createEntry(type));
      updatePreview();
      return;
    }
    const removeButton = event.target.closest("[data-resume-remove]");
    if(removeButton){
      const entry = removeButton.closest(".resume-entry");
      if(entry) entry.remove();
      updatePreview();
    }
  });
  container.querySelector("#resume-photo").addEventListener("change", async event => {
    const file = event.target.files[0];
    if(!file) return;
    const revision = ++photoRevision;
    if(!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024){
      event.target.value = "";
      U.toast("Choose a PNG, JPEG, or WebP photo smaller than 5 MB.", "error");
      return;
    }
    try{
      const dataUrl = await U.readFileAsDataURL(file);
      await U.loadImage(dataUrl);
      if(revision !== photoRevision) return;
      photoDataUrl = dataUrl;
      container.querySelector("#resume-photo-remove").disabled = false;
      updatePreview();
    }catch(error){
      if(revision !== photoRevision) return;
      photoDataUrl = "";
      event.target.value = "";
      U.toast(error.message || "Could not load that photo.", "error");
    }
  });
  container.querySelector("#resume-photo-remove").addEventListener("click", () => {
    photoRevision++;
    photoDataUrl = "";
    container.querySelector("#resume-photo").value = "";
    container.querySelector("#resume-photo-remove").disabled = true;
    updatePreview();
  });
  container.querySelector("#resume-print").addEventListener("click", () => window.print());
  container.querySelector("#resume-clear").addEventListener("click", () => {
    photoRevision++;
    container.querySelectorAll(".resume-builder-form input, .resume-builder-form textarea")
      .forEach(field => { field.value = ""; });
    container.querySelector("#resume-template").value = defaultTemplate;
    container.querySelector("#resume-accent").value = defaultAccent;
    container.querySelector("#resume-font").value = "Arial, Helvetica, sans-serif";
    container.querySelector("#resume-density").value = "regular";
    container.querySelector("#resume-summary-title").value = "Summary";
    container.querySelector("#resume-skills-title").value = "Skills";
    container.querySelectorAll("[data-resume-visible]").forEach(field => { field.checked = true; });
    container.querySelectorAll("[data-resume-break]").forEach(field => { field.checked = false; });
    Object.keys(sections).forEach(type => {
      container.querySelector(`[data-resume-title="${type}"]`).value = sections[type].title;
    });
    photoDataUrl = "";
    container.querySelector("#resume-photo-remove").disabled = true;
    sectionOrder.splice(0, sectionOrder.length, "summary", ...Object.keys(sections), "skills");
    updateSectionOrderButtons();
    Object.keys(sections).forEach(type => {
      const list = container.querySelector(`[data-resume-list="${type}"]`);
      list.replaceChildren(createEntry(type));
    });
    updatePreview();
  });
  updateSectionOrderButtons();
  updatePreview();
});
