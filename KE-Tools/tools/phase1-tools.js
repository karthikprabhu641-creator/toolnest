/* ToolNest Phase 1 tools: Student, Developer, Time & Date, and Text & Language. */
window.KE = window.KE || {};

(function(){
  const U = KE.Utils;

  function registerSimpleText(id, title, label, placeholder, actionLabel, transform, textareaLines){
    KE.registerTool(id, function(container){
      container.innerHTML = `
        <div class="form-group">
          <label for="${id}-input">${U.escapeHtml(label)}</label>
          <textarea id="${id}-input" placeholder="${U.escapeHtml(placeholder)}" ${textareaLines ? `style="min-height:${textareaLines}px"` : ""}></textarea>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-accent" id="${id}-run">${U.escapeHtml(actionLabel)}</button>
          <button type="button" class="btn btn-secondary" id="${id}-copy">Copy result</button>
        </div>
        <div class="form-group" style="margin-top:14px">
          <label for="${id}-output">Result</label>
          <textarea id="${id}-output" readonly></textarea>
        </div>`;
      const input = container.querySelector(`#${id}-input`);
      const output = container.querySelector(`#${id}-output`);
      container.querySelector(`#${id}-run`).onclick = () => {
        try {
          output.value = transform(input.value);
        } catch (error) {
          U.toast(error.message || "Could not process the input.", "error");
        }
      };
      container.querySelector(`#${id}-copy`).onclick = () => {
        U.copyToClipboard(output.value).then(() => U.toast("Copied result.", "success"));
      };
    });
  }

  function formRow(fields){
    return fields.map(field => `
      <div class="form-group">
        <label for="${field.id}">${U.escapeHtml(field.label)}</label>
        ${field.type === "textarea"
          ? `<textarea id="${field.id}" placeholder="${U.escapeHtml(field.placeholder || "")}" ${field.style || ""}></textarea>`
          : field.type === "select"
            ? `<select id="${field.id}">${field.options.map(option => `<option value="${U.escapeHtml(option[0])}">${U.escapeHtml(option[1])}</option>`).join("")}</select>`
            : `<input id="${field.id}" type="${field.type || "text"}" value="${U.escapeHtml(field.value == null ? "" : field.value)}" ${field.attrs || ""}>`}
      </div>`).join("");
  }

  KE.registerTool("citation-generator", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"citation-style",label:"Citation style",type:"select",options:[["apa","APA 7"],["mla","MLA 9"],["chicago","Chicago"]]},
      {id:"citation-author",label:"Author"},
      {id:"citation-year",label:"Year",type:"number",value:"2026"},
      {id:"citation-title",label:"Title"},
      {id:"citation-publisher",label:"Publisher / Site"},
      {id:"citation-url",label:"URL"}
    ])}</div><button type="button" class="btn btn-accent" id="citation-run">Generate citation</button><textarea id="citation-output" readonly style="margin-top:14px"></textarea>`;
    container.querySelector("#citation-run").onclick = () => {
      const style = container.querySelector("#citation-style").value;
      const author = container.querySelector("#citation-author").value.trim();
      const year = container.querySelector("#citation-year").value.trim();
      const title = container.querySelector("#citation-title").value.trim();
      const publisher = container.querySelector("#citation-publisher").value.trim();
      const url = container.querySelector("#citation-url").value.trim();
      if(!author || !title) return U.toast("Author and title are required.", "error");
      let result = "";
      if(style === "apa") result = `${author} (${year || "n.d."}). ${title}. ${publisher ? publisher + ". " : ""}${url}`;
      if(style === "mla") result = `${author}. "${title}." ${publisher ? publisher + ", " : ""}${year || "n.d."}. ${url}`;
      if(style === "chicago") result = `${author}. "${title}." ${publisher ? publisher + ", " : ""}${year || "n.d."}. ${url}`;
      container.querySelector("#citation-output").value = result;
    };
  });

  KE.registerTool("gpa-requirement", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"gpa-current",label:"Current GPA",type:"number",value:"3.2",attrs:"step=\"0.01\" min=\"0\""},
      {id:"gpa-completed",label:"Completed credits",type:"number",value:"60"},
      {id:"gpa-target",label:"Target GPA",type:"number",value:"3.5",attrs:"step=\"0.01\" min=\"0\""},
      {id:"gpa-remaining",label:"Remaining credits",type:"number",value:"30"}
    ])}</div><button type="button" class="btn btn-accent" id="gpa-run">Calculate required GPA</button><div class="result-panel" id="gpa-output"></div>`;
    container.querySelector("#gpa-run").onclick = () => {
      const current = Number(container.querySelector("#gpa-current").value);
      const completed = Number(container.querySelector("#gpa-completed").value);
      const target = Number(container.querySelector("#gpa-target").value);
      const remaining = Number(container.querySelector("#gpa-remaining").value);
      if(completed < 0 || remaining <= 0 || current < 0 || target < 0) return U.toast("Enter valid, non-negative values.", "error");
      const required = ((target * (completed + remaining) - current * completed) / remaining);
      container.querySelector("#gpa-output").textContent = required < 0
        ? "The target GPA is already guaranteed."
        : required > 4
          ? `You would need ${required.toFixed(2)} GPA, so the target is not reachable on a 4.0 scale.`
          : `Required remaining GPA: ${required.toFixed(2)} on a 4.0 scale.`;
    };
  });

  KE.registerTool("assignment-time-estimator", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"assignment-pages",label:"Pages / slides",type:"number",value:"8"},
      {id:"assignment-difficulty",label:"Difficulty",type:"select",options:[["0.8","Easy"],["1","Medium"],["1.35","Hard"]]},
      {id:"assignment-hours",label:"Hours available",type:"number",value:"10"}
    ])}</div><button type="button" class="btn btn-accent" id="assignment-run">Estimate timeline</button><div class="result-panel" id="assignment-output"></div>`;
    container.querySelector("#assignment-run").onclick = () => {
      const pages = Number(container.querySelector("#assignment-pages").value);
      const difficulty = Number(container.querySelector("#assignment-difficulty").value);
      const hours = Number(container.querySelector("#assignment-hours").value);
      if(pages <= 0 || hours <= 0) return U.toast("Enter positive page and time values.", "error");
      const estimated = pages * 0.75 * difficulty;
      const ratio = estimated / hours;
      container.querySelector("#assignment-output").textContent =
        `Estimated work: ${estimated.toFixed(1)} hours.\n` +
        (ratio <= 1 ? `Comfortable pace: ${(estimated / Math.max(1, 5)).toFixed(1)} hours across 5 sessions.` : "This workload may require more time or a longer deadline.");
    };
  });

  KE.registerTool("semester-grade-simulator", function(container){
    container.innerHTML = `<div class="form-group"><label for="semester-grades">Assessments (weight%:score, one per line)</label><textarea id="semester-grades" placeholder="30:85\n20:72\n50:0"></textarea></div><button type="button" class="btn btn-accent" id="semester-run">Simulate final grade</button><div class="result-panel" id="semester-output"></div>`;
    container.querySelector("#semester-run").onclick = () => {
      const lines = container.querySelector("#semester-grades").value.split(/\r?\n/).filter(line => line.trim());
      let weightTotal = 0, earned = 0;
      for(const line of lines){
        const match = /^\s*(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)\s*$/.exec(line);
        if(!match) return U.toast(`Invalid row: ${line}`, "error");
        const weight = Number(match[1]), score = Number(match[2]);
        if(weight < 0 || score < 0 || score > 100) return U.toast("Weights must be non-negative and scores 0–100.", "error");
        weightTotal += weight;
        earned += weight * score / 100;
      }
      if(weightTotal <= 0 || weightTotal > 100) return U.toast("Total weight must be between 1% and 100%.", "error");
      container.querySelector("#semester-output").textContent =
        `Weighted result so far: ${earned.toFixed(1)}%.\n` +
        `Completed weight: ${weightTotal}%.\n` +
        `Projected final with remaining work at 100%: ${(earned + 100 - weightTotal).toFixed(1)}%.`;
    };
  });

  KE.registerTool("reading-comprehension-timer", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"reading-passages",label:"Word count",type:"number",value:"500"},
      {id:"reading-wpm",label:"Target WPM",type:"number",value:"250"},
      {id:"reading-questions",label:"Questions",type:"number",value:"10"}
    ])}</div><button type="button" class="btn btn-accent" id="reading-run">Estimate test time</button><div class="result-panel" id="reading-output"></div>`;
    container.querySelector("#reading-run").onclick = () => {
      const words = Number(container.querySelector("#reading-passages").value);
      const wpm = Number(container.querySelector("#reading-wpm").value);
      const questions = Number(container.querySelector("#reading-questions").value);
      if(words <= 0 || wpm <= 0 || questions < 0) return U.toast("Enter positive reading values.", "error");
      const reading = words / wpm;
      const total = reading + questions * 1.25;
      container.querySelector("#reading-output").textContent =
        `Reading: ${reading.toFixed(1)} minutes.\nQuestions: ${(questions * 1.25).toFixed(1)} minutes.\nTotal: ${total.toFixed(1)} minutes.`;
    };
  });

  KE.registerTool("formula-sheet", function(container){
    const sheets = {
      math:"Algebra: ax² + bx + c = 0\nQuadratic formula: x = (-b ± √(b² - 4ac)) / 2a\nPythagorean theorem: c² = a² + b²",
      physics:"Speed = distance / time\nForce = mass × acceleration\nKinetic energy = ½mv²\nPotential energy = mgh",
      chemistry:"Density = mass / volume\nMolarity = moles / liters\nIdeal gas: PV = nRT",
      statistics:"Mean = sum / count\nVariance = Σ(x - mean)² / n\nStandard deviation = √variance"
    };
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"formula-topic",label:"Topic",type:"select",options:[["math","Mathematics"],["physics","Physics"],["chemistry","Chemistry"],["statistics","Statistics"]]}
    ])}</div><button type="button" class="btn btn-accent" id="formula-run">Show formulas</button><textarea id="formula-output" readonly style="margin-top:14px"></textarea>`;
    container.querySelector("#formula-run").onclick = () => {
      container.querySelector("#formula-output").value = sheets[container.querySelector("#formula-topic").value];
    };
  });

  KE.registerTool("assignment-deadline-tracker", function(container){
    const key = "extra:phase1-deadlines";
    let items = KE.Storage.get(key, []);
    if(!Array.isArray(items)) items = [];
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"deadline-name",label:"Assignment"},
      {id:"deadline-date",label:"Due date",type:"datetime-local"}
    ])}<button type="button" class="btn btn-accent" id="deadline-add" style="align-self:end">Add deadline</button></div><div id="deadline-list"></div>`;
    const list = container.querySelector("#deadline-list");
    function render(){
      list.replaceChildren();
      items.sort((a,b) => new Date(a.date) - new Date(b.date)).forEach((item,index) => {
        const due = new Date(item.date);
        const hours = (due.getTime() - Date.now()) / 3600000;
        const row = document.createElement("div");
        row.className = "file-item";
        row.innerHTML = `<strong style="flex:1">${U.escapeHtml(item.name)}</strong><span>${U.escapeHtml(due.toLocaleString())}</span>`;
        const status = document.createElement("span");
        status.textContent = hours < 0 ? "Overdue" : hours < 24 ? "Due soon" : `${Math.ceil(hours / 24)} days`;
        const remove = document.createElement("button");
        remove.type = "button"; remove.className = "btn btn-sm"; remove.textContent = "Remove";
        remove.onclick = () => { items.splice(index,1); KE.Storage.set(key,items); render(); };
        row.append(status,remove); list.appendChild(row);
      });
    }
    container.querySelector("#deadline-add").onclick = () => {
      const name = container.querySelector("#deadline-name").value.trim();
      const date = container.querySelector("#deadline-date").value;
      if(!name || !date) return U.toast("Enter an assignment name and due date.", "error");
      items.push({name,date});
      KE.Storage.set(key,items); render();
    };
    render();
  });

  KE.registerTool("lab-report-builder", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"lab-title",label:"Experiment title"},
      {id:"lab-purpose",label:"Purpose",type:"textarea"},
      {id:"lab-method",label:"Method",type:"textarea"},
      {id:"lab-results",label:"Results",type:"textarea"},
      {id:"lab-conclusion",label:"Conclusion",type:"textarea"}
    ])}</div><button type="button" class="btn btn-accent" id="lab-run">Build outline</button><textarea id="lab-output" readonly style="margin-top:14px"></textarea>`;
    container.querySelector("#lab-run").onclick = () => {
      const value = id => container.querySelector(`#lab-${id}`).value.trim();
      container.querySelector("#lab-output").value =
        `Title: ${value("title") || "[Untitled]"}\n\nPurpose\n${value("purpose") || "[Describe the purpose]"}\n\nMethod\n${value("method") || "[Summarize the procedure]"}\n\nResults\n${value("results") || "[Present observations and data]"}\n\nConclusion\n${value("conclusion") || "[Interpret the findings]"}`;
    };
  });

  KE.registerTool("plagiarism-risk-checklist", function(container){
    const items = [
      "I used quotation marks around copied wording.",
      "I paraphrased ideas and cited the original sources.",
      "I included a citation for every borrowed factual claim.",
      "I ran a similarity or originality review.",
      "My bibliography includes all reused sources.",
      "My figures, tables, and code have source labels.",
      "I kept my own analysis separate from copied material."
    ];
    container.innerHTML = `<div id="plagiarism-list">${items.map((item,index) =>
      `<label class="file-item"><input type="checkbox" id="plagiarism-${index}"><span style="flex:1">${U.escapeHtml(item)}</span></label>`).join("")}</div>
      <button type="button" class="btn btn-accent" id="plagiarism-run">Review checklist</button><div class="result-panel" id="plagiarism-output"></div>`;
    container.querySelector("#plagiarism-run").onclick = () => {
      const checked = items.filter((_,index) => container.querySelector(`#plagiarism-${index}`).checked).length;
      container.querySelector("#plagiarism-output").textContent =
        `${checked}/${items.length} checks completed. This is an academic integrity checklist, not a definitive plagiarism detector.`;
    };
  });

  KE.registerTool("scholarship-eligibility", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"scholar-gpa",label:"GPA",type:"number",value:"3.5",attrs:"step=\"0.01\""},
      {id:"scholar-income",label:"Annual household income",type:"number",value:"40000"},
      {id:"scholar-age",label:"Age",type:"number",value:"18"},
      {id:"scholar-hours",label:"Community service hours",type:"number",value:"20"}
    ])}</div><button type="button" class="btn btn-accent" id="scholar-run">Estimate profile fit</button><div class="result-panel" id="scholar-output"></div>`;
    container.querySelector("#scholar-run").onclick = () => {
      const gpa = Number(container.querySelector("#scholar-gpa").value);
      const income = Number(container.querySelector("#scholar-income").value);
      const age = Number(container.querySelector("#scholar-age").value);
      const hours = Number(container.querySelector("#scholar-hours").value);
      if(gpa < 0 || income < 0 || age < 0 || hours < 0) return U.toast("Enter non-negative values.", "error");
      let score = 0;
      if(gpa >= 3.5) score += 40; else if(gpa >= 3) score += 25;
      if(income <= 50000) score += 25;
      if(age >= 16 && age <= 25) score += 15;
      if(hours >= 20) score += 20;
      container.querySelector("#scholar-output").textContent =
        `Illustrative profile score: ${score}/100.\nCheck each scholarship's official eligibility rules before applying.`;
    };
  });

  // Developer
  KE.registerTool("api-request-builder", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"api-method",label:"Method",type:"select",options:[["GET","GET"],["POST","POST"],["PUT","PUT"],["PATCH","PATCH"],["DELETE","DELETE"]]},
      {id:"api-url",label:"URL",attrs:"placeholder=\"https://api.example.com/data\""},
      {id:"api-body",label:"JSON body",type:"textarea",placeholder:'{"key":"value"}'}
    ])}</div><button type="button" class="btn btn-accent" id="api-run">Send request</button><pre class="code-output" id="api-output" style="margin-top:14px"></pre><div class="helper-text">Browser CORS and API authentication rules apply.</div>`;
    container.querySelector("#api-run").onclick = async () => {
      const method = container.querySelector("#api-method").value;
      const url = container.querySelector("#api-url").value.trim();
      const body = container.querySelector("#api-body").value.trim();
      if(!/^https?:\/\//i.test(url)) return U.toast("Enter a valid HTTP or HTTPS URL.", "error");
      const output = container.querySelector("#api-output");
      output.textContent = "Sending...";
      try {
        const options = {method, headers:{}};
        if(method !== "GET" && method !== "DELETE" && body){
          options.headers["Content-Type"] = "application/json";
          options.body = body;
        }
        const response = await fetch(url, options);
        const text = await response.text();
        output.textContent = `Status: ${response.status} ${response.statusText}\n\n${text.slice(0,20000)}`;
      } catch(error){ output.textContent = error.message || "Request failed."; }
    };
  });

  registerSimpleText("api-response-formatter","API Response Formatter","JSON or text response","Paste an API response...", "Format", value => {
    try { return JSON.stringify(JSON.parse(value), null, 2); } catch(_) { return value.trim(); }
  }, 220);

  KE.registerTool("cron-expression-builder", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"cron-minute",label:"Minute",value:"0"},
      {id:"cron-hour",label:"Hour",value:"9"},
      {id:"cron-day",label:"Day of month",value:"*"},
      {id:"cron-month",label:"Month",value:"*"},
      {id:"cron-weekday",label:"Day of week",value:"*"}
    ])}</div><button type="button" class="btn btn-accent" id="cron-run">Build expression</button><textarea id="cron-output" readonly style="margin-top:14px"></textarea>`;
    container.querySelector("#cron-run").onclick = () => {
      const ids = ["minute","hour","day","month","weekday"];
      const parts = ids.map(id => container.querySelector(`#cron-${id}`).value.trim() || "*");
      container.querySelector("#cron-output").value = parts.join(" ");
    };
  });

  registerSimpleText("cron-expression-explainer","Cron Expression Explainer","Cron expression","0 9 * * 1-5","Explain", value => {
    const parts = value.trim().split(/\s+/);
    if(parts.length !== 5) throw new Error("A standard cron expression must have 5 fields.");
    const names = ["minute","hour","day of month","month","day of week"];
    return parts.map((part,index) => `${names[index]}: ${part === "*" ? "every " + names[index] : part}`).join("\n");
  });

  KE.registerTool("http-status-reference", function(container){
    const codes = [
      ["200","OK","Request succeeded"],["201","Created","A resource was created"],["204","No Content","Success without a body"],
      ["400","Bad Request","Request syntax or data is invalid"],["401","Unauthorized","Authentication is required"],
      ["403","Forbidden","Authenticated caller lacks permission"],["404","Not Found","Resource does not exist"],
      ["409","Conflict","Request conflicts with current state"],["429","Too Many Requests","Rate limit reached"],
      ["500","Internal Server Error","Server encountered an error"],["502","Bad Gateway","Upstream server returned invalid response"],
      ["503","Service Unavailable","Server is temporarily unavailable"]
    ];
    container.innerHTML = `<div class="form-row">${formRow([{id:"status-search",label:"Search code or text"}])}</div><button type="button" class="btn btn-accent" id="status-run">Search</button><div id="status-output" class="result-panel" style="margin-top:14px"></div>`;
    container.querySelector("#status-run").onclick = () => {
      const q = container.querySelector("#status-search").value.toLowerCase();
      const matches = codes.filter(row => row.join(" ").toLowerCase().includes(q));
      container.querySelector("#status-output").textContent = matches.length ? matches.map(row => `${row[0]} ${row[1]} — ${row[2]}`).join("\n") : "No matching status.";
    };
  });

  registerSimpleText("http-header-analyzer","HTTP Header Analyzer","Header block","Paste headers...", "Analyze", value => {
    if(!value.trim()) throw new Error("Enter at least one HTTP header.");
    return value.split(/\r?\n/).map(line => {
      const index = line.indexOf(":");
      if(index < 1) return `Invalid header: ${line}`;
      return `Name: ${line.slice(0,index).trim()}\nValue: ${line.slice(index+1).trim()}`;
    }).join("\n\n");
  }, 220);

  registerSimpleText("graphql-formatter","GraphQL Query Formatter","GraphQL query","query Example { users { id name } }","Format", value => {
    let depth = 0;
    return value.replace(/[{}]/g, match => match === "{" ? "{\n" : "\n" + "  ".repeat(Math.max(0,depth - 1)) + "}").split("\n").map(line => {
      const trimmed = line.trim();
      if(!trimmed) return "";
      if(trimmed === "}") depth = Math.max(0, depth - 1);
      const formatted = "  ".repeat(depth) + trimmed;
      if(trimmed.endsWith("{")) depth++;
      return formatted;
    }).join("\n").replace(/\{\n\s*\}/g,"{}");
  }, 220);

  KE.registerTool("json-yaml-diff", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"diff-left",label:"Left text",type:"textarea",placeholder:"Version A"},
      {id:"diff-right",label:"Right text",type:"textarea",placeholder:"Version B"}
    ])}</div><button type="button" class="btn btn-accent" id="diff-run">Compare</button><textarea id="diff-output" readonly style="margin-top:14px"></textarea>`;
    container.querySelector("#diff-run").onclick = () => {
      const left = container.querySelector("#diff-left").value.split(/\r?\n/);
      const right = container.querySelector("#diff-right").value.split(/\r?\n/);
      const max = Math.max(left.length,right.length), out = [];
      for(let i=0;i<max;i++){
        if(left[i] === right[i]) out.push(`  ${left[i] || ""}`);
        else { if(left[i] !== undefined) out.push(`- ${left[i]}`); if(right[i] !== undefined) out.push(`+ ${right[i]}`); }
      }
      container.querySelector("#diff-output").value = out.join("\n");
    };
  });

  registerSimpleText("env-variable-converter","Environment Variable Converter","KEY=value or JSON","Paste environment variables...", "Convert", value => {
    const trimmed = value.trim();
    if(trimmed.startsWith("{")){
      const object = JSON.parse(trimmed);
      return Object.entries(object).map(([key,val]) => `${key}=${typeof val === "string" ? val : JSON.stringify(val)}`).join("\n");
    }
    return trimmed.split(/\r?\n/).filter(line => line.includes("=")).map(line => {
      const index = line.indexOf("=");
      const key = line.slice(0,index).trim();
      const val = line.slice(index+1).trim();
      return JSON.stringify(key) + ": " + JSON.stringify(val);
    }).join(",\n").replace(/^/, "{\n").replace(/$/, "\n}");
  }, 220);

  registerSimpleText("regex-explanation","Regex Explanation Generator","Regular expression","\\b[A-Z]{2}\\d{4}\\b","Explain", value => {
    const patterns = [
      [/^\^/,"start of text"],[/\$$/,"end of text"],[/\\b/,"word boundary"],[/\\d/,"a digit"],[/\\w/,"a word character"],
      [/\+/,"one or more"],[/\*/,"zero or more"],[/\?/,"optional"],[/\{(\d+)\}/,"exact/limited repeat"],[/\[[^\]]+\]/,"one character from a character set"]
    ];
    const notes = patterns.filter(([pattern]) => pattern.test(value)).map(([,description]) => description);
    return `Pattern: ${value}\n` + (notes.length ? notes.join("\n") : "No common constructs detected.");
  });

  // Time & Date
  KE.registerTool("meeting-time-planner", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"meeting-date",label:"Meeting date",type:"date"},
      {id:"meeting-start",label:"Start time",type:"time",value:"09:00"},
      {id:"meeting-duration",label:"Duration (minutes)",type:"number",value:"60"},
      {id:"meeting-offset",label:"UTC offset (hours)",type:"number",value:"0",attrs:"step=\"0.5\""}
    ])}</div><button type="button" class="btn btn-accent" id="meeting-run">Plan meeting</button><div class="result-panel" id="meeting-output"></div>`;
    container.querySelector("#meeting-run").onclick = () => {
      const date = container.querySelector("#meeting-date").value;
      const start = container.querySelector("#meeting-start").value;
      const duration = Number(container.querySelector("#meeting-duration").value);
      const offset = Number(container.querySelector("#meeting-offset").value);
      if(!date || !start || duration <= 0 || !Number.isFinite(offset)) return U.toast("Choose a date/time and valid duration.", "error");
      const [hours,minutes] = start.split(":").map(Number);
      const end = hours * 60 + minutes + duration;
      const endDay = Math.floor(end / 1440);
      const normalized = ((end % 1440) + 1440) % 1440;
      const utcHour = (hours - offset + 24) % 24;
      container.querySelector("#meeting-output").textContent =
        `Local end: ${String(Math.floor(normalized/60)).padStart(2,"0")}:${String(normalized%60).padStart(2,"0")}${endDay ? " (next day)" : ""}\n` +
        `Approximate UTC start hour: ${String(utcHour).padStart(2,"0")}:${String(minutes).padStart(2,"0")}`;
    };
  });

  KE.registerTool("world-clock-dashboard", function(container){
    const zones = [
      ["Local",undefined],["UTC","UTC"],["New York","America/New_York"],["London","Europe/London"],
      ["Dubai","Asia/Dubai"],["India","Asia/Kolkata"],["Singapore","Asia/Singapore"],["Tokyo","Asia/Tokyo"]
    ];
    container.innerHTML = `<div id="world-clock-output" class="result-panel"></div>`;
    const output = container.querySelector("#world-clock-output");
    function render(){
      output.textContent = zones.map(([name,zone]) => {
        try { return `${name}: ${new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"medium",timeZone:zone}).format(new Date())}`; }
        catch(_) { return `${name}: unavailable`; }
      }).join("\n");
    }
    render();
  });

  KE.registerTool("dst-calendar", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"dst-date",label:"Date",type:"date"},
      {id:"dst-zone",label:"IANA time zone",value:"America/New_York"}
    ])}</div><button type="button" class="btn btn-accent" id="dst-run">Check offset</button><div class="result-panel" id="dst-output"></div>`;
    container.querySelector("#dst-run").onclick = () => {
      const dateValue = container.querySelector("#dst-date").value;
      const zone = container.querySelector("#dst-zone").value.trim();
      if(!dateValue || !zone) return U.toast("Enter a date and IANA time zone.", "error");
      try {
        const date = new Date(`${dateValue}T12:00:00Z`);
        const parts = new Intl.DateTimeFormat("en-US",{timeZone:zone,timeZoneName:"shortOffset"}).formatToParts(date);
        const name = parts.find(part => part.type === "timeZoneName")?.value || "Unknown";
        container.querySelector("#dst-output").textContent = `Timezone: ${zone}\nOffset on selected date: ${name}`;
      } catch(_) { U.toast("The time zone is not valid.", "error"); }
    };
  });

  KE.registerTool("sunrise-sunset", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"sun-date",label:"Date",type:"date"},
      {id:"sun-lat",label:"Latitude",type:"number",value:"12.9716",attrs:"step=\"0.0001\""},
      {id:"sun-lon",label:"Longitude",type:"number",value:"77.5946",attrs:"step=\"0.0001\""}
    ])}</div><button type="button" class="btn btn-accent" id="sun-run">Calculate sun times</button><div class="result-panel" id="sun-output"></div>`;
    container.querySelector("#sun-run").onclick = () => {
      const dateValue = container.querySelector("#sun-date").value;
      const lat = Number(container.querySelector("#sun-lat").value);
      const lon = Number(container.querySelector("#sun-lon").value);
      if(!dateValue || !Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) return U.toast("Enter a date and valid coordinates.", "error");
      const date = new Date(`${dateValue}T12:00:00Z`);
      const n = Math.floor((date.getTime() - Date.UTC(date.getUTCFullYear(),0,0)) / 86400000);
      function calc(sunrise){
        const lngHour = lon / 15;
        const t = n + ((sunrise ? 6 : 18) - lngHour) / 24;
        const M = 0.9856 * t - 3.289;
        let L = M + 1.916 * Math.sin(M*Math.PI/180) + 0.020*Math.sin(2*M*Math.PI/180) + 282.634;
        L = ((L % 360)+360)%360;
        let RA = Math.atan(0.91764*Math.tan(L*Math.PI/180))*180/Math.PI;
        RA = ((RA % 360)+360)%360;
        RA += (Math.floor(L/90)*90 - Math.floor(RA/90)*90);
        const dec = Math.asin(0.39782*Math.sin(L*Math.PI/180))*180/Math.PI;
        const cosH = (Math.cos(90.833*Math.PI/180) - Math.sin(lat*Math.PI/180)*Math.sin(dec*Math.PI/180))/(Math.cos(lat*Math.PI/180)*Math.cos(dec*Math.PI/180));
        if(cosH > 1 || cosH < -1) return null;
        let H = sunrise ? 360 - Math.acos(cosH)*180/Math.PI : Math.acos(cosH)*180/Math.PI;
        H /= 15;
        let T = H + RA/15 - 0.06571*t - 6.622;
        let UT = (T - lngHour)%24;
        UT = (UT+24)%24;
        return `${String(Math.floor(UT)).padStart(2,"0")}:${String(Math.floor((UT%1)*60)).padStart(2,"0")} UTC`;
      }
      container.querySelector("#sun-output").textContent =
        `Sunrise: ${calc(true) || "No result"}\nSunset: ${calc(false) || "No result"}\nApproximate astronomical calculation.`;
    };
  });

  KE.registerTool("moon-phase", function(container){
    container.innerHTML = `<div class="form-row">${formRow([{id:"moon-date",label:"Date",type:"date"}])}</div><button type="button" class="btn btn-accent" id="moon-run">Check moon phase</button><div class="result-panel" id="moon-output"></div>`;
    container.querySelector("#moon-run").onclick = () => {
      const value = container.querySelector("#moon-date").value;
      if(!value) return U.toast("Choose a date.", "error");
      const date = new Date(`${value}T00:00:00Z`);
      const age = ((date.getTime()/86400000 - 1839.5) % 29.53058867 + 29.53058867) % 29.53058867;
      const names = ["New Moon","Waxing Crescent","First Quarter","Waxing Gibbous","Full Moon","Waning Gibbous","Last Quarter","Waning Crescent"];
      const index = Math.floor(age/29.53058867*8)%8;
      const illumination = (1-Math.cos(2*Math.PI*age/29.53058867))/2*100;
      container.querySelector("#moon-output").textContent =
        `${names[index]}\nAge: ${age.toFixed(1)} days\nApproximate illumination: ${illumination.toFixed(1)}%`;
    };
  });

  KE.registerTool("shift-schedule", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"shift-start",label:"Shift start",type:"time",value:"08:00"},
      {id:"shift-hours",label:"Shift length (hours)",type:"number",value:"8"},
      {id:"shift-days",label:"Consecutive days",type:"number",value:"5"}
    ])}</div><button type="button" class="btn btn-accent" id="shift-run">Generate schedule</button><textarea id="shift-output" readonly style="margin-top:14px"></textarea>`;
    container.querySelector("#shift-run").onclick = () => {
      const start = container.querySelector("#shift-start").value;
      const hours = Number(container.querySelector("#shift-hours").value);
      const days = Number(container.querySelector("#shift-days").value);
      if(!start || hours <= 0 || !Number.isInteger(days) || days <= 0) return U.toast("Enter valid shift details.", "error");
      const [h,m] = start.split(":").map(Number), endMinutes = h*60+m+hours*60;
      const end = `${String(Math.floor(((endMinutes%1440)+1440)%1440/60)).padStart(2,"0")}:${String(((endMinutes%60)+60)%60).padStart(2,"0")}`;
      container.querySelector("#shift-output").value =
        Array.from({length:days},(_,index)=>`Day ${index+1}: ${start} – ${end}${endMinutes>=1440?" (+1 day)":""}`).join("\n");
    };
  });

  KE.registerTool("time-card", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"timecard-in",label:"Clock in",type:"time",value:"09:00"},
      {id:"timecard-out",label:"Clock out",type:"time",value:"17:30"},
      {id:"timecard-break",label:"Break (minutes)",type:"number",value:"30"}
    ])}</div><button type="button" class="btn btn-accent" id="timecard-run">Calculate time card</button><div class="result-panel" id="timecard-output"></div>`;
    container.querySelector("#timecard-run").onclick = () => {
      const inValue = container.querySelector("#timecard-in").value;
      const outValue = container.querySelector("#timecard-out").value;
      const breakMinutes = Number(container.querySelector("#timecard-break").value);
      if(!inValue || !outValue || breakMinutes < 0) return U.toast("Enter valid times.", "error");
      const toMinutes = value => { const [h,m]=value.split(":").map(Number); return h*60+m; };
      let minutes = toMinutes(outValue)-toMinutes(inValue);
      if(minutes < 0) minutes += 1440;
      minutes -= breakMinutes;
      if(minutes < 0) return U.toast("Break is longer than the work period.", "error");
      container.querySelector("#timecard-output").textContent =
        `Worked: ${Math.floor(minutes/60)}h ${minutes%60}m\nDecimal: ${(minutes/60).toFixed(2)} hours`;
    };
  });

  KE.registerTool("timezone-meeting-overlap", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"overlap-zone-a",label:"First IANA timezone",value:"America/New_York"},
      {id:"overlap-zone-b",label:"Second IANA timezone",value:"Asia/Kolkata"},
      {id:"overlap-hour",label:"Start hour (24h)",type:"number",value:"9",attrs:"min=\"0\" max=\"23\""}
    ])}</div><button type="button" class="btn btn-accent" id="overlap-run">Compare hour</button><div class="result-panel" id="overlap-output"></div>`;
    container.querySelector("#overlap-run").onclick = () => {
      const zoneA = container.querySelector("#overlap-zone-a").value.trim();
      const zoneB = container.querySelector("#overlap-zone-b").value.trim();
      const hour = Number(container.querySelector("#overlap-hour").value);
      if(!zoneA || !zoneB || hour < 0 || hour > 23) return U.toast("Enter valid zones and hour.", "error");
      const date = new Date();
      date.setHours(hour,0,0,0);
      try {
        const format = (zone) => new Intl.DateTimeFormat("en-US",{timeZone:zone,hour:"2-digit",minute:"2-digit",weekday:"short"}).format(date);
        container.querySelector("#overlap-output").textContent = `${zoneA}: ${format(zoneA)}\n${zoneB}: ${format(zoneB)}\nVerify daylight-saving changes for the selected date.`;
      } catch(_) { U.toast("One or both IANA time zones are invalid.", "error"); }
    };
  });

  KE.registerTool("countdown-dashboard", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"countdown-title",label:"Event title"},
      {id:"countdown-target",label:"Target date and time",type:"datetime-local"}
    ])}</div><button type="button" class="btn btn-accent" id="countdown-dashboard-run">Start countdown</button><div class="result-panel" id="countdown-dashboard-output"></div>`;
    container.querySelector("#countdown-dashboard-run").onclick = () => {
      const title = container.querySelector("#countdown-title").value.trim() || "Event";
      const targetValue = container.querySelector("#countdown-target").value;
      if(!targetValue) return U.toast("Choose a target date and time.", "error");
      const target = new Date(targetValue).getTime();
      const output = container.querySelector("#countdown-dashboard-output");
      clearInterval(output._timer);
      function tick(){
        let remaining = target - Date.now();
        if(remaining <= 0){ clearInterval(output._timer); output.textContent = `${title}: 0d 0h 0m 0s`; return; }
        const days = Math.floor(remaining/86400000); remaining %= 86400000;
        const hours = Math.floor(remaining/3600000); remaining %= 3600000;
        const minutes = Math.floor(remaining/60000); remaining %= 60000;
        const seconds = Math.floor(remaining/1000);
        output.textContent = `${title}: ${days}d ${hours}h ${minutes}m ${seconds}s`;
      }
      tick(); output._timer = setInterval(tick,1000);
    };
  });

  KE.registerTool("recurring-date-scheduler", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"recurring-start",label:"Start date",type:"date"},
      {id:"recurring-days",label:"Repeat every (days)",type:"number",value:"7"},
      {id:"recurring-count",label:"Occurrences",type:"number",value:"10"}
    ])}</div><button type="button" class="btn btn-accent" id="recurring-run">Generate dates</button><textarea id="recurring-output" readonly style="margin-top:14px"></textarea>`;
    container.querySelector("#recurring-run").onclick = () => {
      const startValue = container.querySelector("#recurring-start").value;
      const interval = Number(container.querySelector("#recurring-days").value);
      const count = Number(container.querySelector("#recurring-count").value);
      if(!startValue || interval <= 0 || !Number.isInteger(count) || count <= 0 || count > 365) return U.toast("Enter a valid start, interval, and 1–365 occurrences.", "error");
      const [y,m,d] = startValue.split("-").map(Number);
      const start = new Date(Date.UTC(y,m-1,d));
      const dates = Array.from({length:count},(_,index) => {
        const date = new Date(start); date.setUTCDate(date.getUTCDate()+index*interval);
        return date.toISOString().slice(0,10);
      });
      container.querySelector("#recurring-output").value = dates.join("\n");
    };
  });

  // Text & Language
  registerSimpleText("language-detector","Language Detector","Text","Paste text to estimate its language...","Detect", value => {
    if(!value.trim()) throw new Error("Enter text to analyze.");
    if(/[\u0B80-\u0BFF]/.test(value)) return "Likely Tamil";
    if(/[\u0900-\u097F]/.test(value)) return "Likely Hindi";
    if(/[\u4E00-\u9FFF]/.test(value)) return "Likely Chinese";
    if(/[\u3040-\u30FF]/.test(value)) return "Likely Japanese";
    if(/[\u0600-\u06FF]/.test(value)) return "Likely Arabic";
    if(/[а-яё]/i.test(value)) return "Likely Russian";
    if(/[ñ¿¡]/i.test(value)) return "Possibly Spanish";
    return "Likely English or another Latin-script language";
  });

  KE.registerTool("online-translator", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"translate-source",label:"Source text",type:"textarea",placeholder:"Enter text"},
      {id:"translate-from",label:"From",value:"auto"},
      {id:"translate-to",label:"To",value:"es"}
    ])}</div><button type="button" class="btn btn-accent" id="translate-run">Translate</button><textarea id="translate-output" readonly style="margin-top:14px"></textarea><div class="helper-text">Uses the LibreTranslate public API. Availability and CORS may vary.</div>`;
    container.querySelector("#translate-run").onclick = async () => {
      const text = container.querySelector("#translate-source").value.trim();
      const source = container.querySelector("#translate-from").value.trim();
      const target = container.querySelector("#translate-to").value.trim();
      if(!text || !target) return U.toast("Enter text and a target language.", "error");
      const output = container.querySelector("#translate-output");
      output.value = "Translating...";
      try {
        const response = await fetch("https://libretranslate.com/translate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({q:text,source:source==="auto"?"auto":source,target,format:"text"})});
        const result = await response.json();
        if(!response.ok) throw new Error(result.error || "Translation request failed.");
        output.value = result.translatedText || "";
      } catch(error){ output.value = error.message || "Translation failed."; }
    };
  });

  registerSimpleText("text-summarizer","Text Summarizer","Text to summarize","Paste a passage...", "Summarize", value => {
    const sentences = value.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map(sentence=>sentence.trim()).filter(Boolean) || [];
    if(sentences.length < 2) throw new Error("Enter at least two sentences.");
    const words = value.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
    const frequency = new Map();
    words.forEach(word => { if(word.length>3) frequency.set(word,(frequency.get(word)||0)+1); });
    const ranked = sentences.map((sentence,index) => ({
      index, sentence,
      score:(sentence.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).reduce((score,word)=>score+(frequency.get(word)||0),0)
    })).sort((a,b)=>b.score-a.score).slice(0,Math.max(1,Math.ceil(sentences.length/3))).sort((a,b)=>a.index-b.index);
    return ranked.map(item=>item.sentence).join(" ");
  }, 220);

  registerSimpleText("sentiment-analyzer","Sentiment Analyzer","Text","Paste text to analyze...","Analyze", value => {
    const positive = ["good","great","love","excellent","happy","positive","success","amazing","awesome","helpful"];
    const negative = ["bad","hate","terrible","sad","negative","fail","awful","poor","angry","broken"];
    const words = value.toLowerCase().match(/[\p{L}]+/gu)||[];
    let positiveCount=0,negativeCount=0;
    words.forEach(word => { if(positive.includes(word)) positiveCount++; if(negative.includes(word)) negativeCount++; });
    const score = positiveCount-negativeCount;
    return `Positive words: ${positiveCount}\nNegative words: ${negativeCount}\nEstimated sentiment: ${score>0?"Positive":score<0?"Negative":"Neutral"}\nScore: ${score}`;
  });

  registerSimpleText("grammar-style-checker","Grammar & Style Checker","Text","Paste text...", "Check", value => {
    const issues=[];
    if(/\s{2,}/.test(value)) issues.push("Multiple repeated spaces found.");
    if(/\b(very|really|just)\b/gi.test(value)) issues.push("Consider replacing weak intensifiers such as very/really/just.");
    if(/\b[a-z]+\s+\1\b/i.test(value)) issues.push("Possible repeated word found.");
    if(/[.!?]\S/.test(value)) issues.push("A sentence-ending punctuation mark may need a space.");
    return issues.length ? issues.join("\n") : "No common style patterns detected.";
  }, 220);

  KE.registerTool("word-cloud", function(container){
    container.innerHTML = `<div class="form-group"><label for="word-cloud-input">Text</label><textarea id="word-cloud-input" placeholder="Paste text..."></textarea></div><button type="button" class="btn btn-accent" id="word-cloud-run">Generate frequencies</button><div id="word-cloud-output" class="result-panel" style="margin-top:14px"></div>`;
    container.querySelector("#word-cloud-run").onclick = () => {
      const stop = new Set(["the","and","for","with","that","this","from","have","were","was","you","your","are","but","not","can","into","about"]);
      const map = new Map();
      (container.querySelector("#word-cloud-input").value.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).forEach(word => {
        if(word.length>2&&!stop.has(word)) map.set(word,(map.get(word)||0)+1);
      });
      const rows = [...map.entries()].sort((a,b)=>b[1]-a[1]).slice(0,40).map(([word,count])=>`${word} (${count})`);
      container.querySelector("#word-cloud-output").textContent = rows.join("  ") || "No words found.";
    };
  });

  registerSimpleText("keyword-extractor","Keyword Extractor","Text","Paste text...", "Extract", value => {
    const stop = new Set(["the","and","for","with","that","this","from","have","were","was","you","your","are","but","not","can","into","about","its","will","when","which"]);
    const map = new Map();
    (value.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).forEach(word => {
      if(word.length>3&&!stop.has(word)) map.set(word,(map.get(word)||0)+1);
    });
    return [...map.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,30).map(([word,count])=>`${word}: ${count}`).join("\n") || "No keywords found.";
  }, 220);

  registerSimpleText("readability-analyzer","Readability Analyzer","Text","Paste a passage...", "Analyze", value => {
    const sentences = (value.match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[]).map(item=>item.trim()).filter(Boolean);
    const words = value.match(/\S+/g)||[];
    const syllables = words.reduce((total,word)=>{
      const clean=word.toLowerCase().replace(/[^a-z]/g,"");
      if(!clean) return total;
      const count=Math.max(1,(clean.match(/[aeiouy]+/g)||[]).length-(/e$/.test(clean)&&!clean.endsWith("le")?1:0));
      return total+count;
    },0);
    if(!sentences.length||!words.length) throw new Error("Enter readable text.");
    const score = 206.835-1.015*(words.length/sentences.length)-84.6*(syllables/words.length);
    return `Words: ${words.length}\nSentences: ${sentences.length}\nEstimated Flesch Reading Ease: ${Math.max(0,Math.min(100,score)).toFixed(1)}\nHigher is easier to read.`;
  }, 220);

  registerSimpleText("text-transliteration","Text Transliteration","Latin text","Enter text...", "Simple transliterate", value => {
    return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
      .replace(/[^a-z0-9\s\-']/g,"").replace(/\s+/g," ").trim();
  });

  KE.registerTool("pronunciation-guide", function(container){
    container.innerHTML = `<div class="form-row">${formRow([
      {id:"pronounce-word",label:"Word or phrase"},
      {id:"pronounce-lang",label:"Language",type:"select",options:[["en-US","English (US)"],["en-GB","English (UK)"],["es-ES","Spanish"],["fr-FR","French"],["hi-IN","Hindi"]]}
    ])}</div><button type="button" class="btn btn-accent" id="pronounce-run">Speak</button><div class="helper-text" id="pronounce-output"></div>`;
    container.querySelector("#pronounce-run").onclick = () => {
      const text = container.querySelector("#pronounce-word").value.trim();
      const lang = container.querySelector("#pronounce-lang").value;
      if(!text) return U.toast("Enter a word or phrase.", "error");
      if(!("speechSynthesis" in window)) return U.toast("Speech synthesis is unavailable in this browser.", "error");
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      speechSynthesis.cancel(); speechSynthesis.speak(utterance);
      container.querySelector("#pronounce-output").textContent = `Speaking "${text}" in ${lang}.`;
    };
  });
})();
