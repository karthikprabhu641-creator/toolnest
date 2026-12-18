/* KE Tools Extended Utilities. Offline-first, no backend required. */
window.KE = window.KE || {};

(function(){
  const U = KE.Utils;
  const esc = U.escapeHtml;
  const num = v => Number(v) || 0;
  const fmt = (v, d=2) => Number.isFinite(v) ? Number(v).toFixed(d).replace(/\.00$/,'') : '—';
  const card = (title, body) => `<div class="result-panel"><div style="font-weight:800;margin-bottom:12px">${title}</div>${body}</div>`;
  const input = (id,label,value='',type='number',step='any') => `<div class="form-group"><label for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(value)}" ${type==='number'?`step="${step}"`:''}></div>`;
  const button = (id,label,cls='btn-primary') => `<button id="${id}" class="${cls}" type="button">${label}</button>`;
  function safeResult(container, html){ container.innerHTML += html; }

  KE.registerTool('timezone', function(container){
    container.innerHTML = `<div class="form-row">
      <div class="form-group"><label>From time zone</label><select id="tz-from"></select></div>
      <div class="form-group"><label>Date</label><input id="tz-date" type="date"></div>
      <div class="form-group"><label>Time</label><input id="tz-time" type="time" value="12:00"></div>
      <div class="form-group"><label>To time zone</label><select id="tz-to"></select></div>
    </div><div id="tz-out"></div>`;
    const zones=['UTC','Asia/Kolkata','Asia/Dubai','Asia/Singapore','Asia/Tokyo','Europe/London','Europe/Paris','Europe/Berlin','America/New_York','America/Los_Angeles','America/Chicago','Australia/Sydney','Pacific/Auckland'];
    const from=container.querySelector('#tz-from'),to=container.querySelector('#tz-to');
    zones.forEach(z=>{from.add(new Option(z,z));to.add(new Option(z,z));});
    from.value='Asia/Kolkata'; to.value='America/New_York';
    const d=new Date();
    const localDate=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
    container.querySelector('#tz-date').value=localDate;
    function render(){
      try{
        const date=container.querySelector('#tz-date').value, time=container.querySelector('#tz-time').value||'12:00';
        if(!date) return;
        const [y,m,day]=date.split('-').map(Number),[hh,mm]=time.split(':').map(Number);
        const base=new Date(Date.UTC(y,m-1,day,hh,mm));
        const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:from.value,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(base).map(x=>[x.type,x.value]));
        const asUtc=Date.UTC(+parts.year,+parts.month-1,+parts.day,+parts.hour,+parts.minute);
        const fromOffset=asUtc-base.getTime();
        const instant=new Date(base.getTime()-fromOffset);
        const out=new Intl.DateTimeFormat(undefined,{timeZone:to.value,dateStyle:'full',timeStyle:'short'}).format(instant);
        container.querySelector('#tz-out').innerHTML=card('Converted time',`<div class="result-big"><div class="num" style="font-size:28px">${esc(out)}</div><div class="lbl">${esc(from.value)} → ${esc(to.value)}</div></div>`);
      }catch(e){container.querySelector('#tz-out').innerHTML=card('Conversion error',`<div class="error-text">${esc(e.message)}</div>`);}
    }
    container.querySelectorAll('select,input').forEach(x=>x.addEventListener('input',render)); render();
  });

  KE.registerTool('digital-clock', function(container){
    container.innerHTML=`<div style="text-align:center;padding:30px 10px"><div id="digital-time" style="font-size:clamp(48px,10vw,92px);font-weight:850;letter-spacing:.04em;font-variant-numeric:tabular-nums"></div><div id="digital-date" class="helper-text" style="font-size:15px"></div><div class="helper-text">Your device local time</div></div>`;
    const tick=()=>{const d=new Date();container.querySelector('#digital-time').textContent=d.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'});container.querySelector('#digital-date').textContent=d.toLocaleDateString(undefined,{weekday:'long',year:'numeric',month:'long',day:'numeric'});};
    tick(); const id=setInterval(tick,250); container._cleanup=()=>clearInterval(id);
  });

  KE.registerTool('analog-clock', function(container){
    container.innerHTML=`<div style="display:flex;justify-content:center;padding:15px"><canvas id="analog-canvas" width="360" height="360" style="max-width:100%;border-radius:50%;background:var(--bg-2);border:1px solid var(--border)"></canvas></div>`;
    const c=container.querySelector('canvas'),ctx=c.getContext('2d');
    function draw(){
      const r=c.width/2,d=new Date();ctx.clearRect(0,0,c.width,c.height);ctx.save();ctx.translate(r,r);
      ctx.beginPath();ctx.arc(0,0,r-8,0,Math.PI*2);ctx.strokeStyle='currentColor';ctx.lineWidth=3;ctx.stroke();
      for(let i=0;i<60;i++){const a=i*Math.PI/30;const len=i%5===0?16:8;ctx.beginPath();ctx.moveTo(Math.cos(a)*(r-18),Math.sin(a)*(r-18));ctx.lineTo(Math.cos(a)*(r-18-len),Math.sin(a)*(r-18-len));ctx.lineWidth=i%5===0?3:1.3;ctx.stroke();}
      const hand=(angle,len,w)=>{ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(angle)*len,Math.sin(angle)*len);ctx.lineWidth=w;ctx.lineCap='round';ctx.stroke();};
      const sec=(d.getSeconds()+d.getMilliseconds()/1000)*Math.PI/30;const min=(d.getMinutes()+d.getSeconds()/60)*Math.PI/30;const hr=((d.getHours()%12)+d.getMinutes()/60)*Math.PI/6;
      hand(hr,r*.48,6);hand(min,r*.68,4);hand(sec,r*.76,2);ctx.beginPath();ctx.arc(0,0,5,0,Math.PI*2);ctx.fill();ctx.restore();
    }
    draw();const id=setInterval(draw,100);container._cleanup=()=>clearInterval(id);
  });


  KE.registerTool('scientific-calculator', function(container){
    container.innerHTML=`<div class="form-group"><label>Expression</label><input id="sci-expr" type="text" placeholder="sin(30) + sqrt(25) / 5" autocomplete="off"></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">${['sin(','cos(','tan(','sqrt(','log(','ln(','π','^','(',')','!'].map(x=>`<button class="btn-secondary sci-key" type="button">${x}</button>`).join('')}</div><div style="margin-top:12px">${button('sci-calc','Calculate')}</div><div id="sci-out"></div><div class="helper-text">Angles use degrees. Supports +, −, ×, ÷, powers, factorial, sin, cos, tan, log, ln and sqrt.</div>`;
    const expr=container.querySelector('#sci-expr');container.querySelectorAll('.sci-key').forEach(b=>b.onclick=()=>{expr.value+=b.textContent==='π'?'pi':b.textContent;expr.focus();});
    function evaluate(s){
      s=s.toLowerCase().replace(/π/g,'pi').replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-').replace(/\s+/g,'');
      if(!s) throw new Error('Enter an expression');
      if(!/^[0-9+\-*/().,^!a-z]+$/.test(s)) throw new Error('Invalid expression');
      const allowedFns=/^(?:sin|cos|tan|sqrt|log|ln|pi)$/;
      const words=s.match(/[a-z]+/g)||[];
      if(words.some(w=>!allowedFns.test(w))) throw new Error('Unsupported function');
      if(/(?:sin|cos|tan|sqrt|log|ln)\([^)]*$/.test(s)) throw new Error('Check your parentheses');
      s=s.replace(/\^/g,'**').replace(/\bpi\b/g,'Math.PI').replace(/\bsqrt\(/g,'Math.sqrt(').replace(/\bln\(/g,'Math.log(').replace(/\blog\(/g,'Math.log10(').replace(/\bsin\(/g,'Math.sin(Math.PI/180*').replace(/\bcos\(/g,'Math.cos(Math.PI/180*').replace(/\btan\(/g,'Math.tan(Math.PI/180*');
      s=s.replace(/(\d+(?:\.\d+)?)!/g,'fact($1)');
      if(/!/g.test(s)) throw new Error('Factorial must follow a number');
      const fact=n=>{if(n<0||n>170||n%1)return NaN;let r=1;for(let i=2;i<=n;i++)r*=i;return r;};
      const result=Function('fact','Math','"use strict"; return ('+s+')')(fact,Math);
      if(!Number.isFinite(result)) throw new Error('Result is not a finite number');
      return result;
    }
    container.querySelector('#sci-calc').onclick=()=>{try{const r=evaluate(expr.value);container.querySelector('#sci-out').innerHTML=card('Result',`<div class="result-big"><div class="num">${fmt(r,8)}</div></div>`)}catch(e){container.querySelector('#sci-out').innerHTML=card('Error',`<div class="error-text">${esc(e.message)}</div>`)}};
  });

  function simpleCalc(id,title,desc,fields,calc){KE.registerTool(id,function(container){container.innerHTML=`<div class="form-row">${fields.map(f=>input(f[0],f[1],f[2]??'',f[3]||'number',f[4]||'any')).join('')}</div>${button(id+'-calc','Calculate')}<div id="${id}-out"></div><div class="helper-text">${desc}</div>`;container.querySelector('#'+id+'-calc').onclick=()=>{try{const vals=Object.fromEntries(fields.map(f=>[f[0],num(container.querySelector('#'+f[0]).value)]));container.querySelector('#'+id+'-out').innerHTML=card('Result',calc(vals));}catch(e){container.querySelector('#'+id+'-out').innerHTML=card('Error',`<div class="error-text">${esc(e.message)}</div>`);}};});}

  simpleCalc('bmi','BMI','BMI = weight ÷ height².',[['bmi-w','Weight (kg)',70],['bmi-h','Height (cm)',170]],v=>{const bmi=v['bmi-w']/Math.pow(v['bmi-h']/100,2);const cat=bmi<18.5?'Underweight':bmi<25?'Normal':bmi<30?'Overweight':'Obesity';return `<div class="result-big"><div class="num">${fmt(bmi)}</div><div class="lbl">${cat}</div></div>`});
  simpleCalc('discount','Discount','Enter the original price and discount percentage.',[['disc-p','Original price',100],['disc-r','Discount (%)',10]],v=>{const save=v['disc-p']*v['disc-r']/100;return `<div class="result-row"><span class="rlabel">Discount</span><b>${fmt(save)}</b></div><div class="result-row"><span class="rlabel">Final price</span><b>${fmt(v['disc-p']-save)}</b></div>`});
  simpleCalc('fuel-price','Fuel Price','Calculate fuel cost from quantity and price per litre.',[['fuel-l','Fuel (litres)',10],['fuel-p','Price per litre',100]],v=>`<div class="result-big"><div class="num">${fmt(v['fuel-l']*v['fuel-p'])}</div><div class="lbl">Total fuel cost</div></div>`);
  simpleCalc('mileage','Mileage','Mileage = distance ÷ fuel used.',[['mil-d','Distance (km)',100],['mil-f','Fuel used (L)',5],['mil-p','Fuel price/L',100]],v=>`<div class="result-row"><span class="rlabel">Mileage</span><b>${fmt(v['mil-d']/v['mil-f'])} km/L</b></div><div class="result-row"><span class="rlabel">Fuel cost</span><b>${fmt(v['mil-f']*v['mil-p'])}</b></div><div class="result-row"><span class="rlabel">Cost per km</span><b>${fmt(v['mil-f']*v['mil-p']/v['mil-d'])}</b></div>`);
  simpleCalc('interest','Interest','Supports simple and compound interest.',[['int-p','Principal',10000],['int-r','Annual rate (%)',8],['int-t','Time (years)',5]],v=>{const simple=v['int-p']*v['int-r']*v['int-t']/100,compound=v['int-p']*(Math.pow(1+v['int-r']/100,v['int-t'])-1);return `<div class="result-row"><span class="rlabel">Simple interest</span><b>${fmt(simple)}</b></div><div class="result-row"><span class="rlabel">Simple total</span><b>${fmt(v['int-p']+simple)}</b></div><div class="result-row"><span class="rlabel">Compound interest</span><b>${fmt(compound)}</b></div><div class="result-row"><span class="rlabel">Compound total</span><b>${fmt(v['int-p']+compound)}</b></div>`});
  simpleCalc('electricity','Electricity','Estimated consumption and bill from appliance power, usage and tariff.',[['elec-w','Power (W)',1000],['elec-h','Hours/day',4],['elec-d','Days',30],['elec-r','Tariff per kWh',8]],v=>{const kwh=v['elec-w']*v['elec-h']*v['elec-d']/1000;return `<div class="result-row"><span class="rlabel">Energy</span><b>${fmt(kwh)} kWh</b></div><div class="result-big"><div class="num">${fmt(kwh*v['elec-r'])}</div><div class="lbl">Estimated cost</div></div>`});
  simpleCalc('emi','EMI','Monthly reducing-balance EMI for a standard loan.',[['emi-p','Loan amount',500000],['emi-r','Annual interest (%)',8.5],['emi-y','Tenure (years)',5]],v=>{const n=v['emi-y']*12,r=v['emi-r']/1200,m=r? v['emi-p']*r*Math.pow(1+r,n)/(Math.pow(1+r,n)-1):v['emi-p']/n,total=m*n;return `<div class="result-big"><div class="num">${fmt(m)}</div><div class="lbl">Monthly EMI</div></div><div class="result-row"><span class="rlabel">Total payment</span><b>${fmt(total)}</b></div><div class="result-row"><span class="rlabel">Total interest</span><b>${fmt(total-v['emi-p'])}</b></div>`});

  KE.registerTool('currency',function(container){const rates={USD:1,INR:83.8,EUR:.92,GBP:.78,AED:3.6725,JPY:149,CAD:1.37,AUD:1.53,SGD:1.31};container.innerHTML=`<div class="form-row"><div class="form-group"><label>Amount</label><input id="cur-a" type="number" value="100" step="any"></div><div class="form-group"><label>From</label><select id="cur-f"></select></div><div class="form-group"><label>To</label><select id="cur-t"></select></div></div>${button('cur-c','Convert')}<div id="cur-o"></div><div class="helper-text">Offline reference rates. Edit the rates in source when you need different rates. No live exchange-rate API is used.</div>`;const f=container.querySelector('#cur-f'),t=container.querySelector('#cur-t');Object.keys(rates).forEach(x=>{f.add(new Option(x,x));t.add(new Option(x,x));});f.value='INR';t.value='USD';container.querySelector('#cur-c').onclick=()=>{const amount=num(container.querySelector('#cur-a').value),out=amount/rates[f.value]*rates[t.value];container.querySelector('#cur-o').innerHTML=card('Converted amount',`<div class="result-big"><div class="num">${fmt(out,4)} ${t.value}</div><div class="lbl">${fmt(amount,4)} ${f.value}</div></div>`)};});

  KE.registerTool('text-binary',function(container){container.innerHTML=`<div class="tab-strip"><div class="tab-btn active" data-mode="encode">Text → Binary</div><div class="tab-btn" data-mode="decode">Binary → Text</div></div><textarea id="bin-in" placeholder="Type text or binary groups..." style="min-height:150px"></textarea><div style="margin-top:12px">${button('bin-go','Convert')}</div><textarea id="bin-out" readonly style="margin-top:14px;min-height:150px"></textarea><div style="margin-top:8px">${button('bin-copy','Copy','btn-secondary')}</div>`;let mode='encode';container.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;container.querySelectorAll('.tab-btn').forEach(x=>x.classList.toggle('active',x===b));});container.querySelector('#bin-go').onclick=()=>{try{let out;if(mode==='encode')out=Array.from(new TextEncoder().encode(container.querySelector('#bin-in').value)).map(n=>n.toString(2).padStart(8,'0')).join(' ');else{const parts=container.querySelector('#bin-in').value.trim().split(/\s+/).filter(Boolean);if(parts.some(x=>!/^[01]{1,8}$/.test(x)))throw new Error('Use binary groups such as 01001000 01101001');out=new TextDecoder().decode(new Uint8Array(parts.map(x=>parseInt(x,2))));}container.querySelector('#bin-out').value=out}catch(e){U.toast(e.message,'error')}};container.querySelector('#bin-copy').onclick=()=>U.copyToClipboard(container.querySelector('#bin-out').value).then(()=>U.toast('Copied','success'));});

  KE.registerTool('morse',function(container){const map={A:'.-',B:'-...',C:'-.-.',D:'-..',E:'.',F:'..-.',G:'--.',H:'....',I:'..',J:'.---',K:'-.-',L:'.-..',M:'--',N:'-.',O:'---',P:'.--.',Q:'--.-',R:'.-.',S:'...',T:'-',U:'..-',V:'...-',W:'.--',X:'-..-',Y:'-.--',Z:'--..','0':'-----','1':'.----','2':'..---','3':'...--','4':'....-','5':'.....','6':'-....','7':'--...','8':'---..','9':'----.','?':'..--..','.':'.-.-.-',',':'--..--'};const rev=Object.fromEntries(Object.entries(map).map(([k,v])=>[v,k]));container.innerHTML=`<div class="tab-strip"><div class="tab-btn active" data-m="encode">Text → Morse</div><div class="tab-btn" data-m="decode">Morse → Text</div></div><textarea id="mor-in" placeholder="HELLO WORLD"></textarea><div style="margin-top:12px">${button('mor-go','Convert')}</div><textarea id="mor-out" readonly style="margin-top:14px"></textarea>`;let mode='encode';container.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{mode=b.dataset.m;container.querySelectorAll('.tab-btn').forEach(x=>x.classList.toggle('active',x===b));});container.querySelector('#mor-go').onclick=()=>{const s=container.querySelector('#mor-in').value.trim();container.querySelector('#mor-out').value=mode==='encode'?s.toUpperCase().split(/\s+/).map(w=>Array.from(w).map(ch=>map[ch]||'?').join(' ')).join(' / '):s.split(/\s*\/\s*|\s{2,}/).map(w=>w.trim().split(/\s+/).map(x=>rev[x]||'?').join('')).join(' ');};});

  KE.registerTool('text-encryption',function(container){container.innerHTML=`<div class="form-row"><div class="form-group"><label>Password</label><input id="enc-p" type="password" placeholder="Encryption password"></div></div><textarea id="enc-in" placeholder="Text to encrypt or encrypted payload..."></textarea><div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">${button('enc-e','Encrypt')}${button('enc-d','Decrypt','btn-secondary')}</div><textarea id="enc-out" readonly style="margin-top:14px;min-height:150px"></textarea><div class="helper-text">AES-GCM encryption using Web Crypto. Your password stays in this browser tab.</div>`;
    const derive=async(p,salt)=>crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:150000,hash:'SHA-256'},await crypto.subtle.importKey('raw',new TextEncoder().encode(p),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    const b64=a=>btoa(String.fromCharCode(...new Uint8Array(a))),unb=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
    container.querySelector('#enc-e').onclick=async()=>{try{const p=container.querySelector('#enc-p').value;if(!p)throw new Error('Enter a password');const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await derive(p,salt),data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(container.querySelector('#enc-in').value));container.querySelector('#enc-out').value=`KE1.${b64(salt)}.${b64(iv)}.${b64(data)}`}catch(e){U.toast(e.message,'error')}};
    container.querySelector('#enc-d').onclick=async()=>{try{const p=container.querySelector('#enc-p').value,s=container.querySelector('#enc-in').value;if(!p||!s.startsWith('KE1.'))throw new Error('Enter a KE1 encrypted payload and password');const [,sa,iv,ct]=s.split('.'),key=await derive(p,unb(sa)),data=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb(iv)},key,unb(ct));container.querySelector('#enc-out').value=new TextDecoder().decode(data)}catch(e){U.toast('Decryption failed. Check the password and payload.','error')}};
  });

  KE.registerTool('text-counter',function(container){container.innerHTML=`<textarea id="tc-in" placeholder="Type or paste text here..."></textarea><div id="tc-out" class="result-panel"></div>`;const render=()=>{const s=container.querySelector('#tc-in').value,tokens=s.trim()?(s.toLowerCase().match(/[\p{L}\p{N}’'-]+/gu)||[]):[],words=tokens.length,unique=new Set(tokens).size,repeat=words-unique,letters=(s.match(/[\p{L}]/gu)||[]).length,chars=s.length,noSpace=s.replace(/\s/g,'').length,lines=s?s.split(/\n/).length:0,sent=(s.match(/[.!?]+(?=\s|$)/g)||[]).length;container.querySelector('#tc-out').innerHTML=`<div class="result-row"><span class="rlabel">Words</span><b>${words}</b></div><div class="result-row"><span class="rlabel">Unique words</span><b>${unique}</b></div><div class="result-row"><span class="rlabel">Repeated word occurrences</span><b>${repeat}</b></div><div class="result-row"><span class="rlabel">Letters</span><b>${letters}</b></div><div class="result-row"><span class="rlabel">Characters</span><b>${chars}</b></div><div class="result-row"><span class="rlabel">Characters without spaces</span><b>${noSpace}</b></div><div class="result-row"><span class="rlabel">Lines</span><b>${lines}</b></div><div class="result-row"><span class="rlabel">Sentences</span><b>${sent}</b></div>`};container.querySelector('#tc-in').addEventListener('input',render);render();});

  KE.registerTool('tts',function(container){container.innerHTML=`<textarea id="tts-text" placeholder="Type something to speak..."></textarea><div class="form-row"><div class="form-group"><label>Voice profile</label><select id="tts-profile"><option value="any">Natural voice</option><option value="male">Male-style</option><option value="female">Female-style</option><option value="child">Child-style</option></select></div><div class="form-group"><label>Voice</label><select id="tts-voice"></select></div><div class="form-group"><label>Rate</label><input id="tts-rate" type="range" min="0.5" max="2" step="0.1" value="1"></div><div class="form-group"><label>Pitch</label><input id="tts-pitch" type="range" min="0.5" max="2" step="0.1" value="1"></div></div><div style="display:flex;gap:8px">${button('tts-speak','Speak')}${button('tts-stop','Stop','btn-secondary')}</div><div class="helper-text">Voice availability depends on the browser and installed system voices. Male/female/child profiles adjust voice selection and pitch where possible.</div>`;
    const voices=container.querySelector('#tts-voice'),profile=container.querySelector('#tts-profile'),pitch=container.querySelector('#tts-pitch');let all=[];function load(){all=speechSynthesis.getVoices();voices.innerHTML=all.map((v,i)=>`<option value="${i}">${esc(v.name)} · ${esc(v.lang)}</option>`).join('');}load();speechSynthesis.onvoiceschanged=load;profile.onchange=()=>{pitch.value=profile.value==='child'?1.5:1;const keys=profile.value==='male'?/male|david|daniel|alex|mark|george|aaron|guy/i:profile.value==='female'?/female|zira|samantha|victoria|karen|susan|moira/i:null;if(keys){const idx=all.findIndex(v=>keys.test(v.name));if(idx>=0)voices.value=idx;}};container.querySelector('#tts-speak').onclick=()=>{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(container.querySelector('#tts-text').value);const v=all[Number(voices.value)];if(v)u.voice=v;u.rate=num(container.querySelector('#tts-rate').value)||1;u.pitch=num(pitch.value)||1;speechSynthesis.speak(u)};container.querySelector('#tts-stop').onclick=()=>speechSynthesis.cancel();});

  KE.registerTool('quotes',function(container){const data={sad:['Some days are for surviving, not shining.','Healing is still progress, even when nobody sees it.'],happy:['Collect moments that make you forget to check the clock.','A small win is still a win.'],crazy:['Normal is overrated. Make the story worth telling.','If the plan is chaos, at least make it legendary.'],love:['Love grows where honesty feels safe.','The best kind of connection feels like home.'],nature:['Look up. The sky changes every minute.','Nature never rushes, yet everything gets done.'],motivation:['Start before you feel ready.','Consistency beats a perfect plan.'],wisdom:['What you repeat becomes what you become.','Clarity often arrives after action.']};container.innerHTML=`<div class="form-row"><div class="form-group"><label>Category</label><select id="q-cat">${Object.keys(data).map(k=>`<option>${k}</option>`).join('')}</select></div></div>${button('q-new','New quote')}<div id="q-card" class="result-panel" style="min-height:130px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:20px;line-height:1.5"></div>`;function show(){const a=data[container.querySelector('#q-cat').value];container.querySelector('#q-card').textContent='“'+a[Math.floor(Math.random()*a.length)]+'”'}container.querySelector('#q-new').onclick=show;container.querySelector('#q-cat').onchange=show;show();});

  KE.registerTool('typing-test',function(container){const texts=['The quick brown fox jumps over the lazy dog.','Good software is built by testing small pieces and improving them.','Learning to type accurately makes every programming session faster.'];container.innerHTML=`<div class="form-row"><div class="form-group"><label>Duration</label><select id="type-time"><option value="30">30 seconds</option><option value="60">60 seconds</option><option value="120">120 seconds</option></select></div></div><div id="type-target" class="result-panel" style="font-size:17px;line-height:1.8"></div><textarea id="type-input" placeholder="Start typing the text above..."></textarea><div style="display:flex;gap:12px;margin-top:12px"><span>Time: <b id="type-clock">—</b></span><span>WPM: <b id="type-wpm">0</b></span><span>Accuracy: <b id="type-acc">100%</b></span></div><div style="margin-top:12px">${button('type-start','New test')}</div>`;let target='',start=0,end=0,timer=null,active=false;const targetEl=container.querySelector('#type-target'),inp=container.querySelector('#type-input');function reset(){clearInterval(timer);target=texts[Math.floor(Math.random()*texts.length)];targetEl.textContent=target;inp.value='';inp.disabled=false;container.querySelector('#type-clock').textContent=container.querySelector('#type-time').value+'s';container.querySelector('#type-wpm').textContent='0';container.querySelector('#type-acc').textContent='100%';active=false;}function finish(){clearInterval(timer);active=false;inp.disabled=true;end=Date.now();update(true)}function update(done=false){const typed=inp.value,elapsed=Math.max(1,((done?end:Date.now())-start)/1000),correct=Array.from(typed).filter((c,i)=>c===target[i]).length,acc=typed.length?correct/typed.length*100:100,wpm=correct/5/(elapsed/60);container.querySelector('#type-wpm').textContent=fmt(wpm);container.querySelector('#type-acc').textContent=fmt(acc)+'%';if(active){const remain=Math.max(0,Number(container.querySelector('#type-time').value)-elapsed);container.querySelector('#type-clock').textContent=Math.ceil(remain)+'s';if(remain<=0)finish();}}container.querySelector('#type-start').onclick=()=>{reset();start=Date.now();active=true;timer=setInterval(update,250);inp.focus()};inp.addEventListener('input',()=>{if(!active){start=Date.now();active=true;timer=setInterval(update,250)}update();if(inp.value.length>=target.length)finish()});reset();});

  KE.registerTool('invoice',function(container){let rows=[{desc:'Service',qty:1,rate:1000}];container.innerHTML=`<div class="form-row"><div class="form-group"><label>Invoice number</label><input id="inv-no" value="INV-001"></div><div class="form-group"><label>Date</label><input id="inv-date" type="date"></div><div class="form-group"><label>Tax (%)</label><input id="inv-tax" type="number" value="18" min="0" step="any"></div></div><div class="form-row"><div class="form-group"><label>From</label><input id="inv-from" placeholder="Your name / business"></div><div class="form-group"><label>Bill to</label><input id="inv-to" placeholder="Customer name"></div></div><div id="inv-rows"></div><div style="margin-top:12px">${button('inv-add','Add item','btn-secondary')} ${button('inv-print','Print / Save PDF')}</div><div id="inv-out" class="result-panel"></div>`;container.querySelector('#inv-date').value=new Date().toISOString().slice(0,10);function render(){container.querySelector('#inv-rows').innerHTML=rows.map((r,i)=>`<div class="form-row" data-i="${i}"><div class="form-group"><label>Description</label><input class="ir-desc" value="${esc(r.desc)}"></div><div class="form-group"><label>Qty</label><input class="ir-qty" type="number" min="0" step="any" value="${r.qty}"></div><div class="form-group"><label>Rate</label><input class="ir-rate" type="number" min="0" step="any" value="${r.rate}"></div></div>`).join('');container.querySelectorAll('[data-i]').forEach(el=>el.querySelectorAll('input').forEach(inp=>inp.oninput=()=>{const i=+el.dataset.i;rows[i].desc=el.querySelector('.ir-desc').value;rows[i].qty=num(el.querySelector('.ir-qty').value);rows[i].rate=num(el.querySelector('.ir-rate').value);update()}));update()}function update(){const sub=rows.reduce((a,r)=>a+r.qty*r.rate,0),tax=sub*num(container.querySelector('#inv-tax').value)/100,total=sub+tax;container.querySelector('#inv-out').innerHTML=`<div style="text-align:center;font-size:22px;font-weight:850;margin-bottom:18px">INVOICE ${esc(container.querySelector('#inv-no').value)}</div><div class="result-row"><span>${esc(container.querySelector('#inv-from').value||'From')}</span><span>${esc(container.querySelector('#inv-to').value||'Bill to')}</span></div><table class="data-table"><thead><tr><th>Description</th><th>Qty</th><th>Rate</th><th>Total</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.desc)}</td><td>${r.qty}</td><td>${fmt(r.rate)}</td><td>${fmt(r.qty*r.rate)}</td></tr>`).join('')}</tbody></table><div class="result-row"><span class="rlabel">Subtotal</span><b>${fmt(sub)}</b></div><div class="result-row"><span class="rlabel">Tax</span><b>${fmt(tax)}</b></div><div class="result-row"><span><b>Total</b></span><b>${fmt(total)}</b></div>`}container.querySelector('#inv-add').onclick=()=>{rows.push({desc:'New item',qty:1,rate:0});render()};container.querySelector('#inv-print').onclick=()=>window.print();container.querySelectorAll('#inv-no,#inv-date,#inv-tax,#inv-from,#inv-to').forEach(x=>x.addEventListener('input',update));render();});

  KE.registerTool('tic-tac-toe',function(container){
    let board=Array(9).fill(''),turn='X',over=false,outcome='',mode='two-player',thinking=false,botTimer=0;
    container.innerHTML=`<div class="form-group"><label for="ttt-mode">Game mode</label><select id="ttt-mode"><option value="two-player">Two players</option><option value="bot">Play against bot</option></select></div><div id="ttt-status" role="status" aria-live="polite" style="text-align:center;font-weight:800;margin-bottom:14px"></div><div id="ttt-board" style="display:grid;grid-template-columns:repeat(3,minmax(70px,110px));gap:8px;justify-content:center"></div><div style="text-align:center;margin-top:14px">${button('ttt-reset','Reset','btn-secondary')}</div>`;
    const boardEl=container.querySelector('#ttt-board'),status=container.querySelector('#ttt-status'),modeSelect=container.querySelector('#ttt-mode');
    function win(){return [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]].find(([a,b,c])=>board[a]&&board[a]===board[b]&&board[a]===board[c]);}
    function result(){if(win())return `${board[win()[0]]} WINS!`;return board.every(Boolean)?'DRAW!':'';}
    function minimax(player){
      const state=result();
      if(state==='O WINS!')return 10;
      if(state==='X WINS!')return -10;
      if(state==='DRAW!')return 0;
      let best=player==='O'?-Infinity:Infinity;
      for(let i=0;i<board.length;i++){
        if(board[i])continue;
        board[i]=player;
        const score=minimax(player==='O'?'X':'O');
        board[i]='';
        best=player==='O'?Math.max(best,score):Math.min(best,score);
      }
      return best;
    }
    function chooseBotMove(){
      const moves=[];
      let best=-Infinity;
      for(let i=0;i<board.length;i++){
        if(board[i])continue;
        board[i]='O';
        const score=minimax('X');
        board[i]='';
        if(score>best){best=score;moves.length=0;}
        if(score===best)moves.push(i);
      }
      return moves[Math.floor(Math.random()*moves.length)];
    }
    function render(){
      boardEl.innerHTML=board.map((v,i)=>`<button data-i="${i}" type="button" ${over||thinking||mode==='bot'&&turn==='O'?'disabled':''} style="aspect-ratio:1;border:1px solid var(--border);background:var(--bg-2);border-radius:12px;font-size:34px;font-weight:850;color:var(--text-1)">${v}</button>`).join('');
      status.textContent=over?outcome:`Turn: ${turn}`;
      status.classList.toggle('game-end-message',over);
      boardEl.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{
        const i=+b.dataset.i;
        if(over||thinking||board[i])return;
        board[i]=turn;
        outcome=result();
        if(outcome)over=true;
        else turn=turn==='X'?'O':'X';
        if(!over&&mode==='bot'&&turn==='O'){
          thinking=true;
          render();
          botTimer=setTimeout(()=>{
            botTimer=0;
            const move=chooseBotMove();
            if(move!==undefined)board[move]='O';
            outcome=result();
            if(outcome)over=true;
            else turn='X';
            thinking=false;
            render();
          },280);
          return;
        }
        render();
      });
    }
    function reset(){clearTimeout(botTimer);botTimer=0;board=Array(9).fill('');turn='X';over=false;thinking=false;outcome='';render();}
    modeSelect.onchange=()=>{mode=modeSelect.value;reset();};
    container.querySelector('#ttt-reset').onclick=reset;
    container._cleanup=()=>clearTimeout(botTimer);
    render();
  });

  KE.registerTool('coin-toss',function(container){
    container.innerHTML=`<div style="text-align:center">${button('coin-flip','Flip coin')}<button id="coin-bot" class="btn btn-secondary" type="button" aria-pressed="false">Bot mode: Off</button><div id="coin-out" style="font-size:56px;font-weight:900;padding:40px 0"></div><div id="coin-stats" class="helper-text" role="status" aria-live="polite"></div></div>`;
    let h=0,t=0,botTimer=0,botMode=false;
    const flipButton=container.querySelector('#coin-flip'),botButton=container.querySelector('#coin-bot');
    function flip(){
      const head=Math.random()<.5;head?h++:t++;
      const out=container.querySelector('#coin-out');
      out.animate([{transform:'rotateY(0deg) scale(.7)'},{transform:'rotateY(720deg) scale(1.05)'},{transform:'rotateY(1080deg) scale(1)'}],{duration:650,easing:'cubic-bezier(.2,.8,.2,1)'});
      out.textContent=head?'HEADS':'TAILS';
      container.querySelector('#coin-stats').textContent=`Heads: ${h} · Tails: ${t}`;
    }
    function stopBot(){clearInterval(botTimer);botTimer=0;botMode=false;botButton.textContent='Bot mode: Off';botButton.setAttribute('aria-pressed','false');flipButton.disabled=false;}
    flipButton.onclick=flip;
    botButton.onclick=()=>{
      if(botMode){stopBot();return;}
      botMode=true;botButton.textContent='Stop bot mode';botButton.setAttribute('aria-pressed','true');
      flipButton.disabled=true;
      flip();botTimer=setInterval(flip,1000);
    };
    flipButton.click();
    container._cleanup=stopBot;
  });
})();
