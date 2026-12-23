/* ToolNest Phase 3 tools: Image and Audio. */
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

  function loadImageFile(file){
    return U.readFileAsDataURL(file).then(U.loadImage);
  }

  function canvasBlob(canvas, type, quality){
    return new Promise((resolve,reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Could not encode the image.")), type, quality));
  }

  async function decodeAudio(file){
    const context = new (window.AudioContext || window.webkitAudioContext)();
    try{
      const buffer = await file.arrayBuffer();
      return await context.decodeAudioData(buffer);
    } finally {
      if(context.state !== "closed") await context.close();
    }
  }

  function encodeWav(buffer){
    const channels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const length = buffer.length;
    const arrayBuffer = new ArrayBuffer(44 + length * channels * 2);
    const view = new DataView(arrayBuffer);
    function writeString(offset, value){ for(let i=0;i<value.length;i++) view.setUint8(offset+i,value.charCodeAt(i)); }
    writeString(0,"RIFF"); view.setUint32(4,36+length*channels*2,true);
    writeString(8,"WAVE"); writeString(12,"fmt "); view.setUint32(16,16,true);
    view.setUint16(20,1,true); view.setUint16(22,channels,true);
    view.setUint32(24,sampleRate,true); view.setUint32(28,sampleRate*channels*2,true);
    view.setUint16(32,channels*2,true); view.setUint16(34,16,true);
    writeString(36,"data"); view.setUint32(40,length*channels*2,true);
    let offset = 44;
    for(let frame=0;frame<length;frame++){
      for(let channel=0;channel<channels;channel++){
        const sample=Math.max(-1,Math.min(1,buffer.getChannelData(channel)[frame]));
        view.setInt16(offset,sample<0?sample*0x8000:sample*0x7fff,true);
        offset+=2;
      }
    }
    return new Blob([arrayBuffer],{type:"audio/wav"});
  }

  // ---------- Image ----------
  KE.registerTool("exif-metadata-viewer", function(container){
    container.innerHTML=`<div class="form-group"><label for="exif-file">Choose a JPEG or PNG image</label><input type="file" id="exif-file" accept="image/jpeg,image/png,image/webp"></div><div class="result-panel" id="exif-output">Choose an image to inspect basic embedded metadata.</div>`;
    container.querySelector("#exif-file").onchange=async event=>{
      const file=event.target.files&&event.target.files[0];const output=container.querySelector("#exif-output");
      if(!file)return;
      const lines=[`File: ${file.name}`,`Type: ${file.type||"unknown"}`,`Size: ${U.formatBytes(file.size)}`];
      const bytes=new Uint8Array(await file.arrayBuffer());
      if(bytes[0]===255&&bytes[1]===216){
        let offset=2,tags=[];
        while(offset+9<bytes.length){
          if(bytes[offset]!==255)break;
          const marker=bytes[offset+1];offset+=2;
          if(marker===0xda||marker===0xd9)break;
          const length=(bytes[offset]<<8)|bytes[offset+1];
          if(length<2)break;
          if(marker===0xe1&&bytes[offset+2]===0x45&&bytes[offset+3]===0x78&&bytes[offset+4]===0x69&&bytes[offset+5]===0x66){
            tags.push("EXIF metadata block found");
          }
          offset+=length;
        }
        lines.push(...(tags.length?tags:["No EXIF metadata block found"]));
      }else if(bytes[0]===0x89&&String.fromCharCode(...bytes.slice(1,4))==="PNG"){
        lines.push("PNG detected");
      }else{
        lines.push("EXIF extraction is limited for this format.");
      }
      output.textContent=lines.join("\n");
    };
  });

  KE.registerTool("background-remover", function(container){
    container.innerHTML=`<div class="form-group"><label for="background-file">Choose an image</label><input type="file" id="background-file" accept="image/*"></div><div class="form-row">${fields("background",[
      {id:"tolerance",label:"Color tolerance",type:"number",value:"35",attrs:"min=\"0\" max=\"255\""},
      {id:"color",label:"Target color",type:"color",value:"#ffffff"}
    ])}</div><canvas id="background-preview" style="max-width:100%;border:1px solid var(--border)"></canvas><button type="button" class="btn btn-accent" id="background-run" style="margin-top:14px">Remove matching pixels</button><div class="btn-row" id="background-actions" style="margin-top:14px"></div>`;
    let image=null,blob=null;
    container.querySelector("#background-file").onchange=async event=>{
      const file=event.target.files&&event.target.files[0];if(!file)return;
      try{image=await loadImageFile(file);const canvas=container.querySelector("#background-preview");canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;canvas.getContext("2d").drawImage(image,0,0);}catch(error){U.toast(error.message,"error");}
    };
    container.querySelector("#background-run").onclick=async()=>{
      if(!image)return U.toast("Choose an image first.","error");
      const canvas=container.querySelector("#background-preview"),ctx=canvas.getContext("2d"),data=ctx.getImageData(0,0,canvas.width,canvas.height),pixels=data.data;
      const hex=container.querySelector("#background-color").value,tolerance=Number(container.querySelector("#background-tolerance").value);
      const target=[parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)];
      for(let i=0;i<pixels.length;i+=4){const distance=Math.abs(pixels[i]-target[0])+Math.abs(pixels[i+1]-target[1])+Math.abs(pixels[i+2]-target[2]);if(distance<=tolerance*3)pixels[i+3]=0;}
      ctx.putImageData(data,0,0);
      try{blob=await canvasBlob(canvas,"image/png");const actions=container.querySelector("#background-actions");actions.replaceChildren();const button=document.createElement("button");button.type="button";button.className="btn btn-accent";button.textContent="Download PNG";button.onclick=()=>U.downloadBlob("background-removed.png",blob,{preview:false});actions.appendChild(button);}catch(error){U.toast(error.message,"error");}
    };
  });

  KE.registerTool("image-collage-maker", function(container){
    container.innerHTML=`<div class="form-group"><label for="collage-files">Choose images</label><input type="file" id="collage-files" accept="image/*" multiple></div><div class="form-row">${fields("collage",[
      {id:"columns",label:"Columns",type:"number",value:"2",attrs:"min=\"1\" max=\"6\""},
      {id:"gap",label:"Gap (px)",type:"number",value:"12",attrs:"min=\"0\" max=\"100\""},
      {id:"color",label:"Background",type:"color",value:"#ffffff"}
    ])}</div><canvas id="collage-canvas" style="max-width:100%;border:1px solid var(--border)"></canvas><button type="button" class="btn btn-accent" id="collage-run" style="margin-top:14px">Build collage</button><div class="btn-row" id="collage-actions"></div>`;
    container.querySelector("#collage-run").onclick=async()=>{
      const files=container.querySelector("#collage-files").files;if(!files||!files.length)return U.toast("Choose at least one image.","error");
      try{
        const images=await Promise.all([...files].slice(0,24).map(loadImageFile)),columns=Math.max(1,Math.min(6,Number(container.querySelector("#collage-columns").value)||2)),gap=Math.max(0,Number(container.querySelector("#collage-gap").value)||0),cellWidth=400,cellHeight=300;
        const rows=Math.ceil(images.length/columns),canvas=container.querySelector("#collage-canvas");canvas.width=columns*cellWidth+(columns+1)*gap;canvas.height=rows*cellHeight+(rows+1)*gap;
        const ctx=canvas.getContext("2d");ctx.fillStyle=container.querySelector("#collage-color").value;ctx.fillRect(0,0,canvas.width,canvas.height);
        images.forEach((image,index)=>{const x=gap+(index%columns)*(cellWidth+gap),y=gap+Math.floor(index/columns)*(cellHeight+gap),scale=Math.max(cellWidth/image.naturalWidth,cellHeight/image.naturalHeight),sw=cellWidth/scale,sh=cellHeight/scale,sx=(image.naturalWidth-sw)/2,sy=(image.naturalHeight-sh)/2;ctx.drawImage(image,sx,sy,sw,sh,x,y,cellWidth,cellHeight);});
        const blob=await canvasBlob(canvas,"image/jpeg",0.9),actions=container.querySelector("#collage-actions");actions.replaceChildren();const button=document.createElement("button");button.type="button";button.className="btn btn-accent";button.textContent="Download collage";button.onclick=()=>U.downloadBlob("toolnest-collage.jpg",blob,{preview:false});actions.appendChild(button);
      }catch(error){U.toast(error.message,"error");}
    };
  });

  KE.registerTool("meme-caption-generator", function(container){
    container.innerHTML=`<div class="form-group"><label for="meme-file">Choose an image</label><input type="file" id="meme-file" accept="image/*"></div><div class="form-row">${fields("meme",[
      {id:"top",label:"Top text",placeholder:"TOP TEXT"},
      {id:"bottom",label:"Bottom text",placeholder:"BOTTOM TEXT"}
    ])}</div><canvas id="meme-canvas" style="max-width:100%;border:1px solid var(--border)"></canvas><div class="btn-row" id="meme-actions"></div>`;
    let image=null;
    container.querySelector("#meme-file").onchange=async event=>{
      const file=event.target.files&&event.target.files[0];if(!file)return;
      image=await loadImageFile(file);const canvas=container.querySelector("#meme-canvas");canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;drawMeme();
    };
    function drawMeme(){
      if(!image)return;const canvas=container.querySelector("#meme-canvas"),ctx=canvas.getContext("2d");ctx.drawImage(image,0,0);ctx.fillStyle="white";ctx.strokeStyle="black";ctx.textAlign="center";ctx.lineJoin="round";
      const size=Math.max(18,Math.round(canvas.width/12));ctx.font=`900 ${size}px Impact, Arial`;
      const top=container.querySelector("#meme-top").value.toUpperCase(),bottom=container.querySelector("#meme-bottom").value.toUpperCase();
      ctx.strokeText(top,canvas.width/2,size*1.2,canvas.width*.92);ctx.fillText(top,canvas.width/2,size*1.2,canvas.width*.92);
      ctx.strokeText(bottom,canvas.width/2,canvas.height-size*.25,canvas.width*.92);ctx.fillText(bottom,canvas.width/2,canvas.height-size*.25,canvas.width*.92);
    }
    ["top","bottom"].forEach(id=>container.querySelector(`#meme-${id}`).addEventListener("input",drawMeme));
  });

  KE.registerTool("image-annotation-tool", function(container){
    container.innerHTML=`<div class="form-group"><label for="annotation-file">Choose an image</label><input type="file" id="annotation-file" accept="image/*"></div><div class="form-row">${fields("annotation",[
      {id:"text",label:"Annotation text",value:"Note"},
      {id:"color",label:"Marker color",type:"color",value:"#ef4444"}
    ])}</div><canvas id="annotation-canvas" style="max-width:100%;border:1px solid var(--border);cursor:crosshair"></canvas><div class="btn-row" id="annotation-actions"></div>`;
    let image=null;
    container.querySelector("#annotation-file").onchange=async event=>{
      const file=event.target.files&&event.target.files[0];if(!file)return;image=await loadImageFile(file);const canvas=container.querySelector("#annotation-canvas");canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;canvas.getContext("2d").drawImage(image,0,0);
    };
    container.querySelector("#annotation-canvas").onclick=async event=>{
      if(!image)return;const canvas=event.currentTarget,rect=canvas.getBoundingClientRect(),x=(event.clientX-rect.left)*canvas.width/rect.width,y=(event.clientY-rect.top)*canvas.height/rect.height,ctx=canvas.getContext("2d");
      ctx.strokeStyle=container.querySelector("#annotation-color").value;ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=Math.max(3,canvas.width/300);
      ctx.beginPath();ctx.arc(x,y,canvas.width/80,0,Math.PI*2);ctx.stroke();ctx.font=`bold ${Math.max(18,canvas.width/45)}px Arial`;ctx.fillText(container.querySelector("#annotation-text").value||"Note",x+canvas.width/60,y);
      const blob=await canvasBlob(canvas,"image/png"),actions=container.querySelector("#annotation-actions");actions.replaceChildren();const button=document.createElement("button");button.type="button";button.className="btn btn-accent";button.textContent="Download annotated image";button.onclick=()=>U.downloadBlob("annotated.png",blob,{preview:false});actions.appendChild(button);
    };
  });

  KE.registerTool("batch-image-renamer", function(container){
    container.innerHTML=`<div class="form-group"><label for="rename-files">Choose images</label><input type="file" id="rename-files" accept="image/*" multiple></div><div class="form-row">${fields("rename",[
      {id:"prefix",label:"Filename prefix",value:"toolnest"},
      {id:"start",label:"Starting number",type:"number",value:"1"},
      {id:"padding",label:"Number padding",type:"number",value:"2",attrs:"min=\"1\" max=\"8\""}
    ])}</div><div class="btn-row"><button type="button" class="btn btn-accent" id="rename-run">Generate names</button><button type="button" class="btn btn-secondary" id="rename-copy">Copy names</button></div><textarea id="rename-output" readonly style="margin-top:14px"></textarea>`;
    container.querySelector("#rename-run").onclick=()=>{
      const files=container.querySelector("#rename-files").files;if(!files||!files.length)return U.toast("Choose at least one image.","error");
      const prefix=container.querySelector("#rename-prefix").value.trim()||"image",start=Number(container.querySelector("#rename-start").value)||1,padding=Math.max(1,Math.min(8,Number(container.querySelector("#rename-padding").value)||2));
      container.querySelector("#rename-output").value=[...files].map((file,index)=>{const extension=file.name.includes(".")?"."+file.name.split(".").pop().toLowerCase():"";return `${prefix}-${String(start+index).padStart(padding,"0")}${extension}`;}).join("\n");
    };
    container.querySelector("#rename-copy").onclick=()=>U.copyToClipboard(container.querySelector("#rename-output").value).then(()=>U.toast("Copied names.","success"));
  });

  KE.registerTool("image-border-padding", function(container){
    container.innerHTML=`<div class="form-group"><label for="padding-file">Choose an image</label><input type="file" id="padding-file" accept="image/*"></div><div class="form-row">${fields("padding",[
      {id:"pixels",label:"Padding (px)",type:"number",value:"20",attrs:"min=\"0\" max=\"1000\""},
      {id:"color",label:"Padding color",type:"color",value:"#ffffff"}
    ])}</div><canvas id="padding-canvas" style="max-width:100%;border:1px solid var(--border)"></canvas><button type="button" class="btn btn-accent" id="padding-run" style="margin-top:14px">Apply padding</button><div id="padding-actions"></div>`;
    let image=null;
    container.querySelector("#padding-file").onchange=async event=>{const file=event.target.files&&event.target.files[0];if(file){image=await loadImageFile(file);container.querySelector("#padding-canvas").width=image.naturalWidth+40;container.querySelector("#padding-canvas").height=image.naturalHeight+40;}};
    container.querySelector("#padding-run").onclick=async()=>{
      if(!image)return U.toast("Choose an image first.","error");const padding=Math.max(0,Number(container.querySelector("#padding-pixels").value)||0),canvas=container.querySelector("#padding-canvas");canvas.width=image.naturalWidth+padding*2;canvas.height=image.naturalHeight+padding*2;const ctx=canvas.getContext("2d");ctx.fillStyle=container.querySelector("#padding-color").value;ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,padding,padding);
      const blob=await canvasBlob(canvas,"image/png"),actions=container.querySelector("#padding-actions");actions.replaceChildren();const button=document.createElement("button");button.type="button";button.className="btn btn-accent";button.textContent="Download padded PNG";button.onclick=()=>U.downloadBlob("padded-image.png",blob,{preview:false});actions.appendChild(button);
    };
  });

  KE.registerTool("image-upscaler", function(container){
    container.innerHTML=`<div class="form-group"><label for="upscale-file">Choose an image</label><input type="file" id="upscale-file" accept="image/*"></div><div class="form-row">${fields("upscale",[
      {id:"scale",label:"Scale",type:"select",options:[["2","2×"],["3","3×"],["4","4×"]]},
      {id:"format",label:"Output format",type:"select",options:[["image/png","PNG"],["image/jpeg","JPEG"],["image/webp","WebP"]]}
    ])}</div><canvas id="upscale-canvas" style="max-width:100%;border:1px solid var(--border)"></canvas><button type="button" class="btn btn-accent" id="upscale-run" style="margin-top:14px">Upscale locally</button><div id="upscale-actions"></div>`;
    let image=null;
    container.querySelector("#upscale-file").onchange=async event=>{const file=event.target.files&&event.target.files[0];if(file)image=await loadImageFile(file);};
    container.querySelector("#upscale-run").onclick=async()=>{
      if(!image)return U.toast("Choose an image first.","error");
      const scale=Math.max(2,Math.min(4,Number(container.querySelector("#upscale-scale").value)||2)),canvas=container.querySelector("#upscale-canvas");canvas.width=image.naturalWidth*scale;canvas.height=image.naturalHeight*scale;
      if(canvas.width*canvas.height>30000000)return U.toast("This upscale exceeds the browser canvas safety limit.","error");
      const ctx=canvas.getContext("2d");ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const type=container.querySelector("#upscale-format").value;try{const blob=await canvasBlob(canvas,type,.92),actions=container.querySelector("#upscale-actions");actions.replaceChildren();const extension=type==="image/jpeg"? "jpg":type==="image/webp"?"webp":"png",button=document.createElement("button");button.type="button";button.className="btn btn-accent";button.textContent="Download upscaled image";button.onclick=()=>U.downloadBlob(`upscaled-${scale}x.${extension}`,blob,{preview:false});actions.appendChild(button);}catch(error){U.toast(error.message,"error");}
    };
  });

  KE.registerTool("pixel-art-maker", function(container){
    container.innerHTML=`<div class="form-row">${fields("pixel",[
      {id:"size",label:"Grid size",type:"number",value:"16",attrs:"min=\"4\" max=\"64\""},
      {id:"color",label:"Draw color",type:"color",value:"#111827"}
    ])}</div><canvas id="pixel-canvas" width="512" height="512" style="max-width:100%;border:1px solid var(--border);cursor:crosshair"></canvas><div class="btn-row" id="pixel-actions" style="margin-top:14px"><button type="button" class="btn btn-secondary" id="pixel-clear">Clear</button><button type="button" class="btn btn-accent" id="pixel-download">Download PNG</button></div>`;
    const canvas=container.querySelector("#pixel-canvas"),ctx=canvas.getContext("2d");
    let drawing=false;
    function drawGrid(){
      const size=Math.max(4,Math.min(64,Number(container.querySelector("#pixel-size").value)||16));ctx.fillStyle="#ffffff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.strokeStyle="#d1d5db";ctx.lineWidth=1;
      for(let i=0;i<=size;i++){const position=i*canvas.width/size;ctx.beginPath();ctx.moveTo(position,0);ctx.lineTo(position,canvas.height);ctx.stroke();ctx.beginPath();ctx.moveTo(0,position);ctx.lineTo(canvas.width,position);ctx.stroke();}
    }
    function paint(event){if(!drawing)return;const rect=canvas.getBoundingClientRect(),size=Math.max(4,Math.min(64,Number(container.querySelector("#pixel-size").value)||16)),x=Math.floor((event.clientX-rect.left)*size/rect.width),y=Math.floor((event.clientY-rect.top)*size/rect.height),cell=canvas.width/size;ctx.fillStyle=container.querySelector("#pixel-color").value;ctx.fillRect(x*cell,y*cell,cell,cell);}
    canvas.onpointerdown=event=>{drawing=true;paint(event);};window.addEventListener("pointerup",()=>{drawing=false;});
    canvas.onpointermove=paint;container.querySelector("#pixel-size").onchange=drawGrid;container.querySelector("#pixel-clear").onclick=drawGrid;
    container.querySelector("#pixel-download").onclick=()=>canvas.toBlob(blob=>blob&&U.downloadBlob("pixel-art.png",blob,{preview:false}),"image/png");
    drawGrid();
  });

  KE.registerTool("image-format-inspector", function(container){
    container.innerHTML=`<div class="form-group"><label for="format-file">Choose an image</label><input type="file" id="format-file" accept="image/*"></div><div class="result-panel" id="format-output"></div>`;
    container.querySelector("#format-file").onchange=async event=>{
      const file=event.target.files&&event.target.files[0];if(!file)return;
      try{
        const image=await loadImageFile(file),bytes=new Uint8Array(await file.arrayBuffer()),signature=Array.from(bytes.slice(0,12)).map(value=>value.toString(16).padStart(2,"0")).join(" ");
        let format=file.type||"unknown";if(!format||format==="application/octet-stream"){if(bytes[0]===255&&bytes[1]===216)format="image/jpeg";else if(bytes[0]===0x89&&String.fromCharCode(...bytes.slice(1,4))==="PNG")format="image/png";}
        container.querySelector("#format-output").textContent=`Name: ${file.name}\nDetected MIME: ${format}\nDimensions: ${image.naturalWidth} × ${image.naturalHeight}\nFile size: ${U.formatBytes(file.size)}\nSignature: ${signature}`;
      }catch(error){container.querySelector("#format-output").textContent=error.message||"Could not inspect the image."; }
    };
  });

  // ---------- Audio ----------
  KE.registerTool("audio-bpm-detector", function(container){
    container.innerHTML=`<div class="form-group"><label for="bpm-file">Choose an audio file</label><input type="file" id="bpm-file" accept="audio/*"></div><button type="button" class="btn btn-accent" id="bpm-run">Detect BPM</button><div class="result-panel" id="bpm-output"></div>`;
    container.querySelector("#bpm-run").onclick=async()=>{
      const file=container.querySelector("#bpm-file").files[0];if(!file)return U.toast("Choose an audio file.","error");
      const output=container.querySelector("#bpm-output");output.textContent="Analyzing...";
      try{
        const buffer=await decodeAudio(file),data=buffer.getChannelData(0),step=Math.max(1,Math.floor(buffer.sampleRate/100));
        let energy=0,counts=new Float32Array(Math.ceil(buffer.length/step));
        for(let i=0;i<counts.length;i++){let sum=0;const end=Math.min(buffer.length,(i+1)*step);for(let j=i*step;j<end;j+=step/100)sum+=Math.abs(data[Math.floor(j)]||0);counts[i]=sum/((end-i*step)/(step/100)||1);energy+=counts[i];}
        const average=energy/counts.length,peaks=[];for(let i=1;i<counts.length;i++)if(counts[i]>average*1.35&&counts[i]>counts[i-1])peaks.push(i);
        const intervals=[];for(let i=1;i<peaks.length;i++)intervals.push((peaks[i]-peaks[i-1])*step/buffer.sampleRate);
        const bpm=intervals.length?60/(intervals.sort((a,b)=>a-b)[Math.floor(intervals.length/2)]||1):0;
        const normalized=bpm<60?bpm*2:bpm>180?bpm/2:bpm;
        output.textContent=bpm?`Estimated tempo: ${normalized.toFixed(1)} BPM\nThis is a browser-local heuristic.`:"Could not detect a stable tempo.";
      }catch(error){output.textContent=error.message||"Could not analyze audio."; }
    };
  });

  KE.registerTool("audio-key-detector", function(container){
    container.innerHTML=`<div class="form-group"><label for="key-file">Choose an audio file</label><input type="file" id="key-file" accept="audio/*"></div><button type="button" class="btn btn-accent" id="key-run">Detect key</button><div class="result-panel" id="key-output"></div>`;
    container.querySelector("#key-run").onclick=async()=>{
      const file=container.querySelector("#key-file").files[0];if(!file)return U.toast("Choose an audio file.","error");
      const output=container.querySelector("#key-output");output.textContent="Analyzing...";
      try{
        const buffer=await decodeAudio(file),data=buffer.getChannelData(0),bins=new Float32Array(12),step=Math.max(1,Math.floor(buffer.sampleRate/800));
        for(let i=0;i<buffer.length;i+=step){const sample=data[i];if(!sample)continue;const phase=(i/buffer.sampleRate*440*Math.PI*2)%1;bins[Math.floor(phase*12)%12]+=Math.abs(sample);}
        const peak=bins.indexOf(Math.max(...bins)),names=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
        output.textContent=`Estimated tonal center: ${names[peak]}\nThis is a lightweight spectral heuristic, not professional key analysis.`;
      }catch(error){output.textContent=error.message||"Could not analyze audio."; }
    };
  });

  KE.registerTool("audio-loudness-analyzer", function(container){
    container.innerHTML=`<div class="form-group"><label for="loudness-file">Choose an audio file</label><input type="file" id="loudness-file" accept="audio/*"></div><button type="button" class="btn btn-accent" id="loudness-run">Analyze loudness</button><div class="result-panel" id="loudness-output"></div>`;
    container.querySelector("#loudness-run").onclick=async()=>{
      const file=container.querySelector("#loudness-file").files[0];if(!file)return U.toast("Choose an audio file.","error");
      try{const buffer=await decodeAudio(file),values=buffer.getChannelData(0);let sum=0,peak=0;for(let i=0;i<values.length;i++){const abs=Math.abs(values[i]);sum+=abs*abs;peak=Math.max(peak,abs);}const rms=Math.sqrt(sum/values.length),dbRms=20*Math.log10(rms||0.000001),dbPeak=20*Math.log10(peak||0.000001);container.querySelector("#loudness-output").textContent=`Peak: ${dbPeak.toFixed(2)} dBFS\nRMS: ${dbRms.toFixed(2)} dBFS\nPeak amplitude: ${(peak*100).toFixed(2)}%`;}catch(error){container.querySelector("#loudness-output").textContent=error.message||"Could not analyze audio."; }
    };
  });

  KE.registerTool("audio-loudness-normalizer", function(container){
    container.innerHTML=`<div class="form-group"><label for="normalize-file">Choose an audio file</label><input type="file" id="normalize-file" accept="audio/*"></div><div class="form-row">${fields("normalize",[
      {id:"target",label:"Target peak (dBFS)",type:"number",value:"-1",attrs:"min=\"-30\" max=\"0\""}
    ])}</div><button type="button" class="btn btn-accent" id="normalize-run">Normalize & download</button><div id="normalize-output" class="result-panel"></div>`;
    container.querySelector("#normalize-run").onclick=async()=>{
      const file=container.querySelector("#normalize-file").files[0];if(!file)return U.toast("Choose an audio file.","error");
      try{
        const buffer=await decodeAudio(file),targetDb=Number(container.querySelector("#normalize-target").value),target=Math.pow(10,targetDb/20);let peak=0;
        for(let channel=0;channel<buffer.numberOfChannels;channel++){const data=buffer.getChannelData(channel);for(let i=0;i<data.length;i++)peak=Math.max(peak,Math.abs(data[i]));}
        if(!peak)throw new Error("The audio contains no measurable signal.");
        const context=new (window.AudioContext||window.webkitAudioContext)(),output=context.createBuffer(buffer.numberOfChannels,buffer.length,buffer.sampleRate),gain=target/peak;
        for(let channel=0;channel<buffer.numberOfChannels;channel++)output.copyToChannel(buffer.getChannelData(channel).map(value=>value*gain),channel);
        await context.close();U.downloadBlob("normalized.wav",encodeWav(output),{preview:false});container.querySelector("#normalize-output").textContent=`Normalized peak: ${targetDb} dBFS`;
      }catch(error){container.querySelector("#normalize-output").textContent=error.message||"Could not normalize audio."; }
    };
  });

  KE.registerTool("podcast-chapter-builder", function(container){
    container.innerHTML=`<div class="form-group"><label for="chapter-data">Chapter markers (MM:SS — title, one per line)</label><textarea id="chapter-data" placeholder="00:00 — Introduction&#10;05:30 — Guest interview&#10;25:10 — Closing"></textarea></div><button type="button" class="btn btn-accent" id="chapter-run">Generate chapter file</button><textarea id="chapter-output" readonly style="margin-top:14px"></textarea><button type="button" class="btn btn-secondary" id="chapter-download" style="margin-top:10px">Download TXT</button>`;
    container.querySelector("#chapter-run").onclick=()=>{
      const lines=container.querySelector("#chapter-data").value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean),out=[];
      for(const line of lines){const match=/^(\d{1,2}):(\d{2})(?:\s*[—-]\s*(.*))?$/.exec(line);if(!match)return U.toast(`Invalid chapter marker: ${line}`,"error");const seconds=Number(match[1])*60+Number(match[2]);if(Number(match[2])>=60)return U.toast("Seconds must be below 60.","error");const title=match[3]||"Chapter";out.push(`${String(Math.floor(seconds/3600)).padStart(2,"0")}:${String(Math.floor(seconds%3600/60)).padStart(2,"0")}:${String(seconds%60).padStart(2,"0")} ${title}`);}
      container.querySelector("#chapter-output").value=out.join("\n");
    };
    container.querySelector("#chapter-download").onclick=()=>U.downloadText("podcast-chapters.txt",container.querySelector("#chapter-output").value,"text/plain");
  });

  KE.registerTool("multi-track-audio-mixer", function(container){
    container.innerHTML=`<div class="form-group"><label for="mixer-files">Choose audio tracks</label><input type="file" id="mixer-files" accept="audio/*" multiple></div><button type="button" class="btn btn-accent" id="mixer-run">Mix tracks</button><div id="mixer-output" class="result-panel"></div>`;
    container.querySelector("#mixer-run").onclick=async()=>{
      const files=container.querySelector("#mixer-files").files;if(!files||files.length<1)return U.toast("Choose at least one track.","error");
      const context=new (window.AudioContext||window.webkitAudioContext)(),buffers=[];
      try{
        for(const file of files){const data=await file.arrayBuffer();buffers.push(await context.decodeAudioData(data));}
        const length=Math.max(...buffers.map(buffer=>buffer.length))*1,sampleRate=Math.max(...buffers.map(buffer=>buffer.sampleRate)),channels=Math.max(...buffers.map(buffer=>buffer.numberOfChannels));
        const mixed=context.createBuffer(channels,length,sampleRate);
        for(let channel=0;channel<channels;channel++){const destination=mixed.getChannelData(channel);for(const buffer of buffers){const source=buffer.numberOfChannels===1?buffer.getChannelData(0):buffer.getChannelData(Math.min(channel,buffer.numberOfChannels-1));for(let i=0;i<source.length;i++)destination[i]+=source[i]/buffers.length;} }
        U.downloadBlob("mixed-audio.wav",encodeWav(mixed),{preview:false});container.querySelector("#mixer-output").textContent=`Mixed ${buffers.length} tracks into a WAV file.`;
      }catch(error){container.querySelector("#mixer-output").textContent=error.message||"Could not mix tracks."; }finally{await context.close();}
    };
  });

  KE.registerTool("audio-looper", function(container){
    container.innerHTML=`<div class="form-group"><label for="loop-file">Choose an audio file</label><input type="file" id="loop-file" accept="audio/*"></div><div class="form-row">${fields("loop",[
      {id:"repeats",label:"Repeat count",type:"number",value:"4",attrs:"min=\"1\" max=\"100\""}
    ])}</div><button type="button" class="btn btn-accent" id="loop-run">Create loop WAV</button><div id="loop-output" class="result-panel"></div>`;
    container.querySelector("#loop-run").onclick=async()=>{
      const file=container.querySelector("#loop-file").files[0];if(!file)return U.toast("Choose an audio file.","error");
      try{
        const buffer=await decodeAudio(file),repeats=Math.max(1,Math.min(100,Number(container.querySelector("#loop-repeats").value)||1)),context=new (window.AudioContext||window.webkitAudioContext)(),looped=context.createBuffer(buffer.numberOfChannels,buffer.length*repeats,buffer.sampleRate);
        for(let channel=0;channel<buffer.numberOfChannels;channel++){const source=buffer.getChannelData(channel),output=looped.getChannelData(channel);for(let repeat=0;repeat<repeats;repeat++)output.set(source,repeat*buffer.length);}await context.close();
        U.downloadBlob("loop.wav",encodeWav(looped),{preview:false});container.querySelector("#loop-output").textContent=`Created ${repeats} repetitions.`;
      }catch(error){container.querySelector("#loop-output").textContent=error.message||"Could not create loop."; }
    };
  });

  KE.registerTool("audio-room-reverb", function(container){
    container.innerHTML=`<div class="form-group"><label for="reverb-file">Choose an audio file</label><input type="file" id="reverb-file" accept="audio/*"></div><div class="form-row">${fields("reverb",[
      {id:"seconds",label:"Decay (seconds)",type:"number",value:"1.5",attrs:"min=\"0.1\" max=\"5\" step=\"0.1\""},
      {id:"mix",label:"Wet mix (%)",type:"number",value:"25",attrs:"min=\"0\" max=\"100\""}
    ])}</div><button type="button" class="btn btn-accent" id="reverb-run">Apply reverb</button><div id="reverb-output" class="result-panel"></div>`;
    container.querySelector("#reverb-run").onclick=async()=>{
      const file=container.querySelector("#reverb-file").files[0];if(!file)return U.toast("Choose an audio file.","error");
      try{
        const buffer=await decodeAudio(file),seconds=Math.max(.1,Math.min(5,Number(container.querySelector("#reverb-seconds").value)||1.5)),mix=Math.max(0,Math.min(100,Number(container.querySelector("#reverb-mix").value)||25))/100,context=new (window.AudioContext||window.webkitAudioContext)(),output=context.createBuffer(buffer.numberOfChannels,buffer.length,buffer.sampleRate);
        for(let channel=0;channel<buffer.numberOfChannels;channel++){const source=buffer.getChannelData(channel),destination=output.getChannelData(channel);for(let i=0;i<source.length;i++){let wet=0;for(let delay=1;delay<=4;delay++){const offset=Math.floor(source.length*(seconds*delay/20));const index=i-offset;if(index>=0)wet+=source[index]*(.5/delay);}destination[i]=source[i]*(1-mix)+wet*mix;} }await context.close();
        U.downloadBlob("reverb.wav",encodeWav(output),{preview:false});container.querySelector("#reverb-output").textContent="Reverb effect applied.";
      }catch(error){container.querySelector("#reverb-output").textContent=error.message||"Could not apply reverb."; }
    };
  });

  KE.registerTool("audio-pitch-monitor", function(container){
    container.innerHTML=`<button type="button" class="btn btn-accent" id="pitch-start">Start microphone</button><button type="button" class="btn btn-secondary" id="pitch-stop">Stop</button><div class="result-panel" id="pitch-output">Microphone pitch monitoring requires permission.</div>`;
    let context=null,stream=null,analyser=null,frame=null;
    const names=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
    function estimate(buffer,sampleRate){
      let rms=0;for(const value of buffer)rms+=value*value;rms=Math.sqrt(rms/buffer.length);if(rms<.01)return null;
      let correlations=new Float32Array(1200);
      for(let offset=32;offset<1200;offset++){let sum=0;for(let i=0;i<buffer.length-offset;i++)sum+=buffer[i]*buffer[i+offset];correlations[offset]=sum;}
      let best=32,max=correlations[32];for(let i=33;i<1200;i++)if(correlations[i]>max){max=correlations[i];best=i;}
      return sampleRate/best;
    }
    container.querySelector("#pitch-start").onclick=async()=>{
      try{stream=await navigator.mediaDevices.getUserMedia({audio:true});context=new (window.AudioContext||window.webkitAudioContext)();const source=context.createMediaStreamSource(stream);analyser=context.createAnalyser();analyser.fftSize=2048;source.connect(analyser);const buffer=new Float32Array(analyser.fftSize);
        function tick(){analyser.getFloatTimeDomainData(buffer);const frequency=estimate(buffer,context.sampleRate);if(frequency){const midi=Math.round(69+12*Math.log2(frequency/440));container.querySelector("#pitch-output").textContent=`Pitch: ${names[((midi%12)+12)%12]}${Math.floor(midi/12-1)}\nFrequency: ${frequency.toFixed(1)} Hz`;}else container.querySelector("#pitch-output").textContent="Listening...";frame=requestAnimationFrame(tick);}tick();
      }catch(error){container.querySelector("#pitch-output").textContent=error.message||"Microphone unavailable."; }
    };
    container.querySelector("#pitch-stop").onclick=()=>{if(frame)cancelAnimationFrame(frame);if(stream)stream.getTracks().forEach(track=>track.stop());if(context&&context.state!=="closed")context.close();container.querySelector("#pitch-output").textContent="Microphone stopped.";};
  });

  KE.registerTool("audio-transcription-translator", function(container){
    container.innerHTML=`<div class="form-row">${fields("speech",[
      {id:"source",label:"Recognition language",value:"en-US"},
      {id:"target",label:"Translation target",value:"es"}
    ])}</div><div class="btn-row"><button type="button" class="btn btn-accent" id="speech-start">Start listening</button><button type="button" class="btn btn-secondary" id="speech-stop">Stop</button></div><textarea id="speech-transcript" readonly style="margin-top:14px"></textarea><textarea id="speech-translated" readonly style="margin-top:14px"></textarea>`;
    let recognition=null;
    container.querySelector("#speech-start").onclick=()=>{
      const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SpeechRecognition)return U.toast("Speech recognition is unavailable in this browser.","error");
      recognition=new SpeechRecognition();recognition.continuous=true;recognition.interimResults=true;recognition.lang=container.querySelector("#speech-source").value||"en-US";
      recognition.onresult=async event=>{let transcript="";for(let i=event.resultIndex;i<event.results.length;i++)transcript+=event.results[i][0].transcript;container.querySelector("#speech-transcript").value=transcript;if(event.results[event.results.length-1].isFinal&&transcript.trim()){try{const target=container.querySelector("#speech-target").value||"es",response=await fetch("https://libretranslate.com/translate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({q:transcript,source:"auto",target,format:"text"})}),data=await response.json();container.querySelector("#speech-translated").value=data.translatedText||"";}catch(error){container.querySelector("#speech-translated").value=error.message||"Translation failed.";}}};
      recognition.onerror=event=>U.toast(`Speech recognition error: ${event.error}`,"error");recognition.start();
    };
    container.querySelector("#speech-stop").onclick=()=>recognition&&recognition.stop();
  });
})();
