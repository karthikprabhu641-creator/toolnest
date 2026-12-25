/* ToolNest Phase 2 tools: Calculators, Utilities, Productivity, and Games. */
window.KE = window.KE || {};

(function(){
  const U = KE.Utils;

  function fields(containerId, items){
    return items.map(item => `
      <div class="form-group">
        <label for="${containerId}-${item.id}">${U.escapeHtml(item.label)}</label>
        ${item.type === "textarea"
          ? `<textarea id="${containerId}-${item.id}" placeholder="${U.escapeHtml(item.placeholder || "")}" ${item.style || ""}></textarea>`
          : item.type === "select"
            ? `<select id="${containerId}-${item.id}">${item.options.map(option => `<option value="${U.escapeHtml(option[0])}">${U.escapeHtml(option[1])}</option>`).join("")}</select>`
            : `<input id="${containerId}-${item.id}" type="${item.type || "text"}" value="${U.escapeHtml(item.value == null ? "" : item.value)}" ${item.attrs || ""}>`}
      </div>`).join("");
  }

  function calculator(id, title, items, calculate){
    KE.registerTool(id, function(container){
      container.innerHTML = `<div class="form-row">${fields(id,items)}</div><button type="button" class="btn btn-accent" id="${id}-run">Calculate</button><div class="result-panel" id="${id}-output"></div>`;
      container.querySelector(`#${id}-run`).onclick = () => {
        const values = {};
        for(const item of items){
          values[item.id] = container.querySelector(`#${id}-${item.id}`).value.trim();
        }
        try{ container.querySelector(`#${id}-output`).textContent = calculate(values); }
        catch(error){ U.toast(error.message || "Could not calculate.", "error"); }
      };
    });
  }

  function numberValue(value){ const number = Number(value); if(!Number.isFinite(number)) throw new Error("Enter valid numbers."); return number; }
  function percentage(value){ if(value < 0) throw new Error("Values cannot be negative."); }

  // Calculators
  calculator("mortgage-calculator","Mortgage Payment Calculator",[
    {id:"principal",label:"Loan amount",type:"number",value:"300000"},
    {id:"rate",label:"Annual interest (%)",type:"number",value:"6.5",attrs:"step=\"0.01\""},
    {id:"years",label:"Loan term (years)",type:"number",value:"30"}
  ], values => {
    const principal=numberValue(values.principal),annual=numberValue(values.rate)/100,years=numberValue(values.years);
    percentage(principal); percentage(annual); if(years<=0) throw new Error("Loan term must be greater than zero.");
    const monthly=annual/12,n=years*12,payment=monthly===0?principal/n:principal*(monthly*Math.pow(1+monthly,n))/(Math.pow(1+monthly,n)-1);
    return `Monthly payment: ${payment.toFixed(2)}\nTotal paid: ${(payment*n).toFixed(2)}\nEstimated interest: ${(payment*n-principal).toFixed(2)}`;
  });

  calculator("loan-amortization","Loan Amortization Calculator",[
    {id:"principal",label:"Principal",type:"number",value:"10000"},
    {id:"rate",label:"Annual interest (%)",type:"number",value:"8",attrs:"step=\"0.01\""},
    {id:"months",label:"Months",type:"number",value:"24"}
  ], values => {
    const principal=numberValue(values.principal),annual=numberValue(values.rate)/100,months=numberValue(values.months);
    if(principal<0||months<=0) throw new Error("Principal must be non-negative and months positive.");
    const monthly=annual/12,payment=monthly===0?principal/months:principal*(monthly*Math.pow(1+monthly,months))/(Math.pow(1+monthly,months)-1);
    let balance=principal,interest=0;
    for(let i=0;i<months;i++){ const paid=balance*monthly; interest+=paid; balance=Math.max(0,balance-(payment-paid)); }
    return `Monthly payment: ${payment.toFixed(2)}\nEstimated total interest: ${interest.toFixed(2)}\nApproximate total paid: ${(payment*months).toFixed(2)}`;
  });

  calculator("retirement-savings","Retirement Savings Calculator",[
    {id:"current",label:"Current savings",type:"number",value:"50000"},
    {id:"monthly",label:"Monthly contribution",type:"number",value:"500"},
    {id:"years",label:"Years",type:"number",value:"20"},
    {id:"rate",label:"Annual return (%)",type:"number",value:"7",attrs:"step=\"0.01\""}
  ], values => {
    const current=numberValue(values.current),monthly=numberValue(values.monthly),years=numberValue(values.years),annual=numberValue(values.rate)/100;
    if(current<0||monthly<0||years<0) throw new Error("Enter non-negative values.");
    const r=annual/12,n=years*12;
    const future=current*Math.pow(1+r,n)+(r===0?monthly*n:monthly*(Math.pow(1+r,n)-1)/r);
    return `Projected retirement savings: ${future.toFixed(2)}\nContributions: ${(monthly*n).toFixed(2)}\nEstimated investment growth: ${(future-current-monthly*n).toFixed(2)}`;
  });

  calculator("investment-return","Investment Return Calculator",[
    {id:"initial",label:"Initial investment",type:"number",value:"10000"},
    {id:"final",label:"Final value",type:"number",value:"15000"},
    {id:"years",label:"Years held",type:"number",value:"5"}
  ], values => {
    const initial=numberValue(values.initial),finalValue=numberValue(values.final),years=numberValue(values.years);
    if(initial<=0||finalValue<0||years<=0) throw new Error("Initial value must be positive and years greater than zero.");
    const returnPct=(finalValue/initial-1)*100,annual=(Math.pow(finalValue/initial,1/years)-1)*100;
    return `Total return: ${returnPct.toFixed(2)}%\nAnnualized return: ${annual.toFixed(2)}%`;
  });

  calculator("calorie-intake","Calorie Intake Calculator",[
    {id:"sex",label:"Sex profile",type:"select",options:[["male","Male"],["female","Female"]]},
    {id:"age",label:"Age",type:"number",value:"30"},
    {id:"weight",label:"Weight (kg)",type:"number",value:"70"},
    {id:"height",label:"Height (cm)",type:"number",value:"170"},
    {id:"activity",label:"Activity",type:"select",options:[["1.2","Sedentary"],["1.375","Light"],["1.55","Moderate"],["1.725","Very active"]]}
  ], values => {
    const age=numberValue(values.age),weight=numberValue(values.weight),height=numberValue(values.height);
    if(age<=0||weight<=0||height<=0) throw new Error("Age, weight, and height must be positive.");
    const bmr=10*weight+6.25*height-5*age+(values.sex==="male"?5:-161);
    const maintenance=bmr*Number(values.activity);
    return `Estimated BMR: ${bmr.toFixed(0)} kcal/day\nMaintenance: ${maintenance.toFixed(0)} kcal/day\nWeight loss estimate: ${(maintenance-500).toFixed(0)} kcal/day`;
  });

  calculator("macro-nutrient","Macro Nutrient Calculator",[
    {id:"calories",label:"Daily calories",type:"number",value:"2200"},
    {id:"protein",label:"Protein (%)",type:"number",value:"30"},
    {id:"carbs",label:"Carbohydrate (%)",type:"number",value:"45"},
    {id:"fat",label:"Fat (%)",type:"number",value:"25"}
  ], values => {
    const calories=numberValue(values.calories),protein=numberValue(values.protein),carbs=numberValue(values.carbs),fat=numberValue(values.fat);
    if(calories<0||protein<0||carbs<0||fat<0) throw new Error("Values cannot be negative.");
    if(protein+carbs+fat!==100) throw new Error("Protein, carbohydrate, and fat percentages must total 100.");
    return `Protein: ${(calories*protein/100/4).toFixed(1)} g\nCarbohydrate: ${(calories*carbs/100/4).toFixed(1)} g\nFat: ${(calories*fat/100/9).toFixed(1)} g`;
  });

  calculator("vat-gst","VAT/GST Calculator",[
    {id:"amount",label:"Amount",type:"number",value:"100"},
    {id:"rate",label:"Tax rate (%)",type:"number",value:"18"}
  ], values => {
    const amount=numberValue(values.amount),rate=numberValue(values.rate); percentage(amount); percentage(rate);
    const tax=amount*rate/100;
    return `Tax: ${tax.toFixed(2)}\nAmount including tax: ${(amount+tax).toFixed(2)}\nAmount excluding tax: ${(amount/(1+rate/100)).toFixed(2)}`;
  });

  calculator("salary-hourly","Salary-to-Hourly Calculator",[
    {id:"salary",label:"Annual salary",type:"number",value:"600000"},
    {id:"hours",label:"Hours per week",type:"number",value:"40"},
    {id:"weeks",label:"Weeks per year",type:"number",value:"52"}
  ], values => {
    const salary=numberValue(values.salary),hours=numberValue(values.hours),weeks=numberValue(values.weeks);
    if(salary<0||hours<=0||weeks<=0) throw new Error("Use a non-negative salary and positive hours/weeks.");
    const annualHours=hours*weeks;
    return `Hourly: ${(salary/annualHours).toFixed(2)}\nMonthly (12): ${(salary/12).toFixed(2)}\nWeekly: ${(salary/weeks).toFixed(2)}`;
  });

  calculator("break-even","Break-even Calculator",[
    {id:"fixed",label:"Fixed costs",type:"number",value:"50000"},
    {id:"price",label:"Price per unit",type:"number",value:"100"},
    {id:"variable",label:"Variable cost per unit",type:"number",value:"40"}
  ], values => {
    const fixed=numberValue(values.fixed),price=numberValue(values.price),variable=numberValue(values.variable);
    if(fixed<0||price<=variable) throw new Error("Fixed costs cannot be negative and price must exceed variable cost.");
    const units=fixed/(price-variable);
    return `Break-even units: ${units.toFixed(2)}\nBreak-even revenue: ${(units*price).toFixed(2)}`;
  });

  calculator("debt-payoff","Debt Payoff Calculator",[
    {id:"debt",label:"Debt balance",type:"number",value:"10000"},
    {id:"rate",label:"Annual interest (%)",type:"number",value:"18",attrs:"step=\"0.01\""},
    {id:"payment",label:"Monthly payment",type:"number",value:"300"}
  ], values => {
    let balance=numberValue(values.debt),annual=numberValue(values.rate)/100,payment=numberValue(values.payment);
    if(balance<0||payment<=0) throw new Error("Debt must be non-negative and payment positive.");
    const monthly=annual/12;
    if(payment<=balance*monthly) throw new Error("Payment must exceed the first month's interest.");
    let months=0,interest=0;
    while(balance>0.005&&months<1200){ const charge=balance*monthly; interest+=charge; balance-=payment-charge; months++; }
    if(balance>0.005) throw new Error("Debt could not be estimated within 100 years.");
    return `Estimated payoff time: ${months} months (${Math.floor(months/12)}y ${months%12}m)\nEstimated interest: ${interest.toFixed(2)}\nApproximate total paid: ${(balance + payment*months).toFixed(2)}`;
  });

  // Utilities
  KE.registerTool("weather-dashboard", function(container){
    container.innerHTML = `<div class="form-row">${fields("weather",[
      {id:"temperature",label:"Temperature (°C)",type:"number",value:"32",attrs:"step=\"0.1\""},
      {id:"humidity",label:"Relative humidity (%)",type:"number",value:"60",attrs:"min=\"0\" max=\"100\""},
      {id:"wind",label:"Wind speed (km/h)",type:"number",value:"10",attrs:"min=\"0\" step=\"0.1\""}
    ])}</div><button type="button" class="btn btn-accent" id="weather-run">Estimate feels-like temperature</button><div class="result-panel" id="weather-output">Offline calculator. Enter weather readings you already have; no forecast is fetched.</div>`;
    container.querySelector("#weather-run").onclick = () => {
      const temperatureText=container.querySelector("#weather-temperature").value.trim();
      const humidityText=container.querySelector("#weather-humidity").value.trim();
      const windText=container.querySelector("#weather-wind").value.trim();
      const temperature=Number(temperatureText);
      const humidity=Number(humidityText);
      const wind=Number(windText);
      const output=container.querySelector("#weather-output");
      if(!temperatureText||!humidityText||!windText||!Number.isFinite(temperature)||!Number.isFinite(humidity)||!Number.isFinite(wind)||humidity<0||humidity>100||wind<0){
        output.textContent="Enter a valid temperature, humidity from 0 to 100%, and non-negative wind speed.";
        return;
      }
      const fahrenheit=temperature*9/5+32;
      let feelsLike=temperature;
      let method="No adjustment needed for these conditions.";
      if(fahrenheit>=80&&humidity>=40){
        let heatIndex=-42.379+2.04901523*fahrenheit+10.14333127*humidity-0.22475541*fahrenheit*humidity-0.00683783*fahrenheit*fahrenheit-0.05481717*humidity*humidity+0.00122874*fahrenheit*fahrenheit*humidity+0.00085282*fahrenheit*humidity*humidity-0.00000199*fahrenheit*fahrenheit*humidity*humidity;
        if(humidity<13&&fahrenheit>=80&&fahrenheit<=112) heatIndex-=((13-humidity)/4)*Math.sqrt((17-Math.abs(fahrenheit-95))/17);
        else if(humidity>85&&fahrenheit>=80&&fahrenheit<=87) heatIndex+=((humidity-85)/10)*((87-fahrenheit)/5);
        feelsLike=(heatIndex-32)*5/9;
        method="Estimated heat index.";
      }else if(temperature<=10&&wind>=4.8){
        const windPower=Math.pow(wind,0.16);
        feelsLike=13.12+0.6215*temperature-11.37*windPower+0.3965*temperature*windPower;
        method="Estimated wind chill.";
      }
      output.textContent=`Feels-like estimate: ${feelsLike.toFixed(1)} °C\n${method}\nThis is an approximation, not a live forecast or safety warning.`;
    };
  });

  KE.registerTool("air-quality-checker", function(container){
    container.innerHTML = `<div class="form-row">${fields("air",[
      {id:"aqi",label:"US AQI value",type:"number",value:"50",attrs:"min=\"0\" max=\"500\""}
    ])}</div><button type="button" class="btn btn-accent" id="air-run">Show local health guide</button><div class="result-panel" id="air-output">Enter an AQI reading from a source you trust. No location or air-quality service is contacted.</div>`;
    container.querySelector("#air-run").onclick = () => {
      const valueText=container.querySelector("#air-aqi").value.trim();
      const value=Number(valueText);
      const output=container.querySelector("#air-output");
      if(!valueText||!Number.isInteger(value)||value<0||value>500){
        output.textContent="Enter a whole-number AQI from 0 to 500.";
        return;
      }
      const guidance=value<=50
        ? ["Good","Air quality is satisfactory; ordinary outdoor activity is generally suitable."]
        : value<=100
          ? ["Moderate","Sensitive people may consider reducing prolonged, intense outdoor activity."]
          : value<=150
            ? ["Unhealthy for sensitive groups","Children, older adults, and people with heart or lung conditions should reduce prolonged outdoor exertion."]
            : value<=200
              ? ["Unhealthy","Consider reducing prolonged outdoor exertion; sensitive groups should avoid it."]
              : value<=300
                ? ["Very unhealthy","Reduce outdoor activity and follow local public-health guidance."]
                : ["Hazardous","Avoid outdoor exertion and follow local emergency or public-health guidance."];
      output.textContent=`US AQI: ${value}\nCategory: ${guidance[0]}\n${guidance[1]}\nThis guide does not measure local air quality.`;
    };
  });

  KE.registerTool("qr-code-scanner", function(container){
    container.innerHTML = `<div class="form-group"><label for="qr-scan-file">Choose a QR image</label><input type="file" id="qr-scan-file" accept="image/*"></div><div class="result-panel" id="qr-scan-output">QR scanning requires BarcodeDetector API support in a secure browser context.</div>`;
    container.querySelector("#qr-scan-file").onchange = async event => {
      const file=event.target.files&&event.target.files[0]; const output=container.querySelector("#qr-scan-output");
      if(!file)return;
      if(!("BarcodeDetector" in window)){ output.textContent="BarcodeDetector is unavailable in this browser. Use Chromium-based browser with QR support."; return; }
      try{
        const detector=new BarcodeDetector({formats:["qr_code"]}),bitmap=await createImageBitmap(file),codes=await detector.detect(bitmap);
        output.textContent=codes.length?codes.map(code=>code.rawValue).join("\n"):"No QR code detected.";
        bitmap.close&&bitmap.close();
      }catch(error){ output.textContent=error.message||"Could not scan QR image."; }
    };
  });

  KE.registerTool("barcode-scanner", function(container){
    container.innerHTML = `<div class="form-group"><label for="barcode-scan-file">Choose a barcode image</label><input type="file" id="barcode-scan-file" accept="image/*"></div><div class="result-panel" id="barcode-scan-output">Barcode scanning requires BarcodeDetector API support.</div>`;
    container.querySelector("#barcode-scan-file").onchange = async event => {
      const file=event.target.files&&event.target.files[0]; const output=container.querySelector("#barcode-scan-output");
      if(!file)return;
      if(!("BarcodeDetector" in window)){ output.textContent="BarcodeDetector is unavailable in this browser."; return; }
      try{
        const detector=new BarcodeDetector({formats:["ean_13","ean_8","code_128","code_39","code_93","upc_a","upc_e","qr_code"]}),bitmap=await createImageBitmap(file),codes=await detector.detect(bitmap);
        output.textContent=codes.length?codes.map(code=>`${code.format}: ${code.rawValue}`).join("\n"):"No barcode detected.";
        bitmap.close&&bitmap.close();
      }catch(error){ output.textContent=error.message||"Could not scan barcode."; }
    };
  });

  KE.registerTool("device-specifications", function(container){
    container.innerHTML = `<button type="button" class="btn btn-accent" id="device-run">Inspect device</button><div class="result-panel" id="device-output"></div>`;
    container.querySelector("#device-run").onclick = () => {
      const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection||{};
      container.querySelector("#device-output").textContent=
        `Platform: ${navigator.platform||"—"}\nLanguage: ${navigator.language||"—"}\nCPU cores: ${navigator.hardwareConcurrency||"—"}\nDevice memory: ${navigator.deviceMemory?navigator.deviceMemory+" GB":"—"}\nTouch points: ${navigator.maxTouchPoints||0}\nScreen: ${screen.width}×${screen.height}\nPixel ratio: ${window.devicePixelRatio||1}\nOnline: ${navigator.onLine?"Yes":"No"}\nConnection: ${connection.effectiveType||"—"}`;
    };
  });

  KE.registerTool("download-speed-test", function(container){
    container.innerHTML = `<button type="button" class="btn btn-accent" id="speed-run">Read connection estimate</button><div class="result-panel" id="speed-output">Reads the browser's network estimate; it does not download test data.</div>`;
    container.querySelector("#speed-run").onclick = () => {
      const output=container.querySelector("#speed-output");
      const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
      if(!connection){
        output.textContent="This browser does not expose a connection estimate. No download was performed.";
        return;
      }
      output.textContent=[
        `Connection type: ${connection.effectiveType||"Not reported"}`,
        `Estimated downlink: ${Number.isFinite(connection.downlink)?`${connection.downlink} Mbps`:"Not reported"}`,
        `Estimated round-trip time: ${Number.isFinite(connection.rtt)?`${connection.rtt} ms`:"Not reported"}`,
        `Data saver: ${connection.saveData?"On":"Off or not reported"}`,
        "Values are browser estimates, not a measured speed test.",
      ].join("\n");
    };
  });

  KE.registerTool("browser-storage-analyzer", function(container){
    container.innerHTML = `<button type="button" class="btn btn-accent" id="storage-run">Analyze browser storage</button><div class="result-panel" id="storage-output"></div>`;
    container.querySelector("#storage-run").onclick = async () => {
      const keys=Object.keys(localStorage),bytes=keys.reduce((total,key)=>total+key.length+(localStorage.getItem(key)||"").length,0);
      let estimate="";
      if(navigator.storage&&navigator.storage.estimate){ try{ const result=await navigator.storage.estimate(); estimate=`\nStorage usage: ${U.formatBytes(result.usage||0)}\nStorage quota: ${U.formatBytes(result.quota||0)}`; }catch(_){} }
      container.querySelector("#storage-output").textContent=`localStorage keys: ${keys.length}\nEstimated localStorage text size: ${U.formatBytes(bytes)}${estimate}`;
    };
  });

  KE.registerTool("internet-ip-information", function(container){
    container.innerHTML = `<button type="button" class="btn btn-accent" id="ip-run">Inspect local connection</button><div class="result-panel" id="ip-output"></div><div class="helper-text">Shows information already exposed by your browser. ToolNest does not look up or send your public IP address.</div>`;
    container.querySelector("#ip-run").onclick = () => {
      const output=container.querySelector("#ip-output");
      const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
      output.textContent=[
        `Online status: ${navigator.onLine?"Online":"Offline"}`,
        `Connection type: ${connection&&connection.effectiveType||"Not exposed by this browser"}`,
        `Estimated downlink: ${connection&&Number.isFinite(connection.downlink)?`${connection.downlink} Mbps`:"Not exposed by this browser"}`,
        `Estimated latency: ${connection&&Number.isFinite(connection.rtt)?`${connection.rtt} ms`:"Not exposed by this browser"}`,
      ].join("\n");
    };
  });

  calculator("unit-price","Unit Price Calculator",[
    {id:"quantity",label:"Quantity",type:"number",value:"500"},
    {id:"package-unit",label:"Package unit",value:"g"},
    {id:"price",label:"Package price",type:"number",value:"120"}
  ], values => {
    const quantity=numberValue(values.quantity),price=numberValue(values.price);
    if(quantity<=0||price<0) throw new Error("Quantity must be positive and price non-negative.");
    return `Price per ${values["package-unit"]||"unit"}: ${(price/quantity).toFixed(4)}\nPrice for 100 ${values["package-unit"]||"units"}: ${(price/quantity*100).toFixed(2)}`;
  });

  KE.registerTool("url-security-checker", function(container){
    container.innerHTML = `<div class="form-group"><label for="url-security-input">URL</label><input id="url-security-input" type="url" placeholder="https://example.com"></div><button type="button" class="btn btn-accent" id="url-security-run">Check URL</button><div class="result-panel" id="url-security-output"></div>`;
    container.querySelector("#url-security-run").onclick = () => {
      const value=container.querySelector("#url-security-input").value.trim();
      try{
        const url=new URL(value),notes=[];
        if(url.protocol==="https:")notes.push("HTTPS enabled.");else notes.push("WARNING: URL is not HTTPS.");
        if(!url.hostname.includes("."))notes.push("Hostname does not include a public-domain separator.");
        if(url.username||url.password)notes.push("WARNING: URL includes embedded credentials.");
        if(url.searchParams.size>5)notes.push("URL has many query parameters.");
        container.querySelector("#url-security-output").textContent=`Host: ${url.hostname}\nProtocol: ${url.protocol}\nPort: ${url.port||"default"}\n\n${notes.join("\n")}\nThis is a local heuristic, not a malware or phishing guarantee.`;
      }catch(_){ U.toast("Enter a valid absolute URL.","error"); }
    };
  });

  // Productivity
  KE.registerTool("kanban-board", function(container){
    const key="extra:phase2-kanban";
    let state=KE.Storage.get(key,{todo:[],"in-progress":[],"done":[]});
    container.innerHTML=`<div class="form-row"><div class="form-group"><label for="kanban-task">Task</label><input id="kanban-task" type="text" placeholder="New task"></div><div class="form-group"><label for="kanban-column">Column</label><select id="kanban-column"><option value="todo">To do</option><option value="in-progress">In progress</option><option value="done">Done</option></select></div></div><button type="button" class="btn btn-accent" id="kanban-add">Add task</button><div id="kanban-board" class="form-row" style="margin-top:14px"></div>`;
    function save(){KE.Storage.set(key,state);}
    function render(){
      const board=container.querySelector("#kanban-board"); board.replaceChildren();
      [["todo","To do"],["in-progress","In progress"],["done","Done"]].forEach(([column,title])=>{
        const panel=document.createElement("div");panel.className="card";panel.style.flex="1";panel.style.minWidth="180px";
        panel.innerHTML=`<h3>${title}</h3>`;
        state[column].forEach((task,index)=>{
          const row=document.createElement("div");row.className="file-item";row.innerHTML=`<span style="flex:1">${U.escapeHtml(task)}</span>`;
          const remove=document.createElement("button");remove.type="button";remove.className="btn btn-sm";remove.textContent="Remove";
          remove.onclick=()=>{state[column].splice(index,1);save();render();};row.appendChild(remove);panel.appendChild(row);
        });board.appendChild(panel);
      });
    }
    container.querySelector("#kanban-add").onclick=()=>{
      const task=container.querySelector("#kanban-task").value.trim();if(!task)return U.toast("Enter a task.","error");
      const column=container.querySelector("#kanban-column").value;state[column].push(task);container.querySelector("#kanban-task").value="";save();render();
    };render();
  });

  KE.registerTool("meeting-agenda-builder", function(container){
    container.innerHTML=`<div class="form-row">${fields("agenda",[
      {id:"title",label:"Meeting title"},
      {id:"date",label:"Date",type:"datetime-local"},
      {id:"items",label:"Agenda items (one per line)",type:"textarea",placeholder:"10 min — Review updates"}
    ])}</div><button type="button" class="btn btn-accent" id="agenda-run">Build agenda</button><textarea id="agenda-output" readonly style="margin-top:14px"></textarea>`;
    container.querySelector("#agenda-run").onclick=()=>{
      const title=container.querySelector("#agenda-title").value.trim()||"Meeting";
      const date=container.querySelector("#agenda-date").value;
      const items=container.querySelector("#agenda-items").value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
      container.querySelector("#agenda-output").value=`${title}${date?` — ${new Date(date).toLocaleString()}`:""}\n\n`+(items.length?items.map((item,index)=>`${index+1}. ${item}`).join("\n"):"No agenda items.");
    };
  });

  KE.registerTool("time-tracker", function(container){
    let start=0,elapsed=Number(KE.Storage.get("extra:phase2-time-tracker",0)||0),timer=null;
    container.innerHTML=`<div class="result-panel"><div class="result-big"><div class="num" id="time-tracker-display">00:00:00</div><div class="lbl">Elapsed</div></div></div><div class="btn-row"><button type="button" class="btn btn-accent" id="time-tracker-start">Start</button><button type="button" class="btn btn-secondary" id="time-tracker-stop">Stop</button><button type="button" class="btn btn-secondary" id="time-tracker-reset">Reset</button></div>`;
    const display=container.querySelector("#time-tracker-display");
    function render(){
      const total=Math.floor((elapsed+(start?Date.now()-start:0))/1000),h=Math.floor(total/3600),m=Math.floor(total%3600/60),s=total%60;
      display.textContent=`${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;
    }
    container.querySelector("#time-tracker-start").onclick=()=>{if(!start){start=Date.now();timer=setInterval(render,250);render();}};
    container.querySelector("#time-tracker-stop").onclick=()=>{if(start){elapsed+=Date.now()-start;start=0;clearInterval(timer);KE.Storage.set("extra:phase2-time-tracker",elapsed);render();}};
    container.querySelector("#time-tracker-reset").onclick=()=>{start=0;elapsed=0;clearInterval(timer);KE.Storage.set("extra:phase2-time-tracker",0);render();};
    container._cleanup=()=>clearInterval(timer);render();
  });

  KE.registerTool("decision-matrix", function(container){
    container.innerHTML=`<div class="form-group"><label for="decision-options">Options (one per line)</label><textarea id="decision-options" placeholder="Option A\nOption B"></textarea></div><div class="form-group"><label for="decision-criteria">Scores (option | criterion1 | criterion2...)</label><textarea id="decision-criteria" placeholder="Option A | 8 | 6\nOption B | 7 | 9"></textarea></div><button type="button" class="btn btn-accent" id="decision-run">Rank options</button><div class="result-panel" id="decision-output"></div>`;
    container.querySelector("#decision-run").onclick=()=>{
      const options=container.querySelector("#decision-options").value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
      const rows=container.querySelector("#decision-criteria").value.split(/\r?\n/).map(v=>v.split("|").map(x=>x.trim()));
      if(!options.length)return U.toast("Enter options.","error");
      const scores=options.map((option,index)=>{
        const row=rows.find(r=>r[0]===option)||[],values=row.slice(1).map(Number);
        if(values.length&&values.some(v=>!Number.isFinite(v)))throw new Error(`Scores for ${option} must be numeric.`);
        return {option,score:values.reduce((sum,v)=>sum+v,0)};
      }).sort((a,b)=>b.score-a.score);
      container.querySelector("#decision-output").textContent=scores.map((item,index)=>`${index+1}. ${item.option}: ${item.score}`).join("\n");
    };
  });

  KE.registerTool("project-priority-matrix", function(container){
    container.innerHTML=`<div class="form-row">${fields("priority",[
      {id:"impact",label:"Impact (1–10)",type:"number",value:"8"},
      {id:"effort",label:"Effort (1–10)",type:"number",value:"4"},
      {id:"urgency",label:"Urgency (1–10)",type:"number",value:"7"}
    ])}</div><button type="button" class="btn btn-accent" id="priority-run">Classify priority</button><div class="result-panel" id="priority-output"></div>`;
    container.querySelector("#priority-run").onclick=()=>{
      const impact=numberValue(container.querySelector("#priority-impact").value),effort=numberValue(container.querySelector("#priority-effort").value),urgency=numberValue(container.querySelector("#priority-urgency").value);
      if([impact,effort,urgency].some(v=>v<1||v>10))return U.toast("Scores must be from 1 to 10.","error");
      const score=impact*0.45+urgency*0.35+(11-effort)*0.20;
      container.querySelector("#priority-output").textContent=`Priority score: ${score.toFixed(1)} / 10\n${score>=8?"Do now":score>=6?"Plan soon":score>=4?"Schedule":"Defer or remove"}`;
    };
  });

  KE.registerTool("meeting-notes-formatter", function(container){
    container.innerHTML=`<div class="form-group"><label for="meeting-notes-input">Meeting notes</label><textarea id="meeting-notes-input" placeholder="Attendees:&#10;Discussion:&#10;Decisions:&#10;Actions:" style="min-height:220px"></textarea></div><button type="button" class="btn btn-accent" id="meeting-notes-run">Format notes</button><textarea id="meeting-notes-output" readonly style="margin-top:14px"></textarea>`;
    container.querySelector("#meeting-notes-run").onclick=()=>{
      const source=container.querySelector("#meeting-notes-input").value.trim();
      container.querySelector("#meeting-notes-output").value=source?`MEETING NOTES\n${"=".repeat(30)}\nDate: ${new Date().toLocaleDateString()}\n\n${source}`:"Enter notes to format.";
    };
  });

  KE.registerTool("reading-list-manager", function(container){
    const key="extra:phase2-reading-list";let items=KE.Storage.get(key,[]);
    container.innerHTML=`<div class="form-row">${fields("reading",[
      {id:"title",label:"Title"},
      {id:"status",label:"Status",type:"select",options:[["Unread","Unread"],["Reading","Reading"],["Finished","Finished"]]}
    ])}</div><button type="button" class="btn btn-accent" id="reading-add">Add</button><div id="reading-list" style="margin-top:14px"></div>`;
    function render(){const list=container.querySelector("#reading-list");list.replaceChildren();items.forEach((item,index)=>{const row=document.createElement("div");row.className="file-item";row.innerHTML=`<strong style="flex:1">${U.escapeHtml(item.title)}</strong><span>${U.escapeHtml(item.status)}</span>`;const remove=document.createElement("button");remove.type="button";remove.className="btn btn-sm";remove.textContent="Remove";remove.onclick=()=>{items.splice(index,1);KE.Storage.set(key,items);render();};row.appendChild(remove);list.appendChild(row);});}
    container.querySelector("#reading-add").onclick=()=>{const title=container.querySelector("#reading-title").value.trim();if(!title)return U.toast("Enter a title.","error");items.push({title,status:container.querySelector("#reading-status").value});KE.Storage.set(key,items);container.querySelector("#reading-title").value="";render();};render();
  });

  KE.registerTool("daily-journal", function(container){
    const key="extra:phase2-daily-journal-"+new Date().toISOString().slice(0,10);
    container.innerHTML=`<div class="form-group"><label for="journal-entry">Today's journal</label><textarea id="journal-entry" style="min-height:220px"></textarea></div><div class="btn-row"><button type="button" class="btn btn-accent" id="journal-save">Save locally</button><button type="button" class="btn btn-secondary" id="journal-clear">Clear</button></div><div class="helper-text" id="journal-status"></div>`;
    const input=container.querySelector("#journal-entry"),status=container.querySelector("#journal-status");input.value=KE.Storage.get(key,"");
    container.querySelector("#journal-save").onclick=()=>{status.textContent=KE.Storage.set(key,input.value)?`Saved ${new Date().toLocaleDateString()}.`:"Could not save the journal.";};
    container.querySelector("#journal-clear").onclick=()=>{input.value="";KE.Storage.remove(key);status.textContent="Entry cleared.";};
  });

  KE.registerTool("goal-milestone-tracker", function(container){
    const key="extra:phase2-goals";let goals=KE.Storage.get(key,[]);
    container.innerHTML=`<div class="form-row">${fields("goal",[
      {id:"name",label:"Goal"},
      {id:"target",label:"Target",type:"number",value:"100"},
      {id:"progress",label:"Current progress",type:"number",value:"0"}
    ])}</div><button type="button" class="btn btn-accent" id="goal-add">Add goal</button><div id="goal-list" style="margin-top:14px"></div>`;
    function render(){const list=container.querySelector("#goal-list");list.replaceChildren();goals.forEach((goal,index)=>{const pct=Math.max(0,Math.min(100,goal.target?goal.progress/goal.target*100:0));const row=document.createElement("div");row.className="card";row.innerHTML=`<strong>${U.escapeHtml(goal.name)}</strong><div class="helper-text">${goal.progress}/${goal.target} (${pct.toFixed(1)}%)</div><progress value="${pct}" max="100" style="width:100%"></progress>`;const remove=document.createElement("button");remove.type="button";remove.className="btn btn-sm";remove.textContent="Remove";remove.onclick=()=>{goals.splice(index,1);KE.Storage.set(key,goals);render();};row.appendChild(remove);list.appendChild(row);});}
    container.querySelector("#goal-add").onclick=()=>{const name=container.querySelector("#goal-name").value.trim(),target=numberValue(container.querySelector("#goal-target").value),progress=numberValue(container.querySelector("#goal-progress").value);if(!name||target<=0||progress<0)return U.toast("Enter a name and positive target.","error");goals.push({name,target,progress});KE.Storage.set(key,goals);render();};render();
  });

  KE.registerTool("project-cost-estimator", function(container){
    container.innerHTML=`<div class="form-row">${fields("cost",[
      {id:"labor",label:"Labor cost",type:"number",value:"10000"},
      {id:"materials",label:"Materials",type:"number",value:"5000"},
      {id:"risk",label:"Risk reserve (%)",type:"number",value:"10"},
      {id:"tax",label:"Tax/overhead (%)",type:"number",value:"5"}
    ])}</div><button type="button" class="btn btn-accent" id="cost-run">Estimate cost</button><div class="result-panel" id="cost-output"></div>`;
    container.querySelector("#cost-run").onclick=()=>{const labor=numberValue(container.querySelector("#cost-labor").value),materials=numberValue(container.querySelector("#cost-materials").value),risk=numberValue(container.querySelector("#cost-risk").value),tax=numberValue(container.querySelector("#cost-tax").value);if(labor<0||materials<0||risk<0||tax<0)return U.toast("Enter non-negative values.","error");const base=labor+materials,riskAmount=base*risk/100,overhead=(base+riskAmount)*tax/100,total=base+riskAmount+overhead;container.querySelector("#cost-output").textContent=`Base: ${base.toFixed(2)}\nRisk reserve: ${riskAmount.toFixed(2)}\nTax/overhead: ${overhead.toFixed(2)}\nEstimated total: ${total.toFixed(2)}`;};
  });

  // Games
  function gameShell(container,id,title){
    container.innerHTML=`<div class="result-panel"><h2>${U.escapeHtml(title)}</h2><div id="${id}-game"></div></div>`;
  }

  KE.registerTool("sudoku", function(container){
    gameShell(container,"sudoku","Sudoku");
    const board=[[5,3,0,0,7,0,0,0,0],[6,0,0,1,9,5,0,0,0],[0,9,8,0,0,0,0,6,0],[8,0,0,0,6,0,0,0,3],[4,0,0,8,0,3,0,0,1],[7,0,0,0,2,0,0,0,6],[0,6,0,0,0,0,2,8,0],[0,0,0,4,1,9,0,0,5],[0,0,0,0,8,0,0,7,9]];
    const host=container.querySelector("#sudoku-game");host.style.display="grid";host.style.gridTemplateColumns="repeat(9,32px)";
    board.forEach((row,r)=>row.forEach((value,c)=>{const input=document.createElement("input");input.type="number";input.min="1";input.max="9";input.value=value||"";input.disabled=!!value;input.style.width="32px";input.style.textAlign="center";host.appendChild(input);}));
  });

  KE.registerTool("hangman", function(container){
    gameShell(container,"hangman","Hangman");
    const words=["JAVASCRIPT","BROWSER","UTILITY","NETWORK","PROGRAM","KEYBOARD"],word=words[Math.floor(Math.random()*words.length)],guessed=new Set();
    const host=container.querySelector("#hangman-game"),input=document.createElement("input"),button=document.createElement("button"),output=document.createElement("div");
    input.maxLength=1;input.placeholder="Letter";button.type="button";button.className="btn btn-accent";button.textContent="Guess";host.append(input,button,output);
    let mistakes=0;
    function render(){output.textContent=`${[...word].map(ch=>guessed.has(ch)?ch:"_").join(" ")}\nMistakes: ${mistakes}/6`;if([...word].every(ch=>guessed.has(ch)))output.textContent+="\nYou won!";}
    button.onclick=()=>{const letter=input.value.toUpperCase();input.value="";if(!letter||guessed.has(letter))return;if(!word.includes(letter)){mistakes++;guessed.add(letter);}else guessed.add(letter);render();};render();
  });

  KE.registerTool("crossword-puzzle", function(container){
    gameShell(container,"crossword","Crossword Puzzle");
    container.querySelector("#crossword-game").innerHTML=`<p>Build a 7×7 mini crossword</p><ol><li>Across: HTML document element</li><li>Across: Browser script language</li><li>Down: Global object in browser JavaScript</li></ol><div class="helper-text">Starter crossword data is available; full clue validation is an implementation-ready puzzle shell.</div>`;
  });

  KE.registerTool("number-puzzle", function(container){
    gameShell(container,"number-puzzle","Number Puzzle");
    const host=container.querySelector("#number-puzzle-game"),digits=[...Array(9).keys()].map(n=>n+1).sort(()=>Math.random()-.5);
    host.innerHTML=`<div class="helper-text">Select the numbers in ascending order.</div>`;
    const grid=document.createElement("div");grid.style.display="grid";grid.style.gridTemplateColumns="repeat(3,48px)";
    let next=1;
    digits.forEach(value=>{const button=document.createElement("button");button.type="button";button.className="btn";button.textContent=String(value);button.onclick=()=>{if(value===next){button.disabled=true;next++;if(next===10)host.insertAdjacentHTML("beforeend","<div>You completed the puzzle!</div>");}else button.textContent=`${value} ✗`;};grid.appendChild(button);});host.appendChild(grid);
  });

  KE.registerTool("sliding-puzzle", function(container){
    gameShell(container,"sliding","Sliding Puzzle");
    let tiles=[1,2,3,4,5,6,7,8,0];
    const host=container.querySelector("#sliding-game");host.style.display="grid";host.style.gridTemplateColumns="repeat(3,48px)";
    function render(){
      host.replaceChildren();tiles.forEach((tile,index)=>{const button=document.createElement("button");button.type="button";button.className="btn";button.style.height="48px";button.textContent=tile||"";button.onclick=()=>{const empty=tiles.indexOf(0),row=Math.floor(index/3),emptyRow=Math.floor(empty/3),col=index%3,emptyCol=empty%3;if(Math.abs(row-emptyRow)+Math.abs(col-emptyCol)===1){[tiles[index],tiles[empty]]=[tiles[empty],tiles[index]];render();}};host.appendChild(button);});
    }
    render();
  });

  KE.registerTool("trivia-challenge", function(container){
    gameShell(container,"trivia","Trivia Challenge");
    const questions=[
      ["What planet is known as the Red Planet?","Mars"],
      ["What does HTML stand for?","HyperText Markup Language"],
      ["Which gas is most abundant in Earth's atmosphere?","Nitrogen"],
    ],index=0,host=container.querySelector("#trivia-game");
    function render(){
      const [question,answer]=questions[index];host.textContent=`${index+1}/${questions.length} — ${question}`;
      const input=document.createElement("input"),button=document.createElement("button");button.type="button";button.className="btn btn-accent";button.textContent="Answer";
      button.onclick=()=>{const correct=input.value.trim().toLowerCase()==answer.toLowerCase();host.insertAdjacentHTML("beforeend",correct?"\nCorrect!":"\nIncorrect.");if(index<questions.length-1){index++;setTimeout(render,700);}else host.insertAdjacentHTML("beforeend","\nChallenge complete.");};host.append(input,document.createElement("br"),button);
    }
    render();
  });

  KE.registerTool("pattern-memory", function(container){
    gameShell(container,"pattern-memory","Pattern Memory");
    const host=container.querySelector("#pattern-memory-game"),colors=["red","blue","green","yellow"],pattern=[],shown=new Set();
    host.style.display="grid";host.style.gridTemplateColumns="repeat(2,64px)";
    colors.forEach(color=>{const button=document.createElement("button");button.type="button";button.className="btn";button.style.height="64px";button.style.background=color;button.textContent=color;button.onclick=()=>shown.add(color);host.appendChild(button);});
    for(let i=0;i<4;i++)pattern.push(colors[Math.floor(Math.random()*colors.length)]);
    const message=document.createElement("div");host.appendChild(message);message.textContent=`Memorize: ${pattern.join(" → ")}`;
  });

  KE.registerTool("word-scramble", function(container){
    gameShell(container,"word-scramble","Word Scramble");
    const words=["browser","javascript","utility","keyboard","network"],word=words[Math.floor(Math.random()*words.length)],scrambled=[...word].sort(()=>Math.random()-.5).join("");
    const host=container.querySelector("#word-scramble-game"),input=document.createElement("input"),button=document.createElement("button"),output=document.createElement("div");
    host.textContent=`Scramble: ${scrambled}`;button.type="button";button.className="btn btn-accent";button.textContent="Check";host.append(input,button,output);
    button.onclick=()=>{output.textContent=input.value.trim().toLowerCase()==word?"Correct!":"Try again.";};
  });

  KE.registerTool("battleship", function(container){
    gameShell(container,"battleship","Battleship");
    const host=container.querySelector("#battleship-game");host.style.display="grid";host.style.gridTemplateColumns="repeat(6,38px)";
    const ship=new Set([2,9,16]);
    for(let i=0;i<36;i++){const button=document.createElement("button");button.type="button";button.className="btn";button.style.height="38px";button.textContent="~";button.onclick=()=>{button.textContent=ship.has(i)?"X":"•";button.disabled=true;};host.appendChild(button);}
  });

  KE.registerTool("card-matching-race", function(container){
    gameShell(container,"card-race","Card Matching Race");
    const host=container.querySelector("#card-race-game"),values=["A","A","B","B","C","C","D","D"].sort(()=>Math.random()-.5);
    let open=[];
    const matched=new Set(),started=Date.now();
    host.style.display="grid";host.style.gridTemplateColumns="repeat(4,48px)";
    values.forEach((value,index)=>{const button=document.createElement("button");button.type="button";button.className="btn";button.style.height="48px";button.textContent="?";button.onclick=()=>{if(open.length>=2||matched.has(index))return;button.textContent=value;open.push({index,value,button});if(open.length===2){const[a,b]=open;if(a.value===b.value){matched.add(a.index);matched.add(b.index);open=[];if(matched.size===values.length)host.insertAdjacentHTML("beforeend",`<div>Completed in ${((Date.now()-started)/1000).toFixed(1)} seconds.</div>`);}else setTimeout(()=>{a.button.textContent="?";b.button.textContent="?";open=[];},700);}};host.appendChild(button);});
  });
})();
