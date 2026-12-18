/* Additional browser-based tools for ToolNest. */
window.KE = window.KE || {};

(function(){
  const U = KE.Utils;
  const esc = U.escapeHtml;
  const text = (value) => String(value == null ? "" : value);
  function announceGameEnd(element, message){
    element.textContent = message;
    element.classList.remove("game-end-message");
    void element.offsetWidth;
    element.classList.add("game-end-message");
  }
  const makeInput = (id, label, type, value, step) =>
    `<div class="form-group"><label for="${id}">${esc(label)}</label><input id="${id}" type="${type || "number"}" value="${esc(value == null ? "" : value)}" ${step ? `step="${step}"` : ""}></div>`;

  function registerText(id, title, placeholder, transform, options){
    options = options || {};
    KE.registerTool(id, function(container){
      container.innerHTML = `
        <div class="form-group"><label for="${id}-input">${esc(options.label || "Input")}</label>
          <textarea id="${id}-input" placeholder="${esc(placeholder || "")}"></textarea></div>
        <div class="btn-row"><button type="button" class="btn btn-accent" id="${id}-run">${esc(options.button || "Convert")}</button>
          <button type="button" class="btn btn-secondary" id="${id}-copy">Copy result</button></div>
        <div class="form-group" style="margin-top:14px"><label for="${id}-output">Result</label>
          <textarea id="${id}-output" readonly></textarea></div>`;
      const source = container.querySelector(`#${id}-input`);
      const output = container.querySelector(`#${id}-output`);
      container.querySelector(`#${id}-run`).addEventListener("click", () => {
        try { output.value = text(transform(source.value)); }
        catch(error){ U.toast(error.message || "Could not process this input.", "error"); }
      });
      container.querySelector(`#${id}-copy`).addEventListener("click", () => {
        U.copyToClipboard(output.value).then(() => U.toast("Copied result.", "success"));
      });
    });
  }

  KE.registerTool("text-case-converter",function(container){
    container.innerHTML=`<div class="form-row"><div class="form-group"><label for="case-mode">Case format</label><select id="case-mode"><option value="upper">UPPERCASE</option><option value="lower">lowercase</option><option value="title">Title Case</option><option value="sentence">Sentence case</option><option value="camel">camelCase</option><option value="snake">snake_case</option><option value="kebab">kebab-case</option></select></div></div><textarea id="case-input" placeholder="Enter text..."></textarea><div class="btn-row"><button type="button" class="btn btn-accent" id="case-run">Convert</button><button type="button" class="btn btn-secondary" id="case-copy">Copy</button></div><textarea id="case-output" readonly style="margin-top:14px"></textarea>`;
    const input=container.querySelector("#case-input"),output=container.querySelector("#case-output");
    container.querySelector("#case-run").onclick=()=>{
      const value=input.value.trim();
      const words=value.match(/[\p{L}\p{N}]+/gu)||[];
      const mode=container.querySelector("#case-mode").value;
      const title=words.map(w=>w.charAt(0).toUpperCase()+w.slice(1).toLowerCase());
      const converted={upper:value.toUpperCase(),lower:value.toLowerCase(),title:title.join(" "),sentence:value?value.charAt(0).toUpperCase()+value.slice(1).toLowerCase():"",camel:words.map((w,i)=>i?w.charAt(0).toUpperCase()+w.slice(1).toLowerCase():w.toLowerCase()).join(""),snake:words.map(w=>w.toLowerCase()).join("_"),kebab:words.map(w=>w.toLowerCase()).join("-")};
      output.value=converted[mode];
    };
    container.querySelector("#case-copy").onclick=()=>U.copyToClipboard(output.value).then(()=>U.toast("Copied.","success"));
  });

  registerText("slug-generator","Slug Generator","A title for a web page...",value=>
    value.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""));

  registerText("json-typescript","JSON to TypeScript","Paste a JSON object...",value=>{
    const root=JSON.parse(value);
    function typeOf(item,name){
      if(item===null)return "null";
      if(Array.isArray(item))return item.length?`${typeOf(item[0],name)}[]`:"unknown[]";
      if(typeof item==="object"){
        const fields=Object.entries(item).map(([key,val])=>`  ${JSON.stringify(key)}: ${typeOf(val,key)};`);
        return `{\n${fields.join("\n")}\n}`;
      }
      return typeof item;
    }
    if(!root||typeof root!=="object"||Array.isArray(root))throw new Error("Provide a JSON object at the root.");
    return `interface RootObject ${typeOf(root,"RootObject")}`;
  });

  registerText("yaml-json","YAML to JSON","Simple YAML key: value pairs...",value=>{
    const root={};
    const stack=[{indent:-1,value:root}];
    for(const [index,line] of value.split(/\r?\n/).entries()){
      if(!line.trim()||line.trimStart().startsWith("#"))continue;
      const match=/^(\s*)([^:#][^:]*):(?:\s*(.*))?$/.exec(line);
      if(!match)throw new Error(`Unsupported YAML syntax on line ${index+1}. Use key: value pairs.`);
      const indent=match[1].replace(/\t/g,"  ").length,key=match[2].trim(),raw=(match[3]||"").trim();
      while(stack.length>1&&stack[stack.length-1].indent>=indent)stack.pop();
      const parent=stack[stack.length-1].value;
      if(!raw){parent[key]={};stack.push({indent,value:parent[key]});continue;}
      let scalar=raw;
      if(raw==="true")scalar=true;
      else if(raw==="false")scalar=false;
      else if(raw==="null"||raw==="~")scalar=null;
      else if(/^[-+]?\d+(?:\.\d+)?$/.test(raw))scalar=Number(raw);
      else if((raw.startsWith('"')&&raw.endsWith('"'))||(raw.startsWith("'")&&raw.endsWith("'")))scalar=raw.slice(1,-1);
      else if(raw.startsWith("[")||raw.startsWith("{")){try{scalar=JSON.parse(raw.replace(/'/g,'"'));}catch(_){throw new Error(`Invalid inline JSON on line ${index+1}.`);}}
      parent[key]=scalar;
    }
    return JSON.stringify(root,null,2);
  });

  registerText("xml-formatter","XML Formatter","Paste XML...",value=>{
    const source=value.trim();
    if(!source)throw new Error("Enter XML to format.");
    const tokens=source.replace(/>\s*</g,"><").replace(/(>)(<)(\/*)/g,"$1\n$2$3").split("\n");
    let depth=0;
    return tokens.map(token=>{
      const line=token.trim();
      if(/^<\/[^>]+>/.test(line))depth=Math.max(0,depth-1);
      const formatted=`  `.repeat(depth)+line;
      if(/^<[^!?/][^>]*[^/]?>$/.test(line)&&!/<\/[^>]+>$/.test(line))depth++;
      return formatted;
    }).join("\n");
  });
  registerText("css-minifier","CSS Minifier","Paste CSS...",value=>
    value.replace(/\/\*[\s\S]*?\*\//g,"").replace(/\s+/g," ").replace(/\s*([{}:;,>+~])\s*/g,"$1").replace(/;}/g,"}").trim());
  registerText("unicode-inspector","Unicode Inspector","Paste text...",value=>
    Array.from(value).map((char,index)=>`${index+1}. ${JSON.stringify(char)} — U+${char.codePointAt(0).toString(16).toUpperCase().padStart(4,"0")}`).join("\n")||"No characters to inspect.",
  {button:"Inspect"});
  registerText("sql-formatter","SQL Formatter","SELECT id,name FROM users WHERE active=1...",value=>{
    const keywords=["SELECT","FROM","WHERE","AND","OR","ORDER BY","GROUP BY","HAVING","LIMIT","OFFSET","INSERT INTO","VALUES","UPDATE","SET","DELETE FROM","JOIN","LEFT JOIN","RIGHT JOIN","INNER JOIN","ON","AS"];
    let formatted=value.replace(/\s+/g," ").trim();
    keywords.sort((a,b)=>b.length-a.length).forEach(keyword=>{
      formatted=formatted.replace(new RegExp(`\\b${keyword.replace(/ /g,"\\s+")}\\b`,"ig"),`\n${keyword}`);
    });
    return formatted.replace(/^\n/,"").replace(/\b(AND|OR)\b/gi,"\n  $1");
  });
  registerText("text-diff","Text Diff Checker","Paste first text...",value=>{
    const other=prompt("Paste the second text to compare:");
    if(other===null)return "Comparison cancelled.";
    const a=value.split(/\r?\n/),b=other.split(/\r?\n/),length=Math.max(a.length,b.length),out=[];
    for(let i=0;i<length;i++){
      if(a[i]===b[i])out.push(`  ${a[i]||""}`);
      else{if(a[i]!==undefined)out.push(`- ${a[i]}`);if(b[i]!==undefined)out.push(`+ ${b[i]}`);}
    }
    return out.join("\n");
  });
  registerText("uuid-validator","UUID Validator","Paste a UUID...",value=>{
    const uuid=value.trim();
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uuid)?"Valid UUID":"Not a valid UUID";
  });
  registerText("json-escape","JSON String Escape","Paste text to escape...",value=>{
    if(value.startsWith('"')&&value.endsWith('"')){try{return JSON.parse(value);}catch(_){}}
    return JSON.stringify(value);
  });
  registerText("json-schema","JSON Schema Generator","Paste a JSON sample...",value=>{
    const root=JSON.parse(value);
    function schema(item){
      if(item===null)return {type:"null"};
      if(Array.isArray(item))return {type:"array",items:item.length?schema(item[0]):{}};
      if(typeof item==="object")return {type:"object",properties:Object.fromEntries(Object.entries(item).map(([key,val])=>[key,schema(val)])),required:Object.keys(item)};
      return {type:typeof item==="number"?(Number.isInteger(item)?"integer":"number"):typeof item};
    }
    return JSON.stringify({$schema:"https://json-schema.org/draft/2020-12/schema",...schema(root)},null,2);
  });

  KE.registerTool("html-preview",function(container){
    container.innerHTML=`<div class="form-group"><label for="html-preview-source">HTML</label><textarea id="html-preview-source" placeholder="<h1>Hello!</h1>"></textarea></div><button type="button" class="btn btn-accent" id="html-preview-run">Preview HTML</button><iframe title="HTML preview" sandbox="" style="display:block;width:100%;height:280px;margin-top:16px;border:2px solid var(--border);background:white"></iframe><div class="helper-text">Preview runs in a sandboxed frame.</div>`;
    const input=container.querySelector("#html-preview-source"),frame=container.querySelector("iframe");
    container.querySelector("#html-preview-run").onclick=()=>{frame.srcdoc=input.value;};
  });

  registerText("lorem-generator","Lorem Ipsum Generator","Number of paragraphs (1–10)...",value=>{
    const count=Math.max(1,Math.min(10,Math.floor(Number(value)||1)));
    const paragraph="Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer vitae justo sed augue facilisis blandit. Curabitur varius, sapien at tincidunt luctus, erat erat consequat nibh, eget posuere leo massa sed erat.";
    return Array.from({length:count},()=>paragraph).join("\n\n");
  },{label:"Paragraph count"});
  registerText("text-reverser","Text Reverser","Enter text...",value=>Array.from(value).reverse().join(""));
  registerText("palindrome-checker","Palindrome Checker","Enter a word or phrase...",value=>{
    const normalized=value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
    if(!normalized)throw new Error("Enter a word or phrase.");
    return normalized===Array.from(normalized).reverse().join("")?"This is a palindrome.":"This is not a palindrome.";
  });
  registerText("duplicate-line-remover","Duplicate Line Remover","Paste lines...",value=>[...new Set(value.split(/\r?\n/))].join("\n"));
  registerText("line-sorter","Line Sorter","Paste lines...",value=>value.split(/\r?\n/).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:"base"})).join("\n"));
  registerText("reading-time","Reading Time Calculator","Paste text to estimate reading time...",value=>{
    const words=(value.match(/\S+/g)||[]).length;
    return `${words} words\nAbout ${Math.max(1,Math.ceil(words/225))} minute(s) at 225 words per minute.`;
  },{button:"Estimate"});
  registerText("character-frequency","Character Frequency","Paste text...",value=>{
    const map=new Map();
    for(const char of value.replace(/\s/g,""))map.set(char,(map.get(char)||0)+1);
    return [...map.entries()].sort((a,b)=>b[1]-a[1]).map(([char,count])=>`${JSON.stringify(char)}: ${count}`).join("\n")||"No characters to count.";
  },{button:"Count"});
  registerText("word-frequency","Word Frequency","Paste text...",value=>{
    const words=value.toLocaleLowerCase().match(/[\p{L}\p{N}']+/gu)||[],map=new Map();
    words.forEach(word=>map.set(word,(map.get(word)||0)+1));
    return [...map.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([word,count])=>`${word}: ${count}`).join("\n")||"No words to count.";
  },{button:"Analyze"});

  function registerCalculator(id,title,fields,calculate,description){
    KE.registerTool(id,function(container){
      container.innerHTML=`<div class="form-row">${fields.map(f=>makeInput(`${id}-${f[0]}`,f[1],f[2]||"number",f[3],f[4])).join("")}</div><button type="button" class="btn btn-accent" id="${id}-calculate">Calculate</button><pre class="code-output" id="${id}-result" style="margin-top:16px;white-space:pre-wrap"></pre><div class="helper-text">${esc(description||"")}</div>`;
      const output=container.querySelector(`#${id}-result`);
      container.querySelector(`#${id}-calculate`).onclick=()=>{
        const inputs=fields.map(f=>container.querySelector(`#${id}-${f[0]}`).value.trim());
        if(inputs.some(value=>value==="")){U.toast("Complete every field before calculating.","error");return;}
        const values=inputs.map(Number);
        if(values.some(value=>!Number.isFinite(value))){U.toast("Enter valid numbers in every field.","error");return;}
        try{output.textContent=calculate(...values);}catch(error){U.toast(error.message,"error");}
      };
    });
  }
  registerCalculator("tip-calculator","Tip Calculator",[["bill","Bill amount","number",100],["tip","Tip percentage","number",15],["people","People","number",1]],(bill,tip,people)=>{
    if(bill<0||tip<0||people<1)throw new Error("Use non-negative bill/tip and at least one person.");
    return `Tip: ${(bill*tip/100).toFixed(2)}\nTotal: ${(bill+bill*tip/100).toFixed(2)}\nEach person: ${((bill+bill*tip/100)/people).toFixed(2)}`;
  });
  registerCalculator("sales-tax","Sales Tax Calculator",[["price","Price before tax","number",100],["tax","Tax rate (%)","number",8]],(price,tax)=>{
    if(price<0||tax<0)throw new Error("Values cannot be negative.");
    return `Tax amount: ${(price*tax/100).toFixed(2)}\nPrice after tax: ${(price*(1+tax/100)).toFixed(2)}`;
  });
  registerCalculator("percentage-change","Percentage Change Calculator",[["old","Original value","number",100],["next","New value","number",120]],(oldValue,newValue)=>{
    if(oldValue===0)throw new Error("Original value cannot be zero.");
    const change=(newValue-oldValue)/Math.abs(oldValue)*100;
    return `${Math.abs(change).toFixed(2)}% ${change>=0?"increase":"decrease"}`;
  });
  registerCalculator("split-bill","Split Bill Calculator",[["bill","Bill total","number",120],["people","Number of people","number",4],["tip","Tip (%)","number",0]],(bill,people,tip)=>{
    if(bill<0||people<1||tip<0)throw new Error("Enter a non-negative total/tip and at least one person.");
    return `Total with tip: ${(bill*(1+tip/100)).toFixed(2)}\nEach person pays: ${(bill*(1+tip/100)/people).toFixed(2)}`;
  });
  KE.registerTool("average-calculator",function(container){
    container.innerHTML=`<div class="form-group"><label for="average-numbers">Numbers (comma-separated)</label><textarea id="average-numbers">10, 20, 30</textarea></div><button type="button" class="btn btn-accent" id="average-calculate">Calculate</button><pre class="code-output" id="average-result" style="margin-top:16px;white-space:pre-wrap"></pre>`;
    container.querySelector("#average-calculate").onclick=()=>{
      const raw=container.querySelector("#average-numbers").value,tokens=raw.split(",").map(s=>s.trim()),values=tokens.map(Number);
      if(!raw.trim()||tokens.some(token=>token==="")||values.some(v=>!Number.isFinite(v))){U.toast("Enter comma-separated numbers.","error");return;}
      const mean=values.reduce((sum,v)=>sum+v,0)/values.length,sorted=values.slice().sort((a,b)=>a-b),mid=Math.floor(sorted.length/2),median=sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
      container.querySelector("#average-result").textContent=`Count: ${values.length}\nMean: ${mean}\nMedian: ${median}\nMinimum: ${sorted[0]}\nMaximum: ${sorted[sorted.length-1]}`;
    };
  });
  registerCalculator("ratio-calculator","Ratio Simplifier",[["left","First number","number",12],["right","Second number","number",18]],(a,b)=>{
    if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0||(a===0&&b===0))throw new Error("Enter non-negative integers, not both zero.");
    let x=a,y=b;while(y){[x,y]=[y,x%y];}
    return `Simplified ratio: ${a/x}:${b/x}`;
  });
  registerCalculator("savings-goal","Savings Goal Calculator",[["goal","Savings goal","number",12000],["saved","Already saved","number",2000],["months","Months to save","number",10]],(goal,saved,months)=>{
    if(goal<0||saved<0||months<=0)throw new Error("Goal and savings must be non-negative; months must be greater than zero.");
    return `Remaining: ${Math.max(0,goal-saved).toFixed(2)}\nSave per month: ${(Math.max(0,goal-saved)/months).toFixed(2)}`;
  });
  registerCalculator("pace-calculator","Running Pace Calculator",[["distance","Distance (km)","number",5],["minutes","Time (minutes)","number",30]],(distance,minutes)=>{
    if(distance<=0||minutes<=0)throw new Error("Distance and time must be greater than zero.");
    const pace=minutes/distance,whole=Math.floor(pace),seconds=Math.round((pace-whole)*60);
    return `Pace: ${whole}:${String(seconds%60).padStart(2,"0")} min/km\nSpeed: ${(distance/(minutes/60)).toFixed(2)} km/h`;
  });

  KE.registerTool("study-planner",function(container){
    const saved=KE.Storage.get("extra:study-planner",null);
    const studyState=saved&&typeof saved==="object"?saved:{subjects:"",hours:4};
    container.innerHTML=`<div class="form-row"><div class="form-group"><label for="study-subjects">Subjects (one per line)</label><textarea id="study-subjects" placeholder="Math\nPhysics\nHistory"></textarea></div><div class="form-group"><label for="study-hours">Available study hours</label><input id="study-hours" type="number" min="1" value="4"></div></div><button type="button" class="btn btn-accent" id="study-plan">Make a plan</button><div class="result-panel" id="study-plan-output"></div>`;
    const subjectsInput=container.querySelector("#study-subjects"),hoursInput=container.querySelector("#study-hours");
    subjectsInput.value=typeof studyState.subjects==="string"?studyState.subjects:"";
    hoursInput.value=Number.isFinite(Number(studyState.hours))?String(studyState.hours):"4";
    const reminder=KE.Reminders.mount(container,"study-planner",()=>subjectsInput.value.trim().length>0);
    function saveStudyInputs(){
      if(!KE.Storage.set("extra:study-planner",{subjects:subjectsInput.value,hours:hoursInput.value})){
        U.toast("Could not save your study plan.","error");
      }
      reminder.changed();
    }
    subjectsInput.addEventListener("input",saveStudyInputs);
    hoursInput.addEventListener("input",saveStudyInputs);
    container.querySelector("#study-plan").onclick=()=>{
      const subjects=subjectsInput.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean),hours=Number(hoursInput.value);
      if(!subjects.length||!Number.isFinite(hours)||hours<=0){U.toast("Add subjects and a positive number of hours.","error");return;}
      const slots=Math.floor(hours*60/subjects.length),rest=hours*60%subjects.length;
      container.querySelector("#study-plan-output").textContent=subjects.map((s,i)=>`${i+1}. ${s}: ${slots+(i<rest?1:0)} minutes`).join("\n");
    };
  });
  KE.registerTool("exam-countdown",function(container){
    container.innerHTML=`<div class="form-row"><div class="form-group"><label for="exam-name">Exam name</label><input id="exam-name" type="text" placeholder="Mathematics"></div><div class="form-group"><label for="exam-date">Exam date</label><input id="exam-date" type="date"></div></div><button type="button" class="btn btn-accent" id="exam-count">Calculate countdown</button><div class="result-panel" id="exam-result"></div>`;
    container.querySelector("#exam-count").onclick=()=>{
      const value=container.querySelector("#exam-date").value;
      if(!value){U.toast("Choose the exam date.","error");return;}
      const [y,m,d]=value.split("-").map(Number),date=Date.UTC(y,m-1,d),now=new Date(),today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()),days=Math.ceil((date-today)/86400000);
      container.querySelector("#exam-result").textContent=days<0?"That date has already passed.":days===0?"Your exam is today.":`${days} day(s) until ${container.querySelector("#exam-name").value||"your exam"}.`;
    };
  });
  KE.registerTool("flashcards",function(container){
    container.innerHTML=`<div class="form-group"><label for="flashcard-data">Cards (one question | answer per line)</label><textarea id="flashcard-data" placeholder="What is 2 + 2? | 4"></textarea></div><div class="btn-row"><button type="button" class="btn btn-accent" id="flashcard-load">Load cards</button><button type="button" class="btn btn-secondary" id="flashcard-flip">Show answer</button><button type="button" class="btn btn-secondary" id="flashcard-next">Next card</button></div><div class="result-panel" id="flashcard-view">Add cards to begin.</div>`;
    let cards=[],index=0,showAnswer=false;
    const view=container.querySelector("#flashcard-view");
    function render(){if(!cards.length){view.textContent="Add cards to begin.";return;}view.textContent=`Card ${index+1} of ${cards.length}\n\n${showAnswer?cards[index][1]:cards[index][0]}`;}
    container.querySelector("#flashcard-load").onclick=()=>{cards=container.querySelector("#flashcard-data").value.split(/\r?\n/).map(row=>row.split("|").map(s=>s.trim())).filter(row=>row.length===2&&row[0]&&row[1]);index=0;showAnswer=false;if(!cards.length)U.toast("Add at least one question | answer pair.","error");render();};
    container.querySelector("#flashcard-flip").onclick=()=>{if(cards.length){showAnswer=!showAnswer;render();}};
    container.querySelector("#flashcard-next").onclick=()=>{if(cards.length){index=(index+1)%cards.length;showAnswer=false;render();}};
  });
  KE.registerTool("grade-planner",function(container){
    container.innerHTML=`<div class="form-row"><div class="form-group"><label for="grade-current">Current points</label><input id="grade-current" type="number" min="0" value="60"></div><div class="form-group"><label for="grade-total">Points possible so far</label><input id="grade-total" type="number" min="1" value="80"></div><div class="form-group"><label for="grade-target">Target percentage</label><input id="grade-target" type="number" min="0" max="100" value="85"></div><div class="form-group"><label for="grade-final">Remaining exam points</label><input id="grade-final" type="number" min="1" value="100"></div></div><button type="button" class="btn btn-accent" id="grade-calc">Calculate required score</button><div class="result-panel" id="grade-result"></div>`;
    container.querySelector("#grade-calc").onclick=()=>{
      const current=Number(container.querySelector("#grade-current").value),total=Number(container.querySelector("#grade-total").value),target=Number(container.querySelector("#grade-target").value),final=Number(container.querySelector("#grade-final").value);
      if([current,total,target,final].some(n=>!Number.isFinite(n))||total<=0||final<=0||target<0||target>100){U.toast("Enter valid point totals and a target from 0 to 100%.","error");return;}
      const needed=(target/100*(total+final)-current)/final*100;
      container.querySelector("#grade-result").textContent=needed<=0?"You have already reached your target.":needed>100?`You would need ${needed.toFixed(1)}%; the target is no longer reachable.`:`You need ${needed.toFixed(1)}% on the remaining exam.`;
    };
  });
  KE.registerTool("study-break-planner",function(container){
    container.innerHTML=`<div class="form-group"><label for="study-break-minutes">Study time (minutes)</label><input id="study-break-minutes" type="number" min="1" value="50"></div><button type="button" class="btn btn-accent" id="study-break-calc">Plan breaks</button><div class="result-panel" id="study-break-result"></div>`;
    container.querySelector("#study-break-calc").onclick=()=>{
      const mins=Number(container.querySelector("#study-break-minutes").value);
      if(!Number.isFinite(mins)||mins<1){U.toast("Enter a positive study duration.","error");return;}
      const cycles=Math.floor(mins/25),remaining=mins%25;
      container.querySelector("#study-break-result").textContent=`Study for 25 minutes, then rest for 5 minutes.\n${cycles} complete focus cycle(s)${remaining?`\nFinish with ${remaining} additional focus minute(s).`:""}`;
    };
  });

  KE.registerTool("quick-notes",function(container){
    const key="extra:quick-notes";
    container.innerHTML=`<div class="form-group"><label for="quick-notes-input">Your notes</label><textarea id="quick-notes-input" style="min-height:260px" placeholder="Write a note..."></textarea></div><div class="helper-text" id="quick-notes-status">Saved.</div><button type="button" class="btn btn-secondary" id="quick-notes-clear">Clear notes</button>`;
    const input=container.querySelector("#quick-notes-input"),status=container.querySelector("#quick-notes-status");
    input.value=KE.Storage.get(key,"");
    const reminder=KE.Reminders.mount(container,"quick-notes",()=>input.value.trim().length>0);
    input.addEventListener("input",()=>{
      if(KE.Storage.set(key,input.value))status.textContent="Saved.";
      else status.textContent="Could not save your notes. Try again.";
      reminder.changed();
    });
    container.querySelector("#quick-notes-clear").onclick=()=>{
      input.value="";
      if(KE.Storage.set(key,""))status.textContent="Notes cleared.";
      else status.textContent="Could not clear notes.";
      reminder.changed();
    };
  });
  KE.registerTool("checklist",function(container){
    const key="extra:checklist";
    const draftKey="extra:checklist-draft";
    let items=KE.Storage.get(key,[]);
    if(!Array.isArray(items))items=[];
    container.innerHTML=`<div class="form-row"><div class="form-group"><label for="checklist-new">New item</label><input id="checklist-new" type="text" placeholder="Add a task"></div><button type="button" class="btn btn-accent" id="checklist-add" style="align-self:end">Add item</button></div><div id="checklist-items"></div>`;
    const list=container.querySelector("#checklist-items");
    const input=container.querySelector("#checklist-new");
    input.value=KE.Storage.get(draftKey,"");
    const reminder=KE.Reminders.mount(container,"checklist",()=>items.some(item=>!item.done)||input.value.trim().length>0);
    function render(){
      list.replaceChildren();
      items.forEach((item,index)=>{
        const row=document.createElement("label");row.className="file-item";
        const check=document.createElement("input");check.type="checkbox";check.checked=!!item.done;
        const name=document.createElement("span");name.textContent=item.text;name.style.flex="1";name.style.textDecoration=item.done?"line-through":"";
        const remove=document.createElement("button");remove.type="button";remove.className="btn btn-sm";remove.textContent="Remove";
        check.onchange=()=>{item.done=check.checked;save();render();};
        remove.onclick=()=>{items.splice(index,1);save();render();};
        row.append(check,name,remove);list.appendChild(row);
      });
    }
    function save(){
      if(!KE.Storage.set(key,items))U.toast("Could not save checklist.","error");
      reminder.changed();
    }
    input.addEventListener("input",()=>{
      if(!KE.Storage.set(draftKey,input.value))U.toast("Could not save checklist draft.","error");
      reminder.changed();
    });
    container.querySelector("#checklist-add").onclick=()=>{
      const value=input.value.trim();
      if(!value)return;
      items.push({text:value,done:false});
      input.value="";
      if(!KE.Storage.set(draftKey,""))U.toast("Could not clear checklist draft.","error");
      save();
      render();
    };
    render();
  });
  KE.registerTool("random-picker",function(container){
    container.innerHTML=`<div class="form-group"><label for="picker-list">Options (one per line)</label><textarea id="picker-list" placeholder="Option A\nOption B\nOption C"></textarea></div><button type="button" class="btn btn-accent" id="picker-pick">Pick one</button><div class="result-panel" id="picker-result"></div>`;
    container.querySelector("#picker-pick").onclick=()=>{
      const options=container.querySelector("#picker-list").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
      if(!options.length){U.toast("Add at least one option.","error");return;}
      container.querySelector("#picker-result").textContent=options[Math.floor(Math.random()*options.length)];
    };
  });
  KE.registerTool("habit-tracker",function(container){
    const key="extra:habit";
    let state=KE.Storage.get(key,{date:"",done:false});
    if(!state||typeof state!=="object")state={date:"",done:false};
    const date=new Date(),today=[date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
    if(state.date!==today)state={date:today,done:false};
    container.innerHTML=`<div class="result-panel"><div class="result-big"><div class="num" id="habit-status"></div><div class="lbl">Today's habit</div></div><button type="button" class="btn btn-accent" id="habit-toggle"></button></div><div class="helper-text">A simple daily check-in saved on this device.</div>`;
    const status=container.querySelector("#habit-status"),button=container.querySelector("#habit-toggle");
    function render(){status.textContent=state.done?"Done!":"Not yet";button.textContent=state.done?"Undo today":"Mark done";KE.Storage.set(key,state);}
    button.onclick=()=>{state.done=!state.done;render();};
    render();
  });

  KE.registerTool("date-countdown",function(container){
    container.innerHTML=`<div class="form-row"><div class="form-group"><label for="countdown-title">Event</label><input id="countdown-title" type="text" placeholder="Holiday"></div><div class="form-group"><label for="countdown-date">Date</label><input id="countdown-date" type="date"></div></div><button type="button" class="btn btn-accent" id="countdown-run">Start countdown</button><div class="result-panel" id="countdown-result"></div>`;
    container.querySelector("#countdown-run").onclick=()=>{
      const value=container.querySelector("#countdown-date").value;
      if(!value){U.toast("Choose a date.","error");return;}
      const [y,m,d]=value.split("-").map(Number),target=Date.UTC(y,m-1,d),now=new Date(),today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()),days=Math.ceil((target-today)/86400000);
      const event=container.querySelector("#countdown-title").value.trim()||"Event";
      container.querySelector("#countdown-result").textContent=days<0?`${event} was ${Math.abs(days)} day(s) ago.`:days===0?`${event} is today!`:`${days} day(s) until ${event}.`;
    };
  });
  KE.registerTool("business-days",function(container){
    container.innerHTML=`<div class="form-row"><div class="form-group"><label for="business-start">Start date</label><input id="business-start" type="date"></div><div class="form-group"><label for="business-end">End date</label><input id="business-end" type="date"></div></div><button type="button" class="btn btn-accent" id="business-run">Count weekdays</button><div class="result-panel" id="business-result"></div><div class="helper-text">Counts Monday–Friday only; public holidays are not included.</div>`;
    container.querySelector("#business-run").onclick=()=>{
      const a=container.querySelector("#business-start").value,b=container.querySelector("#business-end").value;
      if(!a||!b){U.toast("Choose both dates.","error");return;}
      const start=a<b?a:b,end=a<b?b:a,[sy,sm,sd]=start.split("-").map(Number),[ey,em,ed]=end.split("-").map(Number);
      const date=new Date(Date.UTC(sy,sm-1,sd)),last=Date.UTC(ey,em-1,ed);let count=0;
      while(date.getTime()<=last){const day=date.getUTCDay();if(day!==0&&day!==6)count++;date.setUTCDate(date.getUTCDate()+1);}
      container.querySelector("#business-result").textContent=`${count} business day(s), inclusive.`;
    };
  });
  KE.registerTool("time-arithmetic",function(container){
    container.innerHTML=`<div class="form-row"><div class="form-group"><label for="time-start">Start time</label><input id="time-start" type="time" value="09:00"></div><div class="form-group"><label for="time-duration">Duration (minutes)</label><input id="time-duration" type="number" value="90"></div><div class="form-group"><label for="time-operation">Operation</label><select id="time-operation"><option value="add">Add</option><option value="subtract">Subtract</option></select></div></div><button type="button" class="btn btn-accent" id="time-arithmetic-run">Calculate</button><div class="result-panel" id="time-arithmetic-result"></div>`;
    container.querySelector("#time-arithmetic-run").onclick=()=>{
      const value=container.querySelector("#time-start").value,mins=Number(container.querySelector("#time-duration").value),op=container.querySelector("#time-operation").value;
      if(!value||!Number.isFinite(mins)||mins<0){U.toast("Enter a valid time and non-negative duration.","error");return;}
      const [h,m]=value.split(":").map(Number),base=h*60+m+(op==="add"?mins:-mins),normalized=((Math.round(base)%1440)+1440)%1440;
      container.querySelector("#time-arithmetic-result").textContent=`${String(Math.floor(normalized/60)).padStart(2,"0")}:${String(normalized%60).padStart(2,"0")}${base<0||base>=1440?" (next/previous day)":""}`;
    };
  });
  KE.registerTool("work-hours",function(container){
    container.innerHTML=`<div class="form-row"><div class="form-group"><label for="work-start">Start time</label><input id="work-start" type="time" value="09:00"></div><div class="form-group"><label for="work-end">End time</label><input id="work-end" type="time" value="17:00"></div><div class="form-group"><label for="work-break">Unpaid break (minutes)</label><input id="work-break" type="number" min="0" value="30"></div></div><button type="button" class="btn btn-accent" id="work-calc">Calculate hours</button><div class="result-panel" id="work-result"></div>`;
    container.querySelector("#work-calc").onclick=()=>{
      const a=container.querySelector("#work-start").value,b=container.querySelector("#work-end").value,br=Number(container.querySelector("#work-break").value);
      if(!a||!b||!Number.isFinite(br)||br<0){U.toast("Enter valid times and break duration.","error");return;}
      const [ah,am]=a.split(":").map(Number),[bh,bm]=b.split(":").map(Number);let minutes=bh*60+bm-ah*60-am;if(minutes<0)minutes+=1440;minutes=Math.max(0,minutes-br);
      container.querySelector("#work-result").textContent=`${Math.floor(minutes/60)} hour(s), ${minutes%60} minute(s).`;
    };
  });

  KE.registerTool("random-number",function(container){
    container.innerHTML=`<div class="form-row"><div class="form-group"><label for="random-min">Minimum (inclusive)</label><input id="random-min" type="number" value="1"></div><div class="form-group"><label for="random-max">Maximum (inclusive)</label><input id="random-max" type="number" value="100"></div></div><button type="button" class="btn btn-accent" id="random-generate">Generate</button><div class="result-panel" id="random-result"></div>`;
    container.querySelector("#random-generate").onclick=()=>{
      const min=Number(container.querySelector("#random-min").value),max=Number(container.querySelector("#random-max").value);
      if(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||min>max){U.toast("Enter whole-number bounds with minimum no larger than maximum.","error");return;}
      const range=max-min+1;if(range>4294967296){U.toast("Choose a range no larger than 4,294,967,296 values.","error");return;}
      const cryptoObj=window.crypto;
      const value=cryptoObj&&cryptoObj.getRandomValues?min+Math.floor(cryptoObj.getRandomValues(new Uint32Array(1))[0]/4294967296*range):min+Math.floor(Math.random()*range);
      container.querySelector("#random-result").textContent=String(value);
    };
  });
  KE.registerTool("base-converter",function(container){
    container.innerHTML=`<div class="form-row"><div class="form-group"><label for="base-value">Integer</label><input id="base-value" type="text" value="255"></div><div class="form-group"><label for="base-from">From base</label><select id="base-from"><option>2</option><option>8</option><option selected>10</option><option>16</option></select></div></div><button type="button" class="btn btn-accent" id="base-convert">Convert</button><div class="result-panel" id="base-result"></div>`;
    container.querySelector("#base-convert").onclick=()=>{
      const value=container.querySelector("#base-value").value.trim(),base=Number(container.querySelector("#base-from").value),parsed=parseInt(value,base);
      if(!value||!Number.isSafeInteger(parsed)||parsed.toString(base)!==value.toLowerCase().replace(/^0+(?=[0-9a-f])/,"")){U.toast("Enter a valid integer for the selected base.","error");return;}
      container.querySelector("#base-result").textContent=`Binary: ${parsed.toString(2)}\nOctal: ${parsed.toString(8)}\nDecimal: ${parsed.toString(10)}\nHexadecimal: ${parsed.toString(16).toUpperCase()}`;
    };
  });
  KE.registerTool("color-contrast",function(container){
    container.innerHTML=`<div class="form-row"><div class="form-group"><label for="contrast-fg">Text color</label><input id="contrast-fg" type="color" value="#29281f"></div><div class="form-group"><label for="contrast-bg">Background color</label><input id="contrast-bg" type="color" value="#fffdf7"></div></div><button type="button" class="btn btn-accent" id="contrast-check">Check contrast</button><div id="contrast-preview" class="result-panel" style="font-size:22px;text-align:center;padding:32px">Readable text preview</div><div class="helper-text" id="contrast-result"></div>`;
    const lum=hex=>{const values=hex.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));return .2126*values[0]+.7152*values[1]+.0722*values[2];};
    container.querySelector("#contrast-check").onclick=()=>{
      const fg=container.querySelector("#contrast-fg").value,bg=container.querySelector("#contrast-bg").value,a=lum(fg),b=lum(bg),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
      const preview=container.querySelector("#contrast-preview");preview.style.color=fg;preview.style.background=bg;
      container.querySelector("#contrast-result").textContent=`Contrast ratio: ${ratio.toFixed(2)}:1 — ${ratio>=7?"AAA pass":ratio>=4.5?"AA pass":ratio>=3?"AA large-text only":"Fails WCAG AA for normal text"}.`;
    };
    container.querySelector("#contrast-check").click();
  });
  KE.registerTool("password-checker",function(container){
    container.innerHTML=`<div class="form-group"><label for="password-check">Password (checked locally, never saved)</label><input id="password-check" type="password" autocomplete="off"></div><div class="result-panel" id="password-check-result"></div>`;
    const input=container.querySelector("#password-check"),result=container.querySelector("#password-check-result");
    input.addEventListener("input",()=>{
      const p=input.value,classes=[/[a-z]/.test(p),/[A-Z]/.test(p),/\d/.test(p),/[^A-Za-z0-9]/.test(p)].filter(Boolean).length;
      const score=Math.min(4,Math.floor(p.length/4)+Math.max(0,classes-1));
      result.textContent=!p?"Enter a password to check it.":`${["Very weak","Weak","Fair","Strong","Very strong"][score]}\nLength: ${p.length} characters\nCharacter groups used: ${classes} of 4`;
    });
  });
  KE.registerTool("file-size-converter",function(container){
    container.innerHTML=`<div class="form-group"><label for="size-bytes">Size in bytes</label><input id="size-bytes" type="number" min="0" step="any" value="1048576"></div><button type="button" class="btn btn-accent" id="size-convert">Convert</button><div class="result-panel" id="size-result"></div>`;
    container.querySelector("#size-convert").onclick=()=>{
      const value=Number(container.querySelector("#size-bytes").value);
      if(!Number.isFinite(value)||value<0){U.toast("Enter a non-negative size.","error");return;}
      const units=["B","KB","MB","GB","TB"],lines=[];
      units.forEach((unit,index)=>lines.push(`${unit} (base 1024): ${(value/Math.pow(1024,index)).toFixed(2)}`));
      container.querySelector("#size-result").textContent=lines.join("\n");
    };
  });
  KE.registerTool("cooking-converter",function(container){
    container.innerHTML=`<div class="form-row"><div class="form-group"><label for="cook-value">Amount</label><input id="cook-value" type="number" min="0" step="any" value="1"></div><div class="form-group"><label for="cook-unit">Unit</label><select id="cook-unit"><option value="cup">US cup</option><option value="tbsp">Tablespoon</option><option value="tsp">Teaspoon</option><option value="ml">Millilitre</option></select></div></div><button type="button" class="btn btn-accent" id="cook-convert">Convert</button><div class="result-panel" id="cook-result"></div><div class="helper-text">Approximate US volume conversions: 1 cup = 16 tbsp = 48 tsp = 236.588 ml.</div>`;
    const ml={cup:236.588,tbsp:14.7868,tsp:4.92892,ml:1};
    container.querySelector("#cook-convert").onclick=()=>{
      const amount=Number(container.querySelector("#cook-value").value),unit=container.querySelector("#cook-unit").value;
      if(!Number.isFinite(amount)||amount<0){U.toast("Enter a non-negative amount.","error");return;}
      const volume=amount*ml[unit];
      container.querySelector("#cook-result").textContent=`Cups: ${(volume/ml.cup).toFixed(3)}\nTablespoons: ${(volume/ml.tbsp).toFixed(2)}\nTeaspoons: ${(volume/ml.tsp).toFixed(2)}\nMillilitres: ${volume.toFixed(2)}`;
    };
  });
  KE.registerTool("network-status",function(container){
    container.innerHTML=`<div class="result-panel" id="network-status"></div><button type="button" class="btn btn-secondary" id="network-refresh">Refresh status</button><div class="helper-text">Connection details are provided by your browser and may be estimates.</div>`;
    const output=container.querySelector("#network-status");
    function refresh(){
      const online=navigator.onLine,connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
      output.textContent=`Status: ${online?"Online":"Offline"}${connection?`\nConnection type: ${connection.effectiveType||connection.type||"unknown"}\nEstimated downlink: ${connection.downlink||"unknown"} Mbps\nSave-data: ${connection.saveData?"on":"off"}`:"\nDetailed connection information is not available in this browser."}`;
    }
    refresh();
    container.querySelector("#network-refresh").onclick=refresh;
    window.addEventListener("online",refresh);window.addEventListener("offline",refresh);
    container._cleanup=()=>{window.removeEventListener("online",refresh);window.removeEventListener("offline",refresh);};
  });

  function registerImageTool(id,mode){
    KE.registerTool(id,function(container){
      container.innerHTML=`<div class="form-group"><label for="${id}-file">Choose an image</label><input id="${id}-file" type="file" accept="image/*"></div><div id="${id}-output" class="result-panel"></div>`;
      const fileInput=container.querySelector(`#${id}-file`),output=container.querySelector(`#${id}-output`);
      let currentUrl=null;
      fileInput.addEventListener("change",()=>{
        const file=fileInput.files&&fileInput.files[0];if(!file)return;
        if(currentUrl)URL.revokeObjectURL(currentUrl);
        currentUrl=URL.createObjectURL(file);
        const image=new Image();
        image.onload=()=>{
          if(mode==="info"){output.textContent=`Name: ${file.name}\nType: ${file.type||"unknown"}\nFile size: ${U.formatBytes(file.size)}\nDimensions: ${image.naturalWidth} × ${image.naturalHeight}`;return;}
          const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
          if(!ctx){U.toast("Canvas is not available in this browser.","error");return;}
          const limit=mode==="palette"?256:1400;
          const scale=Math.min(1,limit/Math.max(image.naturalWidth,image.naturalHeight));
          canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
          ctx.drawImage(image,0,0,canvas.width,canvas.height);
          if(mode==="grayscale"){
            const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
            for(let i=0;i<pixels.data.length;i+=4){const gray=.299*pixels.data[i]+.587*pixels.data[i+1]+.114*pixels.data[i+2];pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=gray;}
            ctx.putImageData(pixels,0,0);
            const link=document.createElement("button");link.type="button";link.className="btn btn-secondary";link.textContent="Preview & share grayscale PNG";
            link.addEventListener("click",()=>canvas.toBlob(blob=>{if(blob)U.downloadBlob("grayscale.png",blob);else U.toast("Could not export grayscale PNG.","error");},"image/png"));
            output.replaceChildren(canvas,link);
            canvas.style.maxWidth="100%";canvas.style.height="auto";return;
          }
          if(mode==="palette"){
            const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data,map=new Map();
            for(let i=0;i<pixels.length;i+=16){const r=Math.round(pixels[i]/32)*32,g=Math.round(pixels[i+1]/32)*32,b=Math.round(pixels[i+2]/32)*32,key=[r,g,b].map(n=>Math.min(255,n).toString(16).padStart(2,"0")).join("");map.set(key,(map.get(key)||0)+1);}
            output.innerHTML="<div class='helper-text'>Approximate colors from the resized image:</div>";
            [...map.entries()].sort((a,b)=>b[1]-a[1]).slice(0,8).forEach(([hex])=>{const swatch=document.createElement("div");swatch.className="file-item";swatch.innerHTML=`<span style="width:28px;height:28px;background:#${hex};border:1px solid var(--border)"></span><code>#${hex.toUpperCase()}</code>`;output.appendChild(swatch);});
            return;
          }
          if(mode==="favicon"){
            const icon=document.createElement("canvas");icon.width=icon.height=64;const ictx=icon.getContext("2d");
            const size=Math.min(image.naturalWidth,image.naturalHeight),sx=(image.naturalWidth-size)/2,sy=(image.naturalHeight-size)/2;
            ictx.drawImage(image,sx,sy,size,size,0,0,64,64);
            const link=document.createElement("button");link.type="button";link.className="btn btn-secondary";link.textContent="Preview & share 64×64 favicon";
            link.addEventListener("click",()=>icon.toBlob(blob=>{if(blob)U.downloadBlob("favicon.png",blob);else U.toast("Could not export favicon PNG.","error");},"image/png"));
            output.replaceChildren(icon,link);icon.style.width="64px";icon.style.height="64px";
          }
        };
        image.onerror=()=>U.toast("Could not read that image file.","error");
        image.src=currentUrl;
      });
      container._cleanup=()=>{if(currentUrl)URL.revokeObjectURL(currentUrl);};
    });
  }
  registerImageTool("image-info","info");
  registerImageTool("image-palette","palette");
  registerImageTool("grayscale-image","grayscale");
  registerImageTool("favicon-maker","favicon");

  function getPdf(){
    if(typeof PDFLib==="undefined")throw new Error("PDF library failed to load. Connect to the internet and retry.");
  }
  function toRomanNumeral(number){
    if(!Number.isSafeInteger(number)||number<1||number>3999)throw new Error("Roman numeral page numbers support values from 1 to 3,999.");
    const values=[
      [1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],
      [50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"],
    ];
    let remaining=number,result="";
    values.forEach(([value,symbol])=>{
      while(remaining>=value){result+=symbol;remaining-=value;}
    });
    return result;
  }
  function formatPdfPageNumber(number,format){
    if(format==="roman-upper")return toRomanNumeral(number);
    if(format==="roman-lower")return toRomanNumeral(number).toLowerCase();
    return String(number);
  }
  function buildPdfPageNumberLabels(selectedPages,start,options){
    const config=options||{},pages=config.skipFirst?selectedPages.slice(1):selectedPages,total=pages.length;
    return pages.map((pageIndex,index)=>{
      const number=start+index,formatted=formatPdfPageNumber(number,config.format);
      const label=config.format==="page"?`Page ${formatted}`:
        config.format==="page-total"?`Page ${formatted} of ${total}`:formatted;
      return {pageIndex,number,label:`${config.prefix||""}${label}${config.suffix||""}`};
    });
  }
  function calculatePdfNumberPosition(width,height,textWidth,size,margin,normalizedX,normalizedY){
    if(textWidth>width-margin*2)throw new Error("The number label does not fit within the page margins.");
    if(height<size+margin*2)throw new Error("The selected margin and font size do not fit on the page.");
    if(!Number.isFinite(normalizedX)||normalizedX<0||normalizedX>1||
       !Number.isFinite(normalizedY)||normalizedY<0||normalizedY>1){
      throw new Error("Choose a position within the page.");
    }
    return {
      x:Math.max(margin,Math.min(width-margin-textWidth,normalizedX*width-textWidth/2)),
      y:Math.max(margin,Math.min(height-margin-size,(1-normalizedY)*height-size/2)),
    };
  }
  KE.PdfNumbering={
    toRomanNumeral,formatPdfPageNumber,buildLabels:buildPdfPageNumberLabels,
    calculatePosition:calculatePdfNumberPosition,
  };
  function pdfTool(id,mode){
    KE.registerTool(id,function(container){
      const numberingControls=mode==="number"?`
        <div class="form-row">
          <div class="form-group"><label for="${id}-text">Starting number</label><input id="${id}-text" type="number" min="1" step="1" value="1"></div>
          <div class="form-group"><label for="${id}-range">Pages to number</label><input id="${id}-range" type="text" placeholder="All pages or 1,3-5"><div class="helper-text">Leave blank for all pages. Number selected pages consecutively from the starting number.</div></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label for="${id}-format">Number format</label><select id="${id}-format"><option value="number">1, 2, 3</option><option value="page">Page 1</option><option value="page-total">Page 1 of 10</option><option value="roman-upper">I, II, III</option><option value="roman-lower">i, ii, iii</option></select></div>
          <div class="form-group"><label for="${id}-position">Position</label><select id="${id}-position"><option value="bottom-center">Bottom center</option><option value="bottom-left">Bottom left</option><option value="bottom-right">Bottom right</option><option value="top-center">Top center</option><option value="top-left">Top left</option><option value="top-right">Top right</option><option value="custom" disabled>Choose an area on the page</option></select></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label for="${id}-size">Font size</label><input id="${id}-size" type="number" min="6" max="36" step="1" value="11"></div>
          <div class="form-group"><label for="${id}-margin">Edge margin (pt)</label><input id="${id}-margin" type="number" min="6" max="72" step="1" value="20"></div>
          <div class="form-group"><label for="${id}-color">Text color</label><input id="${id}-color" type="color" value="#202020"></div>
          <div class="form-group"><label for="${id}-font">Font</label><select id="${id}-font"><option value="Helvetica">Helvetica</option><option value="HelveticaBold">Helvetica Bold</option><option value="TimesRoman">Times Roman</option><option value="TimesRomanBold">Times Roman Bold</option><option value="Courier">Courier</option><option value="CourierBold">Courier Bold</option></select></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label for="${id}-prefix">Prefix</label><input id="${id}-prefix" type="text" maxlength="24" placeholder="Optional"></div>
          <div class="form-group"><label for="${id}-suffix">Suffix</label><input id="${id}-suffix" type="text" maxlength="24" placeholder="Optional"></div>
          <label class="form-group"><span><input id="${id}-skip-first" type="checkbox"> Skip first selected page (cover)</span></label>
        </div>
        <div class="helper-text" id="${id}-preview" aria-live="polite"></div>
        <section class="pdf-number-position-picker hidden" id="${id}-position-picker" aria-label="Choose page number position">
          <div class="form-row">
            <div class="form-group"><label for="${id}-preview-page">Preview page</label><input id="${id}-preview-page" type="number" min="1" step="1" value="1" disabled></div>
            <div class="helper-text">Preview pages included in your range, then click the page to choose an area. The same relative position is used on every numbered page.</div>
          </div>
          <div class="pdf-number-position-stage" id="${id}-position-stage">
            <canvas id="${id}-position-canvas" aria-label="PDF page preview for choosing number position"></canvas>
            <div class="pdf-number-position-marker" id="${id}-position-marker" aria-hidden="true">1</div>
          </div>
          <div class="helper-text" id="${id}-position-status" role="status" aria-live="polite">Choose a PDF to preview a page.</div>
        </section>
      `:"";
      const watermarkControls=mode==="watermark"?`
        <div class="form-row">
          <div class="form-group"><label for="${id}-text">Watermark text</label><input id="${id}-text" type="text" maxlength="120" value="DRAFT"></div>
          <div class="form-group"><label for="${id}-range">Pages to watermark</label><input id="${id}-range" type="text" placeholder="All pages or 1,3-5"></div>
          <div class="form-group"><label for="${id}-position">Placement</label><select id="${id}-position">
            <option value="diagonal-center">Diagonal center</option><option value="center">Center</option>
            <option value="top-left">Top left</option><option value="top-right">Top right</option>
            <option value="bottom-left">Bottom left</option><option value="bottom-right">Bottom right</option>
          </select></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label for="${id}-size">Font size (pt)</label><input id="${id}-size" type="number" min="8" max="96" step="1" value="36"></div>
          <div class="form-group"><label for="${id}-angle">Rotation (degrees)</label><input id="${id}-angle" type="number" min="-180" max="180" step="1" value="-35"></div>
          <div class="form-group"><label for="${id}-opacity">Opacity</label><input id="${id}-opacity" type="range" min="0.05" max="1" step="0.05" value="0.22"></div>
          <div class="form-group"><label for="${id}-color">Color</label><input id="${id}-color" type="color" value="#b82e1e"></div>
          <div class="form-group"><label for="${id}-margin">Edge margin (pt)</label><input id="${id}-margin" type="number" min="0" max="100" step="1" value="24"></div>
        </div>
        <div class="helper-text" id="${id}-preview" aria-live="polite"></div>
      `:"";
      container.innerHTML=`
        <div class="form-group"><label for="${id}-file">Choose a PDF</label><input type="file" id="${id}-file" accept="application/pdf"></div>
        ${numberingControls}
        ${watermarkControls}
        <button type="button" class="btn btn-accent" id="${id}-run">${mode==="info"?"Read information":mode==="reverse"?"Reverse & preview PDF":mode==="watermark"?"Create & preview watermarked PDF":"Create & preview numbered PDF"}</button>
        <div class="result-panel" id="${id}-result" role="status" aria-live="polite"></div>`;
      const fileInput=container.querySelector(`#${id}-file`),result=container.querySelector(`#${id}-result`);
      let previewDocument=null,previewRenderTask=null,previewRevision=0,customX=.5,customY=.94;
      function getNumberedPageIndices(pageCount){
        const range=container.querySelector(`#${id}-range`).value.trim();
        const selected=range?U.parsePageRange(range,pageCount):Array.from({length:pageCount},(_,index)=>index);
        return container.querySelector(`#${id}-skip-first`).checked?selected.slice(1):selected;
      }
      function updatePositionMarker(label){
        const position=container.querySelector(`#${id}-position`).value;
        const marker=container.querySelector(`#${id}-position-marker`);
        const stage=container.querySelector(`#${id}-position-stage`);
        const presets={
          "top-left":{x:.04,y:.05,align:"left"},
          "top-center":{x:.5,y:.05,align:"center"},
          "top-right":{x:.96,y:.05,align:"right"},
          "bottom-left":{x:.04,y:.95,align:"left"},
          "bottom-center":{x:.5,y:.95,align:"center"},
          "bottom-right":{x:.96,y:.95,align:"right"},
        };
        const selected=position==="custom"?{x:customX,y:customY,align:"center"}:(presets[position]||presets["bottom-center"]);
        marker.textContent=label||"";
        marker.hidden=!previewDocument||!label;
        marker.style.left=`${selected.x*100}%`;
        marker.style.top=`${selected.y*100}%`;
        marker.style.textAlign=selected.align;
        marker.style.transform=selected.align==="left"?"translate(0,-50%)":
          selected.align==="right"?"translate(-100%,-50%)":"translate(-50%,-50%)";
        marker.style.color=container.querySelector(`#${id}-color`).value;
        const fontName=container.querySelector(`#${id}-font`).value;
        marker.style.fontFamily=fontName.startsWith("Times")?"serif":fontName.startsWith("Courier")?"monospace":"sans-serif";
        marker.style.fontWeight=fontName.endsWith("Bold")?"700":"400";
        marker.style.fontSize=`${Math.max(9,Math.min(32,Number(container.querySelector(`#${id}-size`).value)||11))}px`;
        stage.classList.toggle("selecting",position==="custom");
      }
      function updateNumberPreview(){
        if(mode!=="number")return;
        const start=Number(container.querySelector(`#${id}-text`).value);
        const format=container.querySelector(`#${id}-format`).value;
        const prefix=container.querySelector(`#${id}-prefix`).value;
        const suffix=container.querySelector(`#${id}-suffix`).value;
        let label="",issue="";
        try{
          if(!Number.isSafeInteger(start)||start<1)throw new Error("Enter a positive starting number.");
          let number=start,total="selected total";
          if(previewDocument){
            const numberedPages=getNumberedPageIndices(previewDocument.numPages);
            const index=numberedPages.indexOf(Number(container.querySelector(`#${id}-preview-page`).value)-1);
            if(index<0)throw new Error("Choose a preview page included in the selected range.");
            number+=index;
            total=numberedPages.length;
          }
          const formatted=formatPdfPageNumber(number,format);
          const base=format==="page-total"?`Page ${formatted} of ${total}`:
            format==="page"?`Page ${formatted}`:formatted;
          label=`${prefix}${base}${suffix}`;
        }catch(error){
          issue=error.message||"Number preview unavailable.";
        }
        const position=container.querySelector(`#${id}-position`);
        const preview=container.querySelector(`#${id}-preview`);
        const skipFirst=container.querySelector(`#${id}-skip-first`).checked;
        preview.textContent=issue?`Preview unavailable: ${issue}`:
          `Preview: ${label} · ${position.options[position.selectedIndex].text} · ${skipFirst?"first selected page skipped":"all selected pages numbered"}`;
        updatePositionMarker(issue?"":label);
      }
      async function renderPositionPage(pageNumber){
        if(!previewDocument)return;
        const revision=++previewRevision;
        if(previewRenderTask){previewRenderTask.cancel();previewRenderTask=null;}
        const stage=container.querySelector(`#${id}-position-stage`);
        const canvas=container.querySelector(`#${id}-position-canvas`);
        const status=container.querySelector(`#${id}-position-status`);
        try{
          const numberedPages=getNumberedPageIndices(previewDocument.numPages);
          if(!numberedPages.length)throw new Error("No pages remain to number. Adjust the page range or cover-page setting.");
          if(!numberedPages.includes(pageNumber-1))throw new Error("Choose a preview page included in the selected range.");
          status.textContent="Rendering page preview…";
          const page=await previewDocument.getPage(pageNumber);
          if(revision!==previewRevision)return;
          const baseViewport=page.getViewport({scale:1});
          const scale=Math.min(680/baseViewport.width,480/baseViewport.height,1.25);
          const viewport=page.getViewport({scale});
          canvas.width=Math.ceil(viewport.width);
          canvas.height=Math.ceil(viewport.height);
          const context=canvas.getContext("2d");
          if(!context)throw new Error("Canvas preview is unavailable in this browser.");
          const task=page.render({canvasContext:context,viewport});
          previewRenderTask=task;
          await task.promise;
          if(revision!==previewRevision)return;
          stage.classList.remove("hidden");
          status.textContent=`Page ${pageNumber} of ${previewDocument.numPages}. Click the page to choose the number position.`;
          updateNumberPreview();
        }catch(error){
          if(revision!==previewRevision)return;
          stage.classList.add("hidden");
          status.textContent=`Page preview unavailable: ${error.message||"Could not render this page."}`;
          updateNumberPreview();
        }
      }
      async function showSelectedPositionPage(useFirstPage){
        if(!previewDocument)return;
        const revision=++previewRevision;
        if(previewRenderTask){previewRenderTask.cancel();previewRenderTask=null;}
        const pageInput=container.querySelector(`#${id}-preview-page`);
        const status=container.querySelector(`#${id}-position-status`);
        try{
          const numberedPages=getNumberedPageIndices(previewDocument.numPages);
          if(!numberedPages.length)throw new Error("No pages remain to number. Adjust the page range or cover-page setting.");
          let pageIndex=Number(pageInput.value)-1;
          if(useFirstPage||!numberedPages.includes(pageIndex))pageIndex=numberedPages[0];
          pageInput.value=String(pageIndex+1);
          await renderPositionPage(pageIndex+1);
        }catch(error){
          if(revision!==previewRevision)return;
          container.querySelector(`#${id}-position-stage`).classList.add("hidden");
          status.textContent=error.message||"Choose a valid page range.";
          updateNumberPreview();
        }
      }
      async function loadNumberingPreview(file){
        const picker=container.querySelector(`#${id}-position-picker`);
        const customOption=container.querySelector(`#${id}-position`).querySelector('option[value="custom"]');
        const pageInput=container.querySelector(`#${id}-preview-page`);
        const status=container.querySelector(`#${id}-position-status`);
        const revision=++previewRevision;
        if(previewRenderTask){previewRenderTask.cancel();previewRenderTask=null;}
        if(previewDocument){previewDocument.destroy();previewDocument=null;}
        picker.classList.toggle("hidden",!file);
        customOption.disabled=true;
        pageInput.disabled=true;
        container.querySelector(`#${id}-position-stage`).classList.add("hidden");
        if(!file){
          if(container.querySelector(`#${id}-position`).value==="custom")container.querySelector(`#${id}-position`).value="bottom-center";
          status.textContent="Choose a PDF to preview a page.";
          updateNumberPreview();
          return;
        }
        status.textContent="Loading PDF page preview…";
        try{
          if(typeof pdfjsLib==="undefined")throw new Error("The PDF page preview library failed to load.");
          if(!pdfjsLib.GlobalWorkerOptions.workerSrc){
            pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
          }
          const loading=pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())});
          const loadedDocument=await loading.promise;
          if(revision!==previewRevision){loadedDocument.destroy();return;}
          previewDocument=loadedDocument;
          customOption.disabled=false;
          pageInput.disabled=false;
          pageInput.max=String(loadedDocument.numPages);
          pageInput.value="1";
          await showSelectedPositionPage(true);
        }catch(error){
          if(revision!==previewRevision)return;
          status.textContent=`Page preview unavailable: ${error.message||"Could not load this PDF."} Use a preset position instead.`;
          if(container.querySelector(`#${id}-position`).value==="custom")container.querySelector(`#${id}-position`).value="bottom-center";
          updateNumberPreview();
        }
      }
      if(mode==="number"){
        [`${id}-text`,`${id}-range`,`${id}-format`,`${id}-position`,`${id}-size`,`${id}-margin`,`${id}-color`,`${id}-font`,`${id}-prefix`,`${id}-suffix`,`${id}-skip-first`].forEach(controlId=>{
          const control=container.querySelector(`#${controlId}`);
          control.addEventListener("input",updateNumberPreview);
          control.addEventListener("change",updateNumberPreview);
        });
        fileInput.addEventListener("change",()=>loadNumberingPreview(fileInput.files&&fileInput.files[0]));
        container.querySelector(`#${id}-range`).addEventListener("change",()=>showSelectedPositionPage(true));
        container.querySelector(`#${id}-skip-first`).addEventListener("change",()=>showSelectedPositionPage(true));
        container.querySelector(`#${id}-preview-page`).addEventListener("change",event=>renderPositionPage(Number(event.target.value)));
        container.querySelector(`#${id}-position-stage`).addEventListener("pointerdown",event=>{
          if(!previewDocument)return;
          const canvas=container.querySelector(`#${id}-position-canvas`),rect=canvas.getBoundingClientRect();
          if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)return;
          event.preventDefault();
          customX=Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width));
          customY=Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height));
          container.querySelector(`#${id}-position`).value="custom";
          updateNumberPreview();
        });
        container._cleanup=()=>{
          previewRevision++;
          if(previewRenderTask){previewRenderTask.cancel();previewRenderTask=null;}
          if(previewDocument){previewDocument.destroy();previewDocument=null;}
        };
        updateNumberPreview();
      }
      function updateWatermarkPreview(){
        if(mode!=="watermark")return;
        const position=container.querySelector(`#${id}-position`);
        const opacity=Number(container.querySelector(`#${id}-opacity`).value);
        const preview=container.querySelector(`#${id}-preview`);
        preview.textContent=`Preview: ${container.querySelector(`#${id}-text`).value || "Watermark"} · ${position.options[position.selectedIndex].text} · ${Math.round(opacity*100)}% opacity`;
        preview.style.color=container.querySelector(`#${id}-color`).value;
      }
      if(mode==="watermark"){
        [`${id}-text`,`${id}-position`,`${id}-size`,`${id}-angle`,`${id}-opacity`,`${id}-color`,`${id}-margin`].forEach(controlId=>{
          const control=container.querySelector(`#${controlId}`);
          control.addEventListener("input",updateWatermarkPreview);
          control.addEventListener("change",updateWatermarkPreview);
        });
        updateWatermarkPreview();
      }
      container.querySelector(`#${id}-run`).onclick=async()=>{
        try{
          getPdf();
          const file=fileInput.files&&fileInput.files[0];if(!file)throw new Error("Choose a PDF file first.");
          const bytes=await file.arrayBuffer(),doc=await PDFLib.PDFDocument.load(bytes);
          if(mode==="info"){
            const pages=doc.getPages(),size=pages[0]?pages[0].getSize():{width:0,height:0};
            result.textContent=`Pages: ${pages.length}\nTitle: ${doc.getTitle()||"—"}\nAuthor: ${doc.getAuthor()||"—"}\nPage size: ${Math.round(size.width)} × ${Math.round(size.height)} pt`;
            return;
          }
          if(mode==="reverse"){
            const output=await PDFLib.PDFDocument.create(),pages=await output.copyPages(doc,doc.getPageIndices().reverse());
            pages.forEach(page=>output.addPage(page));
            const out=await output.save();U.downloadBlob("reversed.pdf",new Blob([out],{type:"application/pdf"}));result.textContent=`Reversed ${pages.length} page(s). Preview the PDF and select Download file to save it.`;return;
          }
          const pages=doc.getPages();
          if(!pages.length)throw new Error("This PDF has no pages.");
          if(mode==="watermark"){
            const label=container.querySelector(`#${id}-text`).value.trim();if(!label)throw new Error("Enter watermark text.");
            const range=container.querySelector(`#${id}-range`).value.trim();
            const selectedPages=range?U.parsePageRange(range,pages.length):pages.map((_,index)=>index);
            if(!selectedPages.length)throw new Error("Select at least one page to watermark.");
            const size=Number(container.querySelector(`#${id}-size`).value);
            const angle=Number(container.querySelector(`#${id}-angle`).value);
            const opacity=Number(container.querySelector(`#${id}-opacity`).value);
            const margin=Number(container.querySelector(`#${id}-margin`).value);
            if(!Number.isFinite(size)||size<8||size>96)throw new Error("Font size must be from 8 to 96 points.");
            if(!Number.isFinite(angle)||angle < -180||angle > 180)throw new Error("Rotation must be from -180 to 180 degrees.");
            if(!Number.isFinite(opacity)||opacity<.05||opacity>1)throw new Error("Opacity must be from 5% to 100%.");
            if(!Number.isFinite(margin)||margin<0||margin>100)throw new Error("Edge margin must be from 0 to 100 points.");
            const colorValue=container.querySelector(`#${id}-color`).value;
            const color=PDFLib.rgb(
              parseInt(colorValue.slice(1,3),16)/255,
              parseInt(colorValue.slice(3,5),16)/255,
              parseInt(colorValue.slice(5,7),16)/255,
            );
            const position=container.querySelector(`#${id}-position`).value;
            const font=await doc.embedFont(PDFLib.StandardFonts.Helvetica);
            selectedPages.forEach(pageIndex=>{
              const page=pages[pageIndex],{width,height}=page.getSize();
              const textWidth=font.widthOfTextAtSize(label,size);
              let x=(width-textWidth)/2,y=(height-size)/2;
              if(position.endsWith("left"))x=margin;
              else if(position.endsWith("right"))x=width-margin-textWidth;
              if(position.startsWith("top"))y=height-margin-size;
              else if(position.startsWith("bottom"))y=margin;
              page.drawText(label,{
                x:Math.max(0,Math.min(width-textWidth,x)),
                y:Math.max(0,Math.min(height-size,y)),
                size,font,color,opacity,rotate:PDFLib.degrees(angle),
              });
            });
            result.textContent=`Watermarked ${selectedPages.length} of ${pages.length} page(s).`;
          }else{
            const start=Number(container.querySelector(`#${id}-text`).value);
            if(!Number.isSafeInteger(start)||start<1)throw new Error("Enter a valid positive whole-number starting page.");
            const range=container.querySelector(`#${id}-range`).value.trim();
            const selectedPages=range?U.parsePageRange(range,pages.length):pages.map((_,index)=>index);
            if(!selectedPages.length)throw new Error("Select at least one page to number.");
            const format=container.querySelector(`#${id}-format`).value;
            const position=container.querySelector(`#${id}-position`).value;
            const size=Number(container.querySelector(`#${id}-size`).value);
            const margin=Number(container.querySelector(`#${id}-margin`).value);
            if(!Number.isFinite(size)||size<6||size>36)throw new Error("Font size must be from 6 to 36 points.");
            if(!Number.isFinite(margin)||margin<6||margin>72)throw new Error("Edge margin must be from 6 to 72 points.");
            const skipFirst=container.querySelector(`#${id}-skip-first`).checked;
            const numberablePageCount=selectedPages.length-(skipFirst?1:0);
            if(numberablePageCount<1)throw new Error("Select at least one page after the skipped cover page.");
            if(!Number.isSafeInteger(start+numberablePageCount-1))throw new Error("The selected starting number and page range are too large.");
            const colorValue=container.querySelector(`#${id}-color`).value;
            const color=PDFLib.rgb(
              parseInt(colorValue.slice(1,3),16)/255,
              parseInt(colorValue.slice(3,5),16)/255,
              parseInt(colorValue.slice(5,7),16)/255,
            );
            const fontName=container.querySelector(`#${id}-font`).value;
            const standardFont=PDFLib.StandardFonts[fontName];
            if(!standardFont)throw new Error("Select a supported font.");
            const font=await doc.embedFont(standardFont);
            const labels=buildPdfPageNumberLabels(selectedPages,start,{
              format,
              skipFirst,
              prefix:container.querySelector(`#${id}-prefix`).value,
              suffix:container.querySelector(`#${id}-suffix`).value,
            });
            labels.forEach(({pageIndex,label})=>{
              const page=pages[pageIndex],{width,height}=page.getSize();
              const textWidth=font.widthOfTextAtSize(label,size);
              if(textWidth>width-margin*2)throw new Error(`The number label does not fit on page ${pageIndex+1}. Reduce its text, font size or margin.`);
              if(height<size+margin*2)throw new Error(`The selected margin and font size do not fit on page ${pageIndex+1}.`);
              let x,y;
              if(position==="custom"){
                const custom=calculatePdfNumberPosition(width,height,textWidth,size,margin,customX,customY);
                x=custom.x;
                y=custom.y;
              }else{
                const horizontal=position.endsWith("left")?"left":position.endsWith("right")?"right":"center";
                x=horizontal==="left"?margin:horizontal==="right"?width-margin-textWidth:(width-textWidth)/2;
                y=position.startsWith("top")?height-margin-size:margin;
              }
              page.drawText(label,{x,y,size,font,color});
            });
            result.textContent=`Numbered ${numberablePageCount} of ${pages.length} page(s), starting at ${start}${skipFirst?"; skipped the first selected page":""}. Preview the PDF and select Download file to save it.`;
          }
          const out=await doc.save();U.downloadBlob(mode==="watermark"?"watermarked.pdf":"numbered.pdf",new Blob([out],{type:"application/pdf"}));
          if(mode==="watermark")result.textContent+= " Preview the PDF and select Download file to save it.";
        }catch(error){U.toast(error.message||"Could not process this PDF.","error");}
      };
    });
  }
  pdfTool("pdf-info","info");
  pdfTool("pdf-watermark","watermark");
  pdfTool("pdf-page-numbers","number");
  pdfTool("pdf-reverse-pages","reverse");

  KE.registerTool("pdf-metadata",function(container){
    container.innerHTML=`
      <div class="form-group"><label for="pdf-metadata-file">Choose a PDF</label><input type="file" id="pdf-metadata-file" accept="application/pdf"></div>
      <div class="helper-text">Edit the document title, author, subject, keywords and creator. The PDF stays in your browser.</div>
      <div class="form-row">
        <div class="form-group"><label for="pdf-metadata-title">Title</label><input id="pdf-metadata-title" type="text" maxlength="256"></div>
        <div class="form-group"><label for="pdf-metadata-author">Author</label><input id="pdf-metadata-author" type="text" maxlength="256"></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label for="pdf-metadata-subject">Subject</label><input id="pdf-metadata-subject" type="text" maxlength="512"></div>
        <div class="form-group"><label for="pdf-metadata-creator">Creator</label><input id="pdf-metadata-creator" type="text" maxlength="256"></div>
      </div>
      <div class="form-group"><label for="pdf-metadata-keywords">Keywords</label><input id="pdf-metadata-keywords" type="text" placeholder="Separate keywords with commas"></div>
      <button type="button" class="btn btn-accent" id="pdf-metadata-save" disabled>Preview &amp; save copy</button>
      <div id="pdf-metadata-status" class="helper-text" role="status" aria-live="polite"></div>`;

    const fileInput=container.querySelector("#pdf-metadata-file");
    const saveButton=container.querySelector("#pdf-metadata-save");
    const status=container.querySelector("#pdf-metadata-status");
    const fields={
      title:container.querySelector("#pdf-metadata-title"),
      author:container.querySelector("#pdf-metadata-author"),
      subject:container.querySelector("#pdf-metadata-subject"),
      creator:container.querySelector("#pdf-metadata-creator"),
      keywords:container.querySelector("#pdf-metadata-keywords"),
    };
    let sourceBytes=null,sourceName="",loadRevision=0;

    fileInput.addEventListener("change",async()=>{
      const revision=++loadRevision;
      const file=fileInput.files&&fileInput.files[0];
      sourceBytes=null;
      sourceName="";
      saveButton.disabled=true;
      if(!file){status.textContent="";return;}
      status.textContent="Reading document metadata…";
      try{
        getPdf();
        const bytes=await file.arrayBuffer();
        const doc=await PDFLib.PDFDocument.load(bytes);
        if(revision!==loadRevision)return;
        sourceBytes=bytes;
        sourceName=file.name;
        fields.title.value=doc.getTitle()||"";
        fields.author.value=doc.getAuthor()||"";
        fields.subject.value=doc.getSubject()||"";
        fields.creator.value=doc.getCreator()||"";
        const keywords=doc.getKeywords();
        fields.keywords.value=Array.isArray(keywords)?keywords.join(", "):(keywords||"");
        saveButton.disabled=false;
        status.textContent=`Loaded metadata from ${doc.getPageCount()} page(s).`;
      }catch(error){
        if(revision!==loadRevision)return;
        status.textContent="Could not read the PDF metadata.";
        U.toast(error.message||"Could not read the PDF metadata.","error");
      }
    });

    saveButton.addEventListener("click",async()=>{
      if(!sourceBytes){U.toast("Choose a PDF first.","error");return;}
      saveButton.disabled=true;
      try{
        const doc=await PDFLib.PDFDocument.load(sourceBytes);
        doc.setTitle(fields.title.value.trim());
        doc.setAuthor(fields.author.value.trim());
        doc.setSubject(fields.subject.value.trim());
        doc.setCreator(fields.creator.value.trim());
        doc.setKeywords(fields.keywords.value.split(/[,;]/).map(value=>value.trim()).filter(Boolean));
        const output=await doc.save();
        const blob=new Blob([output],{type:"application/pdf"});
        const baseName=sourceName.replace(/\.pdf$/i,"")||"document";
        U.downloadBlob(`${baseName}-metadata.pdf`,blob);
        status.textContent="Metadata updated. Preview the new PDF and select Download file to save it.";
      }catch(error){
        status.textContent="Could not save the updated PDF.";
        U.toast(error.message||"Could not save the updated PDF.","error");
      }finally{
        saveButton.disabled=!sourceBytes;
      }
    });
  });

  KE.registerTool("rock-paper-scissors",function(container){
    container.innerHTML=`<div class="btn-row">${["Rock","Paper","Scissors"].map(choice=>`<button type="button" class="btn btn-accent" data-choice="${choice}">${choice}</button>`).join("")}<button type="button" class="btn btn-secondary" id="rps-bot" aria-pressed="false">Bot mode: Off</button></div><div class="result-panel" id="rps-result" role="status" aria-live="polite">Choose your move.</div><div class="helper-text" id="rps-score">Wins: 0 · Losses: 0 · Draws: 0</div>`;
    let wins=0,losses=0,draws=0;
    let botMode=false,botTimer=0;
    const buttons=[...container.querySelectorAll("[data-choice]")],botButton=container.querySelector("#rps-bot");
    function play(player){
      const computer=["Rock","Paper","Scissors"][Math.floor(Math.random()*3)];
      const outcome=player===computer?"Draw":(player==="Rock"&&computer==="Scissors")||(player==="Paper"&&computer==="Rock")||(player==="Scissors"&&computer==="Paper")?"You win!":"You lose.";
      if(outcome==="Draw")draws++;else if(outcome==="You win!")wins++;else losses++;
      announceGameEnd(container.querySelector("#rps-result"),`${outcome.toUpperCase()} — You: ${player} · ToolNest: ${computer}`);
      container.querySelector("#rps-score").textContent=`Wins: ${wins} · Losses: ${losses} · Draws: ${draws}`;
    }
    function stopBot(){
      clearInterval(botTimer);botTimer=0;botMode=false;
      botButton.textContent="Bot mode: Off";botButton.setAttribute("aria-pressed","false");
      buttons.forEach(button=>button.disabled=false);
    }
    buttons.forEach(button=>button.onclick=()=>play(button.dataset.choice));
    botButton.onclick=()=>{
      if(botMode){stopBot();return;}
      botMode=true;botButton.textContent="Stop bot mode";botButton.setAttribute("aria-pressed","true");
      buttons.forEach(button=>button.disabled=true);
      const playRandomRound=()=>play(["Rock","Paper","Scissors"][Math.floor(Math.random()*3)]);
      playRandomRound();
      botTimer=setInterval(playRandomRound,1100);
    };
    container._cleanup=stopBot;
  });
  KE.registerTool("memory-match",function(container){
    const symbols=["🍋","🌿","🍊","🌼","🍇","🌙","⭐","🍒"];
    let cards=[],open=[],matched=0,lock=false,revealTimeout=0,botTimer=0,botMode=false;
    container.innerHTML=`<div class="helper-text" id="memory-status" role="status" aria-live="polite">Find matching pairs.</div><div id="memory-board" style="display:grid;grid-template-columns:repeat(4,minmax(52px,1fr));gap:10px;margin-top:12px;max-width:520px"></div><div class="btn-row"><button type="button" class="btn btn-secondary" id="memory-reset">New game</button><button type="button" class="btn btn-secondary" id="memory-bot" aria-pressed="false">Bot mode: Off</button></div>`;
    const board=container.querySelector("#memory-board");
    const status=container.querySelector("#memory-status");
    const botButton=container.querySelector("#memory-bot");
    function stopBot(){clearTimeout(botTimer);botTimer=0;botMode=false;botButton.textContent="Bot mode: Off";botButton.setAttribute("aria-pressed","false");}
    function start(){stopBot();clearTimeout(revealTimeout);cards=[...symbols,...symbols].sort(()=>Math.random()-.5).map(symbol=>({symbol,matched:false}));open=[];matched=0;lock=false;status.textContent="Find matching pairs.";status.classList.remove("game-end-message");render();}
    function render(){
      board.replaceChildren();
      cards.forEach((card,index)=>{
        const button=document.createElement("button");button.type="button";button.className="btn";button.dataset.cardIndex=String(index);button.style.minHeight="70px";button.style.fontSize="25px";button.textContent=open.includes(index)||card.matched?card.symbol:"?";
        button.disabled=card.matched;
        button.onclick=()=>{
          if(lock||open.includes(index)||card.matched)return;
          open.push(index);render();
          if(open.length===2){lock=true;const [a,b]=open;if(cards[a].symbol===cards[b].symbol){cards[a].matched=cards[b].matched=true;matched+=2;open=[];lock=false;if(matched===cards.length){announceGameEnd(status,"YOU FOUND EVERY PAIR!");stopBot();}else status.textContent="Match found.";render();}else revealTimeout=setTimeout(()=>{open=[];lock=false;render();},700);}
        };
        board.appendChild(button);
      });
    }
    function botTurn(){
      if(!botMode||matched===cards.length){stopBot();return;}
      const first=cards.findIndex(card=>!card.matched);
      const second=cards.findIndex((card,index)=>index!==first&&!card.matched&&card.symbol===cards[first].symbol);
      botTimer=setTimeout(()=>{
        if(!botMode)return;
        board.querySelector(`[data-card-index="${first}"]`).click();
        botTimer=setTimeout(()=>{
          if(!botMode)return;
          board.querySelector(`[data-card-index="${second}"]`).click();
          botTimer=setTimeout(botTurn,450);
        },250);
      },300);
    }
    container.querySelector("#memory-reset").onclick=start;
    botButton.onclick=()=>{if(botMode){stopBot();return;}start();botMode=true;botButton.textContent="Stop bot mode";botButton.setAttribute("aria-pressed","true");botTurn();};
    container._cleanup=()=>{stopBot();clearTimeout(revealTimeout);};start();
  });
  KE.registerTool("playing-card",function(container){
    const suits=["♠","♥","♦","♣"],ranks=["A","2","3","4","5","6","7","8","9","10","J","Q","K"];
    let deck=[],botTimer=0,botMode=false;
    container.innerHTML=`<div class="btn-row"><button type="button" class="btn btn-accent" id="card-draw">Draw card</button><button type="button" class="btn btn-secondary" id="card-reset">Shuffle deck</button><button type="button" class="btn btn-secondary" id="card-bot" aria-pressed="false">Bot mode: Off</button></div><div class="result-panel" id="card-result" style="text-align:center;font-size:64px;min-height:120px">🂠</div><div class="helper-text" id="card-left" role="status" aria-live="polite"></div>`;
    const result=container.querySelector("#card-result"),left=container.querySelector("#card-left");
    const botButton=container.querySelector("#card-bot");
    function stopBot(){clearInterval(botTimer);botTimer=0;botMode=false;botButton.textContent="Bot mode: Off";botButton.setAttribute("aria-pressed","false");container.querySelector("#card-draw").disabled=false;}
    function shuffle(){stopBot();deck=suits.flatMap(suit=>ranks.map(rank=>({suit,rank}))).sort(()=>Math.random()-.5);result.textContent="🂠";left.textContent="52 cards in the deck.";left.classList.remove("game-end-message");}
    function drawCard(){
      if(!deck.length)return;
      const card=deck.pop();result.textContent=`${card.rank}${card.suit}`;result.style.color=(card.suit==="♥"||card.suit==="♦")?"#c0392b":"var(--text-1)";
      if(deck.length)left.textContent=`${deck.length} card(s) left.`;
      else {announceGameEnd(left,"DECK COMPLETE! All 52 cards drawn.");stopBot();}
    }
    container.querySelector("#card-draw").onclick=drawCard;
    container.querySelector("#card-reset").onclick=shuffle;shuffle();
    botButton.onclick=()=>{if(botMode){stopBot();return;}botMode=true;botButton.textContent="Stop bot mode";botButton.setAttribute("aria-pressed","true");container.querySelector("#card-draw").disabled=true;drawCard();botTimer=setInterval(drawCard,500);};
    container._cleanup=stopBot;
  });
  KE.registerTool("reaction-test",function(container){
    container.innerHTML=`<div class="result-panel" id="reaction-area" role="status" aria-live="polite" style="min-height:190px;display:grid;place-items:center;text-align:center;cursor:pointer;user-select:none">Tap Start, then tap when the panel turns green.</div><div class="btn-row"><button type="button" class="btn btn-accent" id="reaction-start">Start test</button><button type="button" class="btn btn-secondary" id="reaction-bot" aria-pressed="false">Bot mode: Off</button></div><div class="helper-text" id="reaction-best"></div>`;
    const area=container.querySelector("#reaction-area"),start=container.querySelector("#reaction-start"),best=container.querySelector("#reaction-best");
    const botButton=container.querySelector("#reaction-bot");
    let state="idle",timeout=0,botReactionTimer=0,started=0,botMode=false;
    function stopBot(){clearTimeout(timeout);clearTimeout(botReactionTimer);timeout=0;botReactionTimer=0;botMode=false;botButton.textContent="Bot mode: Off";botButton.setAttribute("aria-pressed","false");start.disabled=false;}
    function reset(){clearTimeout(timeout);clearTimeout(botReactionTimer);state="idle";area.style.background="";area.textContent="Tap Start, then tap when the panel turns green.";area.classList.remove("game-end-message");start.disabled=false;}
    function begin(){state="waiting";start.disabled=true;area.style.background="";area.textContent="Wait for green...";timeout=setTimeout(()=>{if(state!=="waiting")return;state="ready";started=performance.now();area.style.background="#76c893";area.textContent="TAP NOW!";if(botMode)botReactionTimer=setTimeout(()=>area.click(),180+Math.random()*220);},1000+Math.random()*3000);}
    start.onclick=()=>{if(botMode)stopBot();reset();begin();};
    botButton.onclick=()=>{if(botMode){stopBot();area.textContent="Bot stopped.";return;}reset();botMode=true;botButton.textContent="Stop bot mode";botButton.setAttribute("aria-pressed","true");begin();};
    area.onclick=()=>{
      if(state==="waiting"){clearTimeout(timeout);state="early";area.textContent="Too soon! Try again.";start.disabled=false;}
      else if(state==="ready"){const ms=Math.round(performance.now()-started);state="result";area.style.background="";announceGameEnd(area,`TEST COMPLETE — ${ms} ms`);best.textContent=ms<200?"Excellent reflexes!":ms<350?"Good reaction time.":"Try again to improve.";start.disabled=false;if(botMode)stopBot();}
    };
    container._cleanup=stopBot;
  });
  KE.registerTool("higher-lower",function(container){
    let target=1,attempts=0,done=false,botLow=1,botHigh=100,botMode=false,botTimer=0;
    container.innerHTML=`<div class="form-group"><label for="guess-number">Guess an integer (1–100)</label><input id="guess-number" type="number" min="1" max="100"></div><div class="btn-row"><button type="button" class="btn btn-accent" id="guess-submit">Guess</button><button type="button" class="btn btn-secondary" id="guess-new">New number</button><button type="button" class="btn btn-secondary" id="guess-bot" aria-pressed="false">Bot mode: Off</button></div><div class="result-panel" id="guess-result" role="status" aria-live="polite">I have picked a number.</div>`;
    const result=container.querySelector("#guess-result"),input=container.querySelector("#guess-number");
    const submit=container.querySelector("#guess-submit"),botButton=container.querySelector("#guess-bot");
    function stopBot(){clearTimeout(botTimer);botTimer=0;botMode=false;botButton.textContent="Bot mode: Off";botButton.setAttribute("aria-pressed","false");if(!done){input.disabled=false;submit.disabled=false;}}
    function reset(){stopBot();target=Math.floor(Math.random()*100)+1;attempts=0;done=false;botLow=1;botHigh=100;input.disabled=false;submit.disabled=false;input.value="";result.textContent="I have picked a new number.";result.classList.remove("game-end-message");}
    function makeGuess(){
      if(done)return;
      const guess=Number(input.value);
      if(!Number.isInteger(guess)||guess<1||guess>100){if(!botMode)U.toast("Enter a whole number from 1 to 100.","error");return;}
      attempts++;
      if(guess===target){done=true;input.disabled=true;submit.disabled=true;announceGameEnd(result,`CORRECT! You won in ${attempts} guess(es).`);stopBot();}
      else if(guess<target){result.textContent="Higher!";botLow=guess+1;}
      else {result.textContent="Lower!";botHigh=guess-1;}
    }
    function botGuess(){
      if(!botMode||done)return;
      input.value=String(Math.floor((botLow+botHigh)/2));
      makeGuess();
      if(botMode)botTimer=setTimeout(botGuess,550);
    }
    container.querySelector("#guess-new").onclick=reset;
    submit.onclick=makeGuess;
    botButton.onclick=()=>{if(botMode){stopBot();return;}if(done)reset();botMode=true;botLow=1;botHigh=100;input.disabled=true;submit.disabled=true;botButton.textContent="Stop bot mode";botButton.setAttribute("aria-pressed","true");botGuess();};
    container._cleanup=stopBot;
    reset();
  });
})();
