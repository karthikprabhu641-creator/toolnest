/* ============================================
   KE Tools — Resume Builder
   ============================================ */
window.KE = window.KE || {};

KE.registerTool("resume-builder", function(container){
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
  };
  let entrySequence = 0;

  container.innerHTML = `
    <div class="resume-builder-toolbar">
      <p class="helper-text">Fill in the sections you want. Choose Print / Save PDF to export your resume.</p>
      <div class="btn-row">
        <button type="button" class="btn btn-accent" id="resume-print">Print / Save PDF</button>
        <button type="button" class="btn btn-ghost" id="resume-clear">Clear form</button>
      </div>
    </div>
    <div class="resume-builder-layout">
      <div class="resume-builder-form">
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
          <div class="form-group"><label for="resume-summary">Summary</label><textarea id="resume-summary" rows="4" placeholder="A short introduction highlighting your strengths and goals"></textarea></div>
        </section>
        <section class="resume-builder-group" data-resume-section="education">
          <div class="resume-builder-group-heading"><h3>Education</h3><button type="button" class="btn btn-secondary btn-sm" data-resume-add="education">Add education</button></div>
          <div class="resume-entry-list" data-resume-list="education"></div>
        </section>
        <section class="resume-builder-group" data-resume-section="experience">
          <div class="resume-builder-group-heading"><h3>Experience</h3><button type="button" class="btn btn-secondary btn-sm" data-resume-add="experience">Add experience</button></div>
          <div class="resume-entry-list" data-resume-list="experience"></div>
        </section>
        <section class="resume-builder-group" data-resume-section="projects">
          <div class="resume-builder-group-heading"><h3>Projects</h3><button type="button" class="btn btn-secondary btn-sm" data-resume-add="projects">Add project</button></div>
          <div class="resume-entry-list" data-resume-list="projects"></div>
        </section>
        <section class="resume-builder-group">
          <h3>Skills</h3>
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
    addText(section, "h2", title);
    entries.forEach(item => {
      const row = document.createElement("div");
      row.className = "resume-preview-entry";
      const heading = document.createElement("div");
      heading.className = "resume-preview-entry-heading";
      const primary = type === "education" ? item.qualification || item.institution
        : type === "experience" ? item.role || item.organization : item.name;
      addText(heading, "h3", primary);
      addText(heading, "span", item.dates, "resume-preview-dates");
      row.appendChild(heading);
      const secondary = type === "education" && item.qualification && item.institution
        ? item.institution
        : type === "experience" && item.role && item.organization
          ? item.organization
          : type === "projects" ? item.technologies : "";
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

  function updatePreview(){
    const preview = container.querySelector("#resume-builder-print");
    preview.replaceChildren();
    const header = document.createElement("header");
    header.className = "resume-page-header";
    addText(header, "h1", container.querySelector("#resume-name").value || "Your Name", "resume-preview-name");
    addText(header, "p", container.querySelector("#resume-headline").value || "Student Resume", "resume-preview-headline");
    const contact = [
      container.querySelector("#resume-email").value,
      container.querySelector("#resume-phone").value,
      container.querySelector("#resume-location").value,
      container.querySelector("#resume-link").value,
    ].map(value => value.trim()).filter(Boolean);
    addText(header, "p", contact.join("  |  "), "resume-preview-contact");
    preview.appendChild(header);

    const summary = container.querySelector("#resume-summary").value.trim();
    if(summary){
      const section = document.createElement("section");
      section.className = "resume-preview-section";
      addText(section, "h2", "Summary");
      addText(section, "p", summary, "resume-preview-summary");
      preview.appendChild(section);
    }

    addResumeSection(preview, "Education", "education");
    addResumeSection(preview, "Experience", "experience");
    addResumeSection(preview, "Projects", "projects");

    const skills = container.querySelector("#resume-skills").value
      .split(/[,\n;]/).map(skill => skill.trim()).filter(Boolean);
    if(skills.length){
      const section = document.createElement("section");
      section.className = "resume-preview-section";
      addText(section, "h2", "Skills");
      addText(section, "p", skills.join("  ·  "), "resume-preview-skills");
      preview.appendChild(section);
    }
  }

  Object.keys(sections).forEach(type => {
    container.querySelector(`[data-resume-list="${type}"]`).appendChild(createEntry(type));
  });
  container.addEventListener("input", updatePreview);
  container.addEventListener("click", event => {
    if(!(event.target instanceof Element)) return;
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
  container.querySelector("#resume-print").addEventListener("click", () => window.print());
  container.querySelector("#resume-clear").addEventListener("click", () => {
    container.querySelectorAll(".resume-builder-form input, .resume-builder-form textarea")
      .forEach(field => { field.value = ""; });
    Object.keys(sections).forEach(type => {
      const list = container.querySelector(`[data-resume-list="${type}"]`);
      list.replaceChildren(createEntry(type));
    });
    updatePreview();
  });
  updatePreview();
});
