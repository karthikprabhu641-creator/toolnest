/* Browser-local video tools for ToolNest. */
window.KE = window.KE || {};

(function(){
  const U = KE.Utils;

  function parseSrt(text){
    const time = value => {
      const match = /^(\d{2}):(\d{2}):(\d{2})[,.](\d{3})$/.exec(value.trim());
      if(!match) throw new Error(`Invalid subtitle time: ${value}`);
      const hours = Number(match[1]);
      const minutes = Number(match[2]);
      const seconds = Number(match[3]);
      const milliseconds = Number(match[4]);
      if(hours > 23 || minutes > 59 || seconds > 59 || milliseconds > 999){
        throw new Error(`Invalid subtitle time: ${value}`);
      }
      return hours * 3600 + minutes * 60 + seconds + milliseconds / 1000;
    };
    const cues = String(text).replace(/^\uFEFF/, "").trim().split(/\r?\n\s*\r?\n/).map(block => {
      const lines = block.split(/\r?\n/);
      const index = lines.findIndex(line => line.includes("-->"));
      if(index < 0) return null;
      const parts = lines[index].split("-->");
      if(parts.length !== 2) throw new Error("Subtitle cue has an invalid time range.");
      const start = time(parts[0]);
      const end = time(parts[1].trim().split(/\s+/)[0]);
      const caption = lines.slice(index + 1).join(" ").replace(/<[^>]*>/g, "").trim();
      if(end <= start || !caption) throw new Error("Each subtitle cue needs text and a valid time range.");
      return {start, end, text:caption};
    }).filter(Boolean);
    if(!cues.length) throw new Error("No valid SRT subtitle cues were found.");
    return cues.sort((a,b) => a.start - b.start);
  }

  function quantizeFrame(rgba){
    if(!rgba || typeof rgba.length !== "number" || rgba.length % 4 !== 0){
      throw new Error("GIF frame data must contain complete RGBA pixels.");
    }
    const pixels = new Uint8Array(rgba.length / 4);
    for(let i = 0, p = 0; i < rgba.length; i += 4, p++){
      pixels[p] = (rgba[i] >> 5) << 5 | (rgba[i + 1] >> 5) << 2 | (rgba[i + 2] >> 6);
    }
    return pixels;
  }

  function lzwEncode(pixels){
    if(!pixels.length) throw new Error("Cannot encode an empty GIF frame.");
    let dictionary = new Map(), nextCode = 258, codeSize = 9;
    const output = [];
    let bitBuffer = 0, bitCount = 0;
    const emit = code => {
      bitBuffer |= code << bitCount;
      bitCount += codeSize;
      while(bitCount >= 8){
        output.push(bitBuffer & 255);
        bitBuffer >>>= 8;
        bitCount -= 8;
      }
    };
    const clear = () => {
      dictionary = new Map();
      nextCode = 258;
      codeSize = 9;
    };
    emit(256);
    let prefix = pixels[0];
    for(let index = 1; index < pixels.length; index++){
      const suffix = pixels[index];
      const key = prefix * 256 + suffix;
      if(dictionary.has(key)){
        prefix = dictionary.get(key);
        continue;
      }
      emit(prefix);
      if(nextCode < 4096){
        dictionary.set(key, nextCode++);
        if(nextCode === (1 << codeSize) && codeSize < 12) codeSize++;
      }else{
        emit(256);
        clear();
      }
      prefix = suffix;
    }
    emit(prefix);
    emit(257);
    if(bitCount) output.push(bitBuffer & 255);
    return output;
  }

  function encodeGif(width, height, frames, delay = 10){
    if(!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      width > 65535 || height > 65535 || !Array.isArray(frames) || !frames.length){
      throw new Error("GIF dimensions or frame list are invalid.");
    }
    const bytes = [];
    const ascii = text => { for(let i = 0; i < text.length; i++) bytes.push(text.charCodeAt(i)); };
    const word = value => { bytes.push(value & 255, value >> 8 & 255); };
    const block = data => {
      for(let offset = 0; offset < data.length; offset += 255){
        const part = data.slice(offset, offset + 255);
        bytes.push(part.length, ...part);
      }
      bytes.push(0);
    };
    ascii("GIF89a");
    word(width); word(height);
    bytes.push(0xF7, 0, 0);
    for(let index = 0; index < 256; index++){
      bytes.push(Math.round(((index >> 5) & 7) * 255 / 7));
      bytes.push(Math.round(((index >> 2) & 7) * 255 / 7));
      bytes.push(Math.round((index & 3) * 255 / 3));
    }
    bytes.push(0x21, 0xFF, 0x0B);
    ascii("NETSCAPE2.0");
    bytes.push(3, 1, 0, 0, 0);
    frames.forEach(frame => {
      if(frame.length !== width * height) throw new Error("GIF frame dimensions do not match.");
      bytes.push(0x21, 0xF9, 4, 0);
      word(delay);
      bytes.push(0, 0);
      bytes.push(0x2C);
      word(0); word(0); word(width); word(height);
      bytes.push(0, 8);
      block(lzwEncode(frame));
    });
    bytes.push(0x3B);
    return new Blob([new Uint8Array(bytes)], {type:"image/gif"});
  }

  KE.VideoCore = {parseSrt, quantizeFrame, lzwEncode, encodeGif};
  const V = KE.VideoCore;

  const tools = [
    {id:"video-trim", name:"Video Trimmer", mode:"trim", action:"Trim video"},
    {id:"video-merge", name:"Video Merger", mode:"merge", multi:true, action:"Merge videos"},
    {id:"video-crop", name:"Video Cropper", mode:"crop", action:"Crop video"},
    {id:"video-rotate", name:"Video Rotator", mode:"rotate", action:"Rotate video"},
    {id:"video-speed", name:"Video Speed Changer", mode:"speed", action:"Change speed"},
    {id:"video-subtitles", name:"Add Subtitles", mode:"subtitles", action:"Burn subtitles"},
    {id:"video-music", name:"Add Music to Video", mode:"music", action:"Add music"},
    {id:"video-text", name:"Add Text to Video", mode:"text", action:"Add text"},
    {id:"video-logo", name:"Add Logo to Video", mode:"logo", action:"Add logo"},
    {id:"video-compressor", name:"Video Compressor", mode:"compressor", action:"Compress video"},
    {id:"video-converter", name:"Video Converter", mode:"converter", action:"Convert video"},
    {id:"video-to-gif", name:"Video to GIF", mode:"gif", action:"Create GIF"},
    {id:"video-shorts-resize", name:"Reels / Shorts Resizer", mode:"shorts", action:"Resize to 9:16"},
    {id:"screen-recorder", name:"Screen Recorder", mode:"screen"},
    {id:"video-extract-audio", name:"Extract Audio from Video", mode:"extract", action:"Extract audio"},
    {id:"video-mute", name:"Mute Video", mode:"mute", action:"Mute video"},
    {id:"video-frame-grabber", name:"Video Frame Grabber", mode:"frame", action:"Capture frame"},
  ];

  function field(id, label, value, min, max, step){
    return `<div class="form-group"><label for="${id}">${label}</label><input id="${id}" type="number" value="${value}" min="${min}" max="${max}" step="${step}"></div>`;
  }

  function controlsFor(tool){
    const id = tool.id;
    switch(tool.mode){
      case "trim": return `<div class="form-row">${field(`${id}-start`, "Start (seconds)", "0", "0", "36000", "0.1")}${field(`${id}-end`, "End (seconds)", "30", "0.1", "36000", "0.1")}</div>`;
      case "rotate": return `<div class="form-row"><div class="form-group"><label for="${id}-degrees">Rotation</label><select id="${id}-degrees"><option value="90">90° clockwise</option><option value="180">180°</option><option value="270">90° counter-clockwise</option></select></div></div>`;
      case "speed": return `<div class="form-row">${field(`${id}-rate`, "Playback speed (×)", "1.5", "0.25", "4", "0.05")}</div><p class="helper-text">Changing speed also changes audio pitch.</p>`;
      case "crop": return `<div class="form-row">${field(`${id}-x`, "Left (%)", "10", "0", "90", "1")}${field(`${id}-y`, "Top (%)", "10", "0", "90", "1")}${field(`${id}-width`, "Width (%)", "80", "10", "100", "1")}${field(`${id}-height`, "Height (%)", "80", "10", "100", "1")}</div><p class="helper-text">The selected crop must fit inside the source frame.</p>`;
      case "subtitles": return `<div class="form-group"><label for="${id}-srt">SRT subtitle file (optional)</label><input id="${id}-srt" type="file" accept=".srt,text/plain"></div><div class="form-group"><label for="${id}-caption">Or enter one subtitle line</label><textarea id="${id}-caption" placeholder="Type a subtitle (optional when an SRT file is selected)"></textarea></div><div class="form-row">${field(`${id}-start`, "Subtitle starts (seconds)", "0", "0", "36000", "0.1")}${field(`${id}-end`, "Subtitle ends (seconds)", "10", "0.1", "36000", "0.1")}</div>`;
      case "music": return `<div class="form-row"><div class="form-group"><label for="${id}-music">Music track</label><input id="${id}-music" type="file" accept="audio/*"></div>${field(`${id}-volume`, "Music volume (%)", "35", "0", "200", "1")}</div><p class="helper-text">Music loops to match the video. Original video audio is kept when available.</p>`;
      case "text": return `<div class="form-row"><div class="form-group"><label for="${id}-text">Text overlay</label><input id="${id}-text" type="text" maxlength="120" placeholder="Your text"></div><div class="form-group"><label for="${id}-position">Position</label><select id="${id}-position"><option value="bottom">Bottom</option><option value="top">Top</option><option value="center">Center</option></select></div>${field(`${id}-size`, "Text size (px)", "48", "12", "180", "1")}<div class="form-group"><label for="${id}-color">Text color</label><input id="${id}-color" type="color" value="#ffffff"></div></div>`;
      case "logo": return `<div class="form-row"><div class="form-group"><label for="${id}-logo">Logo image</label><input id="${id}-logo" type="file" accept="image/*"></div><div class="form-group"><label for="${id}-position">Position</label><select id="${id}-position"><option value="bottom-right">Bottom right</option><option value="bottom-left">Bottom left</option><option value="top-right">Top right</option><option value="top-left">Top left</option></select></div>${field(`${id}-width`, "Logo width (%)", "18", "5", "50", "1")}</div>`;
      case "compressor": return `<div class="form-row"><div class="form-group"><label for="${id}-resolution">Maximum resolution</label><select id="${id}-resolution"><option value="original">Keep original</option><option value="1080">1080p</option><option value="720" selected>720p</option><option value="480">480p</option></select></div><div class="form-group"><label for="${id}-bitrate">Video bitrate</label><select id="${id}-bitrate"><option value="1000000">1 Mbps</option><option value="2500000" selected>2.5 Mbps</option><option value="5000000">5 Mbps</option></select></div></div>`;
      case "converter": return `<div class="form-row"><div class="form-group"><label for="${id}-format">Output format</label><select id="${id}-format"><option value="webm">WebM</option><option value="mp4">MP4 (browser-supported)</option></select></div></div><p class="helper-text">Only formats supported by your browser's MediaRecorder are available.</p>`;
      case "shorts": return `<div class="form-row"><div class="form-group"><label for="${id}-resolution">Output quality</label><select id="${id}-resolution"><option value="720">720 × 1280</option><option value="1080">1080 × 1920</option></select></div></div><p class="helper-text">Fills a vertical 9:16 frame by cropping the center of the source.</p>`;
      case "gif": return `<div class="form-row">${field(`${id}-start`, "Start (seconds)", "0", "0", "36000", "0.1")}${field(`${id}-end`, "End (seconds, max 8)", "5", "0.1", "8", "0.1")}</div><p class="helper-text">Creates a 10 fps GIF at 320 px wide. Keep clips short for manageable file sizes.</p>`;
      default: return "";
    }
  }

  function renderFileTool(container, tool){
    const id = tool.id;
    container.innerHTML = `
      <div class="dropzone" id="${id}-drop"><div class="dz-ico">▶</div><div class="dz-title">Drop ${tool.multi ? "video files" : "a video file"} here</div><div class="dz-sub">or Browse · common browser-supported video formats</div><input id="${id}-files" type="file" accept="video/*" ${tool.multi ? "multiple" : ""}></div>
      <div class="file-list" id="${id}-list"></div>
      <video id="${id}-preview" class="video-tool-preview hidden" controls playsinline preload="metadata"></video>
      ${controlsFor(tool)}
      <div class="btn-row"><button type="button" class="btn btn-accent" id="${id}-run">${tool.action}</button>${tool.mode === "frame" ? "" : `<button type="button" class="btn btn-ghost" id="${id}-cancel" disabled>Cancel</button>`}</div>
      <div class="helper-text" id="${id}-status" aria-live="polite"></div><div id="${id}-result"></div>`;
    const drop = container.querySelector(`#${id}-drop`);
    const input = container.querySelector(`#${id}-files`);
    const list = container.querySelector(`#${id}-list`);
    const preview = container.querySelector(`#${id}-preview`);
    const status = container.querySelector(`#${id}-status`);
    const result = container.querySelector(`#${id}-result`);
    const run = container.querySelector(`#${id}-run`);
    const cancelButton = container.querySelector(`#${id}-cancel`);
    let files = [], sourceUrls = [], resultUrls = [], processing = false, cancelled = false;
    let activeRecorder = null, activeVideo = null, activeStreams = [], activeAudioContext = null;
    function clearResultUrls(){
      resultUrls.forEach(url => URL.revokeObjectURL(url));
      resultUrls = [];
    }
    function clearUrls(){
      sourceUrls.forEach(url => URL.revokeObjectURL(url));
      sourceUrls = [];
      clearResultUrls();
    }
    function setFiles(selected){
      files = Array.from(selected || []);
      if(!tool.multi) files = files.slice(0, 1);
      if(files.some(file => !file.type.startsWith("video/") &&
        !/\.(avi|m4v|mkv|mov|mp4|mpeg|mpg|ogv|webm)$/i.test(file.name))){
        files = [];
        U.toast("Choose video files supported by your browser.", "error");
      }
      if(files.some(file => file.size > 500 * 1024 * 1024)){
        files = [];
        U.toast("Each video file must be smaller than 500 MB.", "error");
      }
      clearUrls();
      list.replaceChildren();
      files.forEach(file => {
        const row = U.el("div", {class:"file-item"});
        row.append(U.el("span", {class:"fi-ico"}, "▶"),
          U.el("span", {class:"fi-name"}, file.name),
          U.el("span", {class:"fi-size"}, U.formatBytes(file.size)));
        list.appendChild(row);
      });
      preview.classList.toggle("hidden", !files.length);
      if(files.length){
        const url = URL.createObjectURL(files[0]);
        sourceUrls.push(url);
        preview.src = url;
      }else{
        preview.removeAttribute("src");
      }
      result.replaceChildren();
      status.textContent = "";
    }
    input.addEventListener("change", () => setFiles(input.files));
    drop.addEventListener("click", event => { if(event.target !== input) input.click(); });
    ["dragover","dragleave","drop"].forEach(event => drop.addEventListener(event, e => e.preventDefault()));
    drop.addEventListener("dragover", () => drop.classList.add("drag-over"));
    drop.addEventListener("dragleave", () => drop.classList.remove("drag-over"));
    drop.addEventListener("drop", event => {
      drop.classList.remove("drag-over");
      if(!processing && event.dataTransfer && event.dataTransfer.files.length) setFiles(event.dataTransfer.files);
    });
    preview.addEventListener("loadedmetadata", () => updateDurationControls(preview, tool, container));

    async function readSettings(){
      const number = suffix => {
        const inputElement = container.querySelector(`#${id}-${suffix}`);
        const value = Number(inputElement && inputElement.value);
        if(!Number.isFinite(value)) throw new Error("Enter valid numeric settings.");
        return value;
      };
      const settings = {number};
      if(tool.mode === "subtitles"){
        const srt = container.querySelector(`#${id}-srt`).files[0];
        const caption = container.querySelector(`#${id}-caption`).value.trim();
        if(srt) settings.cues = V.parseSrt(await U.readFileAsText(srt));
        else if(caption){
          const start = number("start"), end = number("end");
          if(end <= start) throw new Error("Subtitle end time must be after its start time.");
          settings.cues = [{start, end, text:caption}];
        }else throw new Error("Choose an SRT file or enter a subtitle line.");
      }
      if(tool.mode === "music"){
        const file = container.querySelector(`#${id}-music`).files[0];
        if(!file) throw new Error("Choose a music track.");
        settings.musicFile = file;
        settings.musicVolume = number("volume") / 100;
      }
      if(tool.mode === "text"){
        settings.text = container.querySelector(`#${id}-text`).value.trim();
        if(!settings.text) throw new Error("Enter text to place on the video.");
      }
      if(tool.mode === "logo"){
        const file = container.querySelector(`#${id}-logo`).files[0];
        if(!file) throw new Error("Choose a logo image.");
        settings.logo = await U.loadImage(await U.readFileAsDataURL(file));
      }
      if(tool.mode === "crop"){
        settings.crop = {x:number("x"), y:number("y"), width:number("width"), height:number("height")};
        if(settings.crop.x < 0 || settings.crop.y < 0 || settings.crop.width <= 0 ||
          settings.crop.height <= 0 || settings.crop.x + settings.crop.width > 100 ||
          settings.crop.y + settings.crop.height > 100){
          throw new Error("The crop area must fit inside the source frame.");
        }
      }
      if(tool.mode === "trim" || tool.mode === "gif"){
        settings.start = number("start");
        settings.end = number("end");
      }
      if(tool.mode === "rotate") settings.degrees = number("degrees");
      if(tool.mode === "speed"){
        settings.rate = number("rate");
        if(settings.rate < 0.25 || settings.rate > 4) throw new Error("Playback speed must be between 0.25× and 4×.");
      }
      if(tool.mode === "text"){
        settings.position = container.querySelector(`#${id}-position`).value;
        settings.fontSize = number("size");
        settings.color = container.querySelector(`#${id}-color`).value;
      }
      if(tool.mode === "logo"){
        settings.position = container.querySelector(`#${id}-position`).value;
        settings.logoWidth = number("width");
      }
      if(tool.mode === "compressor"){
        settings.resolution = container.querySelector(`#${id}-resolution`).value;
        settings.bitrate = Number(container.querySelector(`#${id}-bitrate`).value);
      }
      if(tool.mode === "converter") settings.format = container.querySelector(`#${id}-format`).value;
      if(tool.mode === "shorts") settings.resolution = Number(container.querySelector(`#${id}-resolution`).value);
      if(tool.mode === "gif" && settings.end - settings.start > 8) throw new Error("Choose a GIF clip no longer than 8 seconds.");
      return settings;
    }

    run.addEventListener("click", async () => {
      if(processing) return;
      if(!files.length){ U.toast("Choose a video file first.", "error"); return; }
      if(tool.multi && files.length < 2){ U.toast("Choose at least two video files.", "error"); return; }
      processing = true;
      cancelled = false;
      run.disabled = true;
      input.disabled = true;
      if(cancelButton) cancelButton.disabled = false;
      clearResultUrls();
      result.replaceChildren();
      try{
        const settings = await readSettings();
        if(tool.mode === "frame"){
          await captureFrame(preview, settings, result, resultUrls, status);
        }else if(tool.mode === "gif"){
          const blob = await createGif(files[0], settings, status, () => cancelled, video => { activeVideo = video; });
          if(!cancelled) showOutput(result, [blob], ["video.gif"], resultUrls, true);
        }else{
          const blob = await recordVideo(files, tool, settings, status, {
            setRecorder(recorder){ activeRecorder = recorder; },
            setVideo(video){ activeVideo = video; },
            setStreams(streams){ activeStreams = streams; },
            setAudioContext(context){ activeAudioContext = context; },
            isCancelled(){ return cancelled; },
          });
          if(!cancelled){
            const extension = fileExtension(blob.type, tool.mode === "extract" ? "webm" : "webm");
            const name = tool.mode === "extract" ? `extracted-audio.${extension}` : `processed-video.${extension}`;
            showOutput(result, [blob], [name], resultUrls, tool.mode !== "extract");
          }
        }
      }catch(error){
        if(!cancelled){
          status.textContent = error.message || "Could not process this video.";
          U.toast(status.textContent, "error");
        }
      }finally{
        processing = false;
        run.disabled = false;
        input.disabled = false;
        if(cancelButton) cancelButton.disabled = true;
        if(activeVideo) releaseVideoUrls(activeVideo);
        stopStreams(activeStreams);
        activeStreams = [];
        await closeAudioContext(activeAudioContext);
        activeAudioContext = null;
        activeRecorder = null;
        activeVideo = null;
      }
    });

    if(cancelButton) cancelButton.addEventListener("click", () => {
      cancelled = true;
      if(activeVideo) activeVideo.pause();
      if(activeRecorder && activeRecorder.state !== "inactive") activeRecorder.stop();
      status.textContent = "Cancelling…";
    });
    container._cleanup = () => {
      cancelled = true;
      if(activeVideo) activeVideo.pause();
      if(activeRecorder && activeRecorder.state !== "inactive") activeRecorder.stop();
      stopStreams(activeStreams);
      activeStreams = [];
      void closeAudioContext(activeAudioContext);
      activeAudioContext = null;
      if(activeVideo) releaseVideoUrls(activeVideo);
      preview.pause();
      preview.removeAttribute("src");
      clearUrls();
    };
  }

  function updateDurationControls(video, tool, container){
    if(!Number.isFinite(video.duration) || !video.duration) return;
    const end = container.querySelector(`#${tool.id}-end`);
    if(end){
      const maximum = tool.mode === "gif" ? Math.min(video.duration, 8) : video.duration;
      end.max = String(maximum);
      if(Number(end.value) === 30 || Number(end.value) === 5){
        end.value = String(Math.min(maximum, tool.mode === "gif" ? 5 : video.duration));
      }
    }
    const start = container.querySelector(`#${tool.id}-start`);
    if(start) start.max = String(video.duration);
  }

  async function loadVideo(video, file){
    const url = URL.createObjectURL(file);
    if(!video._sourceUrls) video._sourceUrls = [];
    video._sourceUrls.push(url);
    video.src = url;
    video.load();
    await new Promise((resolve, reject) => {
      if(video.readyState >= 1) return resolve();
      video.addEventListener("loadedmetadata", resolve, {once:true});
      video.addEventListener("error", () => reject(new Error("This browser could not decode the selected video.")), {once:true});
    });
    if(!video.videoWidth || !video.videoHeight || !Number.isFinite(video.duration)){
      throw new Error("The selected video has no readable picture or duration.");
    }
    return video.duration;
  }

  function releaseVideoUrls(video){
    if(!video || !video._sourceUrls) return;
    video._sourceUrls.forEach(url => URL.revokeObjectURL(url));
    video._sourceUrls = [];
  }

  function stopStreams(streams){
    streams.forEach(stream => stream.getTracks().forEach(track => track.stop()));
  }

  async function closeAudioContext(context){
    if(!context || context.state === "closed") return;
    try{
      await context.close();
    }catch(error){
      U.toast(error.message || "Could not release the audio processing context.", "error");
    }
  }

  function canvasSize(video, mode, settings){
    const originalWidth = video.videoWidth, originalHeight = video.videoHeight;
    if(mode === "shorts"){
      const width = settings.resolution;
      return {width, height:Math.round(width * 16 / 9)};
    }
    if(mode === "crop"){
      return {
        width:Math.max(2, Math.round(originalWidth * settings.crop.width / 100)),
        height:Math.max(2, Math.round(originalHeight * settings.crop.height / 100)),
      };
    }
    let width = originalWidth, height = originalHeight;
    if(mode === "rotate" && settings.degrees % 180) [width, height] = [height, width];
    if(mode === "compressor" && settings.resolution !== "original"){
      const max = Number(settings.resolution) * (width >= height ? 16 / 9 : 1);
      const scale = Math.min(1, max / Math.max(width, height));
      width *= scale; height *= scale;
    }else{
      const scale = Math.min(1, 1920 / Math.max(width, height));
      width *= scale; height *= scale;
    }
    return {width:Math.max(2, Math.round(width / 2) * 2), height:Math.max(2, Math.round(height / 2) * 2)};
  }

  function drawVideoFrame(ctx, canvas, video, mode, settings, currentTime){
    const width = canvas.width, height = canvas.height;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, height);
    if(mode === "crop"){
      const crop = settings.crop;
      const sx = video.videoWidth * crop.x / 100;
      const sy = video.videoHeight * crop.y / 100;
      const sw = video.videoWidth * crop.width / 100;
      const sh = video.videoHeight * crop.height / 100;
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);
    }else if(mode === "rotate"){
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.rotate(settings.degrees * Math.PI / 180);
      const boxWidth = settings.degrees % 180 ? height : width;
      const boxHeight = settings.degrees % 180 ? width : height;
      const scale = Math.min(boxWidth / video.videoWidth, boxHeight / video.videoHeight);
      ctx.drawImage(video, -video.videoWidth * scale / 2, -video.videoHeight * scale / 2,
        video.videoWidth * scale, video.videoHeight * scale);
      ctx.restore();
    }else if(mode === "shorts"){
      const targetRatio = width / height;
      const sourceRatio = video.videoWidth / video.videoHeight;
      let sx = 0, sy = 0, sw = video.videoWidth, sh = video.videoHeight;
      if(sourceRatio > targetRatio){
        sw = video.videoHeight * targetRatio;
        sx = (video.videoWidth - sw) / 2;
      }else{
        sh = video.videoWidth / targetRatio;
        sy = (video.videoHeight - sh) / 2;
      }
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);
    }else{
      const scale = Math.min(width / video.videoWidth, height / video.videoHeight);
      const drawWidth = video.videoWidth * scale, drawHeight = video.videoHeight * scale;
      ctx.drawImage(video, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
    }
    if(mode === "text" && settings.text){
      ctx.save();
      ctx.font = `700 ${Math.round(settings.fontSize * width / Math.max(video.videoWidth, 1))}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = settings.color;
      ctx.shadowColor = "rgba(0,0,0,.8)";
      ctx.shadowBlur = 4;
      const y = settings.position === "top" ? height * 0.12
        : settings.position === "center" ? height / 2 : height * 0.88;
      ctx.fillText(settings.text, width / 2, y, width * 0.9);
      ctx.restore();
    }
    if(mode === "subtitles" && settings.cues){
      const cue = settings.cues.find(item => currentTime >= item.start && currentTime <= item.end);
      if(cue){
        ctx.save();
        const fontSize = Math.max(18, Math.round(width * 0.04));
        ctx.font = `600 ${fontSize}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "white";
        const lines = wrapText(ctx, cue.text, width * 0.86);
        const lineHeight = fontSize * 1.25;
        const panelHeight = lines.length * lineHeight + 20;
        const top = height - panelHeight - height * 0.06;
        ctx.fillStyle = "rgba(0,0,0,.68)";
        ctx.fillRect(width * 0.05, top, width * 0.9, panelHeight);
        ctx.fillStyle = "white";
        lines.forEach((line, index) => ctx.fillText(line, width / 2, top + 10 + lineHeight * (index + 0.5)));
        ctx.restore();
      }
    }
    if(mode === "logo" && settings.logo){
      const logoWidth = width * settings.logoWidth / 100;
      const logoHeight = logoWidth * settings.logo.naturalHeight / settings.logo.naturalWidth;
      const margin = width * 0.035;
      const x = settings.position.endsWith("right") ? width - logoWidth - margin : margin;
      const y = settings.position.startsWith("top") ? margin : height - logoHeight - margin;
      ctx.drawImage(settings.logo, x, y, logoWidth, logoHeight);
    }
  }

  function wrapText(ctx, text, maxWidth){
    const words = text.split(/\s+/);
    const lines = [];
    let line = "";
    words.forEach(word => {
      const next = line ? `${line} ${word}` : word;
      if(line && ctx.measureText(next).width > maxWidth){
        lines.push(line);
        line = word;
      }else line = next;
    });
    if(line) lines.push(line);
    return lines.slice(0, 3);
  }

  function getMime(mode, format){
    if(typeof MediaRecorder === "undefined") throw new Error("Video recording is not supported in this browser.");
    const audioOnly = mode === "extract";
    const candidates = audioOnly
      ? ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"]
      : format === "mp4" ? ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4"]
        : ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    if(typeof MediaRecorder.isTypeSupported !== "function"){
      if(format === "mp4") throw new Error("This browser cannot confirm MP4 recording support. Choose WebM instead.");
      return candidates[candidates.length - 1];
    }
    const supported = candidates.find(mime => MediaRecorder.isTypeSupported(mime));
    if(!supported) throw new Error(`This browser cannot record ${format === "mp4" ? "MP4" : audioOnly ? "audio" : "WebM"} output.`);
    return supported;
  }

  async function recordVideo(files, tool, settings, status, hooks){
    const video = document.createElement("video");
    video.playsInline = true;
    video.preload = "auto";
    video.crossOrigin = "anonymous";
    hooks.setVideo(video);
    const firstDuration = await loadVideo(video, files[0]);
    let start = tool.mode === "trim" ? settings.start : 0;
    let end = tool.mode === "trim" ? settings.end : firstDuration;
    if(tool.mode === "trim" && (start < 0 || end <= start || end > firstDuration)){
      throw new Error(`Choose a valid trim range within 0–${firstDuration.toFixed(2)} seconds.`);
    }
    const canvas = document.createElement("canvas");
    const size = canvasSize(video, tool.mode, settings);
    canvas.width = size.width; canvas.height = size.height;
    const ctx = canvas.getContext("2d", {alpha:false});
    if(!ctx) throw new Error("Canvas video processing is unavailable.");
    const canvasStream = tool.mode === "extract" ? null : canvas.captureStream(30);
    if(canvasStream) hooks.setStreams([canvasStream]);
    let sourceStream = null;
    if(tool.mode !== "mute"){
      const capture = video.captureStream || video.mozCaptureStream;
      if(!capture) throw new Error("This browser cannot capture video audio for editing.");
      sourceStream = capture.call(video);
      hooks.setStreams([...(canvasStream ? [canvasStream] : []), sourceStream]);
    }
    let audioTracks = sourceStream ? sourceStream.getAudioTracks() : [];
    let outputAudioTracks = audioTracks;
    let audioContext = null, musicSource = null;
    if(tool.mode === "music"){
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if(!AudioContext) throw new Error("Audio mixing is not supported in this browser.");
      audioContext = new AudioContext();
      hooks.setAudioContext(audioContext);
      await audioContext.resume();
      const destination = audioContext.createMediaStreamDestination();
      if(audioTracks.length){
        audioContext.createMediaStreamSource(new MediaStream(audioTracks)).connect(destination);
      }
      const musicBuffer = await audioContext.decodeAudioData(await settings.musicFile.arrayBuffer());
      musicSource = audioContext.createBufferSource();
      musicSource.buffer = musicBuffer;
      musicSource.loop = true;
      const gain = audioContext.createGain();
      gain.gain.value = Math.max(0, Math.min(2, settings.musicVolume));
      musicSource.connect(gain).connect(destination);
      outputAudioTracks = destination.stream.getAudioTracks();
      hooks.setStreams([...(canvasStream ? [canvasStream] : []), destination.stream, ...(sourceStream ? [sourceStream] : [])]);
    }
    if(tool.mode === "extract" && !audioTracks.length){
      throw new Error("This video does not expose an audio track to extract.");
    }
    const mime = getMime(tool.mode, settings.format);
    const bitrate = tool.mode === "compressor" ? settings.bitrate : 5000000;
    const tracks = tool.mode === "extract" ? outputAudioTracks
      : [...canvasStream.getVideoTracks(), ...(tool.mode === "mute" ? [] : outputAudioTracks)];
    const stream = new MediaStream(tracks);
    hooks.setStreams([...(canvasStream ? [canvasStream] : []), ...(sourceStream ? [sourceStream] : []), stream]);
    const options = tool.mode === "extract"
      ? {mimeType:mime, audioBitsPerSecond:128000}
      : {mimeType:mime, videoBitsPerSecond:bitrate, audioBitsPerSecond:160000};
    let recorder;
    try{
      recorder = new MediaRecorder(stream, options);
    }catch(error){
      throw new Error(error.message || "This browser cannot create the requested recording.");
    }
    hooks.setRecorder(recorder);
    const chunks = [];
    const recorded = new Promise((resolve, reject) => {
      recorder.addEventListener("dataavailable", event => { if(event.data.size) chunks.push(event.data); });
      recorder.addEventListener("error", event => reject(event.error || new Error("Video encoding failed.")), {once:true});
      recorder.addEventListener("stop", () => resolve(new Blob(chunks, {type:recorder.mimeType || mime})), {once:true});
    });
    recorder.start(250);
    try{
      if(musicSource) musicSource.start();
      for(let index = 0; index < files.length; index++){
        if(hooks.isCancelled()) break;
        const duration = index === 0 ? firstDuration : await loadVideo(video, files[index]);
        const clipStart = index === 0 && tool.mode === "trim" ? settings.start : 0;
        const clipEnd = index === 0 && tool.mode === "trim" ? settings.end : duration;
        if(clipEnd > duration || clipEnd <= clipStart){
          throw new Error(`The requested trim end must be within ${duration.toFixed(2)} seconds.`);
        }
        video.playbackRate = tool.mode === "speed" ? settings.rate : 1;
        video.currentTime = clipStart;
        await waitForSeek(video, clipStart);
        status.textContent = `Processing clip ${index + 1} of ${files.length}…`;
        await playAndDraw(video, canvas, ctx, tool, settings, clipEnd, hooks.isCancelled);
      }
      if(musicSource) musicSource.stop();
      if(recorder.state !== "inactive") recorder.stop();
      const blob = await recorded;
      if(hooks.isCancelled()) throw new Error("Processing cancelled.");
      status.textContent = `Finished · ${U.formatBytes(blob.size)} · ${blob.type}.`;
      return blob;
    }catch(error){
      if(musicSource){
        try{ musicSource.stop(); }catch(_){}
      }
      if(recorder.state !== "inactive") recorder.stop();
      await recorded.catch(() => {});
      throw error;
    }
  }

  function waitForSeek(video, target = video.currentTime){
    return new Promise((resolve, reject) => {
      if(video.readyState >= 2 && !video.seeking && Math.abs(video.currentTime - target) < 0.01) return resolve();
      const timer = setTimeout(() => reject(new Error("The browser could not seek to that video time.")), 5000);
      video.addEventListener("seeked", () => { clearTimeout(timer); resolve(); }, {once:true});
      video.addEventListener("error", () => { clearTimeout(timer); reject(new Error("The browser could not decode this video.")); }, {once:true});
    });
  }

  function playAndDraw(video, canvas, ctx, tool, settings, endTime, isCancelled){
    return new Promise((resolve, reject) => {
      let frame = 0, finished = false;
      const finish = error => {
        if(finished) return;
        finished = true;
        cancelAnimationFrame(frame);
        video.pause();
        if(error) reject(error); else resolve();
      };
      const tick = () => {
        if(isCancelled()) return finish(new Error("Processing cancelled."));
        if(video.readyState >= 2) drawVideoFrame(ctx, canvas, video, tool.mode, settings, video.currentTime);
        if(video.currentTime >= endTime - 0.025 || video.ended) return finish();
        frame = requestAnimationFrame(tick);
      };
      video.addEventListener("error", () => finish(new Error("The browser could not decode this video.")), {once:true});
      video.play().then(tick).catch(error => finish(new Error(error.message || "The browser blocked video playback.")));
    });
  }

  async function captureFrame(video, settings, result, urls, status){
    if(!video.videoWidth) throw new Error("Wait for the video preview to load, then capture a frame.");
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    if(!blob) throw new Error("Could not export this frame as PNG.");
    status.textContent = `Captured frame at ${video.currentTime.toFixed(2)} seconds · ${U.formatBytes(blob.size)}.`;
    showOutput(result, [blob], ["video-frame.png"], urls, false);
  }

  async function createGif(file, settings, status, isCancelled, setVideo){
    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = true;
    setVideo(video);
    const duration = await loadVideo(video, file);
    const start = settings.start, end = settings.end;
    if(start < 0 || end <= start || end > duration) throw new Error(`Choose a range within 0–${duration.toFixed(2)} seconds.`);
    const width = 320;
    const height = Math.max(1, Math.round(width * video.videoHeight / video.videoWidth));
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d", {willReadFrequently:true});
    const frames = [];
    const frameCount = Math.ceil((end - start) * 10);
    for(let index = 0; index < frameCount; index++){
      if(isCancelled()) throw new Error("Processing cancelled.");
      const time = Math.min(end - 0.001, start + index / 10);
      video.currentTime = time;
      await waitForSeek(video, time);
      ctx.drawImage(video, 0, 0, width, height);
      frames.push(V.quantizeFrame(ctx.getImageData(0, 0, width, height).data));
      status.textContent = `Creating GIF · frame ${index + 1} of ${frameCount}…`;
    }
    const blob = V.encodeGif(width, height, frames, 10);
    status.textContent = `GIF created · ${frames.length} frames · ${U.formatBytes(blob.size)}.`;
    return blob;
  }

  function renderFrameTool(container, tool){
    renderFileTool(container, tool);
    const run = container.querySelector(`#${tool.id}-run`);
    run.textContent = "Capture current frame";
  }

  function renderScreenRecorder(container){
    const id = "screen-recorder";
    container.innerHTML = `
      <div class="btn-row"><button type="button" class="btn btn-accent" id="${id}-start">Start screen recording</button><button type="button" class="btn btn-secondary" id="${id}-stop" disabled>Stop recording</button></div>
      <div class="helper-text" id="${id}-status" aria-live="polite"></div><div id="${id}-result"></div>`;
    const start = container.querySelector(`#${id}-start`), stop = container.querySelector(`#${id}-stop`);
    const status = container.querySelector(`#${id}-status`), result = container.querySelector(`#${id}-result`);
    let stream = null, recorder = null, resultUrls = [];
    start.addEventListener("click", async () => {
      if(!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia){
        U.toast("Screen recording requires a supported browser and a secure connection.", "error");
        return;
      }
      try{
        stream = await navigator.mediaDevices.getDisplayMedia({video:true, audio:true});
        resultUrls.forEach(url => URL.revokeObjectURL(url));
        resultUrls = [];
        const mime = getMime("screen");
        recorder = new MediaRecorder(stream, {mimeType:mime, videoBitsPerSecond:4000000});
        const chunks = [];
        recorder.addEventListener("dataavailable", event => { if(event.data.size) chunks.push(event.data); });
        recorder.addEventListener("stop", () => {
          const blob = new Blob(chunks, {type:recorder.mimeType || mime});
          showOutput(result, [blob], [`screen-recording.${fileExtension(blob.type, "webm")}`], resultUrls, true);
          status.textContent = `Recording complete · ${U.formatBytes(blob.size)} · ${blob.type}.`;
          if(stream) stream.getTracks().forEach(track => track.stop());
          stream = null;
          start.disabled = false;
          stop.disabled = true;
        }, {once:true});
        recorder.start(250);
        start.disabled = true;
        stop.disabled = false;
        status.textContent = "Recording screen…";
        stream.getVideoTracks()[0].addEventListener("ended", () => {
          if(recorder && recorder.state !== "inactive") recorder.stop();
        }, {once:true});
      }catch(error){
        if(stream) stream.getTracks().forEach(track => track.stop());
        stream = null;
        status.textContent = error.message || "Could not start screen recording.";
        U.toast(status.textContent, "error");
      }
    });
    stop.addEventListener("click", () => {
      if(recorder && recorder.state !== "inactive") recorder.stop();
    });
    container._cleanup = () => {
      if(recorder && recorder.state !== "inactive") recorder.stop();
      if(stream) stream.getTracks().forEach(track => track.stop());
      resultUrls.forEach(url => URL.revokeObjectURL(url));
    };
  }

  function fileExtension(mime, fallback){
    if(mime.includes("mp4")) return "mp4";
    if(mime.includes("ogg")) return "ogg";
    if(mime.includes("gif")) return "gif";
    if(mime.includes("png")) return "png";
    if(mime.includes("webm")) return "webm";
    return fallback;
  }

  function showOutput(result, blobs, names, urls, videoOutput){
    result.replaceChildren();
    blobs.forEach((blob, index) => {
      const url = URL.createObjectURL(blob);
      if(urls) urls.push(url);
      const panel = U.el("div", {class:"result-panel"});
      panel.appendChild(U.el("div", {class:"result-row"}, [
        U.el("span", {class:"rlabel"}, names[index]),
        U.el("span", {class:"rval"}, U.formatBytes(blob.size)),
      ]));
      const previewKind = U.mediaPreviewKind(names[index], blob);
      const player = previewKind === "image"
        ? U.el("img", {alt:`Preview of ${names[index]}`, style:"display:block;width:100%;max-height:420px;object-fit:contain;margin-top:12px;"})
        : previewKind === "video" || videoOutput
          ? U.el("video", {controls:"", playsinline:"", style:"width:100%;max-height:420px;margin-top:12px;"})
          : U.el("audio", {controls:"", style:"width:100%;margin-top:12px;"});
      player.src = url;
      const download = U.el("button", {type:"button", class:"btn btn-secondary", style:"margin-top:10px;"}, "Download");
      download.addEventListener("click", () => U.downloadBlob(names[index], blob, {preview:false}));
      panel.append(player, download);
      result.appendChild(panel);
    });
  }

  tools.forEach(tool => KE.registerTool(tool.id, container => {
    if(tool.mode === "screen") renderScreenRecorder(container);
    else if(tool.mode === "frame") renderFrameTool(container, tool);
    else renderFileTool(container, tool);
  }));
})();
