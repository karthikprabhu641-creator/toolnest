/* Browser-local audio tools for ToolNest. */
window.KE = window.KE || {};

(function(){
  const U = KE.Utils;

  function makeBuffer(channels, sampleRate){
    if(!Number.isFinite(sampleRate) || sampleRate <= 0 || sampleRate > 192000){
      throw new Error("Sample rate must be positive and no greater than 192,000 Hz.");
    }
    const data = channels.map(channel => channel instanceof Float32Array ? channel : Float32Array.from(channel));
    const length = data.length ? data[0].length : 0;
    if(!data.length || !length || data.some(channel => channel.length !== length)){
      throw new Error("Audio data must contain equally sized, non-empty channels.");
    }
    return {
      sampleRate,
      length,
      duration:length / sampleRate,
      numberOfChannels:data.length,
      getChannelData(index){ return data[index]; },
    };
  }

  function sliceBuffer(buffer, startSeconds, endSeconds){
    if(!Number.isFinite(startSeconds) || !Number.isFinite(endSeconds) || startSeconds < 0 ||
      endSeconds > buffer.duration || endSeconds <= startSeconds){
      throw new Error(`Choose a time range between 0 and ${buffer.duration.toFixed(2)} seconds.`);
    }
    const start = Math.floor(startSeconds * buffer.sampleRate);
    const end = Math.min(buffer.length, Math.ceil(endSeconds * buffer.sampleRate));
    return makeBuffer(Array.from({length:buffer.numberOfChannels}, (_, channel) =>
      buffer.getChannelData(channel).slice(start, end)), buffer.sampleRate);
  }

  function reverseBuffer(buffer){
    return makeBuffer(Array.from({length:buffer.numberOfChannels}, (_, channel) =>
      Float32Array.from(buffer.getChannelData(channel)).reverse()), buffer.sampleRate);
  }

  function resampleBuffer(buffer, sampleRate, channelCount){
    if(!Number.isFinite(sampleRate) || sampleRate <= 0 || sampleRate > 192000){
      throw new Error("Sample rate must be positive and no greater than 192,000 Hz.");
    }
    const frames = Math.max(1, Math.round(buffer.duration * sampleRate));
    const output = Array.from({length:channelCount}, () => new Float32Array(frames));
    for(let channel = 0; channel < channelCount; channel++){
      for(let frame = 0; frame < frames; frame++){
        const position = frame * buffer.sampleRate / sampleRate;
        const leftIndex = Math.min(Math.floor(position), buffer.length - 1);
        const rightIndex = Math.min(leftIndex + 1, buffer.length - 1);
        const fraction = position - leftIndex;
        let left, right;
        if(buffer.numberOfChannels === 1){
          left = right = buffer.getChannelData(0);
        }else if(channelCount === 1){
          left = buffer.getChannelData(0);
          right = buffer.getChannelData(1);
        }else{
          left = buffer.getChannelData(Math.min(channel, buffer.numberOfChannels - 1));
          right = left;
        }
        const first = buffer.numberOfChannels > 1 && channelCount === 1
          ? (left[leftIndex] + right[leftIndex]) / 2 : left[leftIndex];
        const second = buffer.numberOfChannels > 1 && channelCount === 1
          ? (left[rightIndex] + right[rightIndex]) / 2 : right[rightIndex];
        output[channel][frame] = first + (second - first) * fraction;
      }
    }
    return makeBuffer(output, sampleRate);
  }

  function changeRate(buffer, rate){
    if(!Number.isFinite(rate) || rate < 0.25 || rate > 4){
      throw new Error("Playback rate must be between 0.25× and 4×.");
    }
    const frames = Math.max(1, Math.ceil(buffer.length / rate));
    return makeBuffer(Array.from({length:buffer.numberOfChannels}, (_, channel) => {
      const source = buffer.getChannelData(channel);
      const output = new Float32Array(frames);
      for(let frame = 0; frame < frames; frame++){
        const position = Math.min(frame * rate, buffer.length - 1);
        const left = Math.floor(position);
        const right = Math.min(left + 1, buffer.length - 1);
        output[frame] = source[left] + (source[right] - source[left]) * (position - left);
      }
      return output;
    }), buffer.sampleRate);
  }

  function mergeBuffers(buffers){
    if(buffers.length < 2) throw new Error("Choose at least two audio files to merge.");
    const sampleRate = Math.max(...buffers.map(buffer => buffer.sampleRate));
    const channelCount = Math.max(...buffers.map(buffer => buffer.numberOfChannels));
    const converted = buffers.map(buffer => resampleBuffer(buffer, sampleRate, channelCount));
    const length = converted.reduce((total, buffer) => total + buffer.length, 0);
    const output = Array.from({length:channelCount}, () => new Float32Array(length));
    let offset = 0;
    converted.forEach(buffer => {
      for(let channel = 0; channel < channelCount; channel++){
        output[channel].set(buffer.getChannelData(channel), offset);
      }
      offset += buffer.length;
    });
    return makeBuffer(output, sampleRate);
  }

  function applyFade(buffer, fadeInSeconds, fadeOutSeconds){
    if(fadeInSeconds < 0 || fadeOutSeconds < 0 ||
      fadeInSeconds + fadeOutSeconds > buffer.duration){
      throw new Error("Fade durations must be non-negative and fit inside the audio.");
    }
    return makeBuffer(Array.from({length:buffer.numberOfChannels}, (_, channel) => {
      const output = Float32Array.from(buffer.getChannelData(channel));
      for(let frame = 0; frame < output.length; frame++){
        const time = frame / buffer.sampleRate;
        let gain = 1;
        if(fadeInSeconds > 0) gain = Math.min(gain, time / fadeInSeconds);
        if(fadeOutSeconds > 0) gain = Math.min(gain, (buffer.duration - time) / fadeOutSeconds);
        output[frame] *= Math.max(0, Math.min(1, gain));
      }
      return output;
    }), buffer.sampleRate);
  }

  function applyGain(buffer, gain){
    if(!Number.isFinite(gain) || gain < 0 || gain > 4){
      throw new Error("Volume must be between 0% and 400%.");
    }
    return makeBuffer(Array.from({length:buffer.numberOfChannels}, (_, channel) => {
      const output = Float32Array.from(buffer.getChannelData(channel));
      for(let frame = 0; frame < output.length; frame++) output[frame] *= gain;
      return output;
    }), buffer.sampleRate);
  }

  function noiseGate(buffer, thresholdDb){
    if(!Number.isFinite(thresholdDb) || thresholdDb < -90 || thresholdDb > 0){
      throw new Error("Noise gate threshold must be between -90 and 0 dBFS.");
    }
    const threshold = Math.pow(10, thresholdDb / 20);
    const windowSize = Math.max(1, Math.round(buffer.sampleRate * 0.01));
    const targets = new Float32Array(Math.ceil(buffer.length / windowSize));
    for(let block = 0; block < targets.length; block++){
      const start = block * windowSize;
      const end = Math.min(buffer.length, start + windowSize);
      let sum = 0, count = 0;
      for(let channel = 0; channel < buffer.numberOfChannels; channel++){
        const data = buffer.getChannelData(channel);
        for(let frame = start; frame < end; frame++){ sum += data[frame] * data[frame]; count++; }
      }
      targets[block] = Math.sqrt(sum / count) >= threshold ? 1 : 0.08;
    }
    const attack = 1 - Math.exp(-0.01 / 0.025);
    const release = 1 - Math.exp(-0.01 / 0.08);
    return makeBuffer(Array.from({length:buffer.numberOfChannels}, (_, channel) => {
      const output = new Float32Array(buffer.length);
      const source = buffer.getChannelData(channel);
      let gain = targets[0];
      for(let frame = 0; frame < output.length; frame++){
        const target = targets[Math.min(Math.floor(frame / windowSize), targets.length - 1)];
        gain += (target - gain) * (target > gain ? attack : release);
        output[frame] = source[frame] * gain;
      }
      return output;
    }), buffer.sampleRate);
  }

  function removeSilence(buffer, thresholdDb, minimumSeconds){
    if(!Number.isFinite(thresholdDb) || thresholdDb < -90 || thresholdDb > 0 ||
      !Number.isFinite(minimumSeconds) || minimumSeconds < 0.05 || minimumSeconds > 10){
      throw new Error("Choose a threshold from -90 to 0 dBFS and a silence duration from 0.05 to 10 seconds.");
    }
    const threshold = Math.pow(10, thresholdDb / 20);
    const windowSize = Math.max(1, Math.round(buffer.sampleRate * 0.02));
    const count = Math.ceil(buffer.length / windowSize);
    const quiet = new Uint8Array(count);
    for(let block = 0; block < count; block++){
      const start = block * windowSize;
      const end = Math.min(buffer.length, start + windowSize);
      let sum = 0, samples = 0;
      for(let channel = 0; channel < buffer.numberOfChannels; channel++){
        const data = buffer.getChannelData(channel);
        for(let frame = start; frame < end; frame++){ sum += data[frame] * data[frame]; samples++; }
      }
      quiet[block] = Math.sqrt(sum / samples) < threshold ? 1 : 0;
    }
    const minimumBlocks = Math.max(1, Math.ceil(minimumSeconds * buffer.sampleRate / windowSize));
    const keep = new Uint8Array(count);
    let block = 0;
    while(block < count){
      if(!quiet[block]){ keep[block++] = 1; continue; }
      const start = block;
      while(block < count && quiet[block]) block++;
      if(block - start < minimumBlocks) keep.fill(1, start, block);
    }
    const chunks = [];
    for(block = 0; block < count; block++){
      if(keep[block]){
        const start = block * windowSize;
        chunks.push([start, Math.min(buffer.length, start + windowSize)]);
      }
    }
    const outputLength = chunks.reduce((total, [start, end]) => total + end - start, 0);
    if(!outputLength) throw new Error("No audio remains. Try a lower threshold or shorter minimum silence duration.");
    return makeBuffer(Array.from({length:buffer.numberOfChannels}, (_, channel) => {
      const output = new Float32Array(outputLength);
      let offset = 0;
      chunks.forEach(([start, end]) => {
        output.set(buffer.getChannelData(channel).subarray(start, end), offset);
        offset += end - start;
      });
      return output;
    }), buffer.sampleRate);
  }

  function splitStereo(buffer){
    if(buffer.numberOfChannels < 2) throw new Error("Vocal separation needs a stereo audio file; this file is mono.");
    const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
    const vocals = [new Float32Array(buffer.length), new Float32Array(buffer.length)];
    const instrumental = [new Float32Array(buffer.length), new Float32Array(buffer.length)];
    for(let frame = 0; frame < buffer.length; frame++){
      const mid = (left[frame] + right[frame]) / 2;
      const side = (left[frame] - right[frame]) / 2;
      vocals[0][frame] = vocals[1][frame] = mid;
      instrumental[0][frame] = side;
      instrumental[1][frame] = -side;
    }
    return {
      vocals:makeBuffer(vocals, buffer.sampleRate),
      instrumental:makeBuffer(instrumental, buffer.sampleRate),
    };
  }

  function encodeWav(buffer){
    const channels = buffer.numberOfChannels, bytesPerSample = 2;
    const dataSize = buffer.length * channels * bytesPerSample;
    const array = new ArrayBuffer(44 + dataSize);
    const view = new DataView(array);
    const writeString = (offset, value) => {
      for(let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
    };
    writeString(0, "RIFF");
    view.setUint32(4, 36 + dataSize, true);
    writeString(8, "WAVE");
    writeString(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, channels, true);
    view.setUint32(24, buffer.sampleRate, true);
    view.setUint32(28, buffer.sampleRate * channels * bytesPerSample, true);
    view.setUint16(32, channels * bytesPerSample, true);
    view.setUint16(34, 16, true);
    writeString(36, "data");
    view.setUint32(40, dataSize, true);
    let offset = 44;
    for(let frame = 0; frame < buffer.length; frame++){
      for(let channel = 0; channel < channels; channel++){
        const sample = Math.max(-1, Math.min(1, buffer.getChannelData(channel)[frame]));
        view.setInt16(offset, sample < 0 ? sample * 32768 : sample * 32767, true);
        offset += bytesPerSample;
      }
    }
    return new Blob([array], {type:"audio/wav"});
  }

  KE.AudioCore = {makeBuffer, sliceBuffer, reverseBuffer, resampleBuffer, changeRate,
    mergeBuffers, applyFade, applyGain, noiseGate, removeSilence, splitStereo, encodeWav};
  const A = KE.AudioCore;

  const tools = [
    {id:"audio-trim", name:"Audio Trimmer", mode:"trim", multi:false, action:"Trim audio"},
    {id:"audio-merge", name:"Audio Merger", mode:"merge", multi:true, action:"Merge audio files"},
    {id:"audio-split", name:"Audio Splitter", mode:"split", multi:false, action:"Split audio"},
    {id:"audio-reverse", name:"Reverse Audio", mode:"reverse", multi:false, action:"Reverse audio"},
    {id:"ringtone-maker", name:"Ringtone Maker", mode:"ringtone", multi:false, action:"Create ringtone"},
    {id:"audio-volume", name:"Audio Volume Changer", mode:"volume", multi:false, action:"Apply volume"},
    {id:"audio-fade", name:"Audio Fade In / Out", mode:"fade", multi:false, action:"Apply fades"},
    {id:"audio-speed", name:"Audio Speed Changer", mode:"speed", multi:false, action:"Change speed"},
    {id:"audio-pitch", name:"Audio Pitch Changer", mode:"pitch", multi:false, action:"Change pitch"},
    {id:"audio-noise-removal", name:"Audio Noise Removal", mode:"noise", multi:false, action:"Reduce background noise"},
    {id:"audio-silence-removal", name:"Remove Audio Silence", mode:"silence", multi:false, action:"Remove silence"},
    {id:"audio-converter", name:"Audio Converter", mode:"converter", multi:false, action:"Convert audio"},
    {id:"audio-compressor", name:"Audio Compressor", mode:"compressor", multi:false, action:"Compress audio"},
    {id:"voice-recorder", name:"Voice Recorder", mode:"recorder", multi:false},
    {id:"speech-to-text", name:"Speech to Text", mode:"transcribe", multi:false},
    {id:"vocal-separator", name:"Vocal Separator", mode:"separate", multi:false, action:"Separate center-panned sound"},
  ];

  function field(id, label, value, min, max, step){
    return `<div class="form-group"><label for="${id}">${label}</label><input id="${id}" type="number" value="${value}" min="${min}" max="${max}" step="${step}"></div>`;
  }

  function controlsFor(tool){
    const id = tool.id;
    switch(tool.mode){
      case "trim": return `<div class="form-row">${field(`${id}-start`, "Start (seconds)", "0", "0", "36000", "0.1")}${field(`${id}-end`, "End (seconds)", "30", "0.1", "36000", "0.1")}</div>`;
      case "ringtone": return `<div class="form-row">${field(`${id}-start`, "Start (seconds)", "0", "0", "36000", "0.1")}${field(`${id}-end`, "End (seconds, max 40)", "30", "0.1", "40", "0.1")}${field(`${id}-fade`, "Fade out (seconds)", "2", "0", "10", "0.1")}</div><p class="helper-text">Creates a short WAV ringtone. Select a clip no longer than 40 seconds.</p>`;
      case "split": return `<div class="form-row">${field(`${id}-at`, "Split at (seconds)", "30", "0.1", "36000", "0.1")}</div>`;
      case "volume": return `<div class="form-row">${field(`${id}-gain`, "Volume (%)", "100", "0", "400", "1")}</div><p class="helper-text">Values above 100% can cause clipping.</p>`;
      case "fade": return `<div class="form-row">${field(`${id}-in`, "Fade in (seconds)", "1", "0", "36000", "0.1")}${field(`${id}-out`, "Fade out (seconds)", "1", "0", "36000", "0.1")}</div>`;
      case "speed": return `<div class="form-row">${field(`${id}-rate`, "Playback speed (×)", "1.25", "0.25", "4", "0.05")}</div><p class="helper-text">Speed changes also change the pitch.</p>`;
      case "pitch": return `<div class="form-row">${field(`${id}-semitones`, "Pitch shift (semitones)", "2", "-12", "12", "1")}</div><p class="helper-text">Pitch shifting also changes the duration; this does not preserve tempo.</p>`;
      case "noise": return `<div class="form-row">${field(`${id}-threshold`, "Noise gate threshold (dBFS)", "-45", "-90", "0", "1")}</div><p class="helper-text">Uses a local noise gate, not AI denoising. Quiet sounds below the threshold may also be reduced.</p>`;
      case "silence": return `<div class="form-row">${field(`${id}-threshold`, "Silence threshold (dBFS)", "-45", "-90", "0", "1")}${field(`${id}-minimum`, "Remove quiet sections at least (seconds)", "0.5", "0.05", "10", "0.05")}</div>`;
      case "converter": return `<div class="form-row"><div class="form-group"><label for="${id}-format">Output format</label><select id="${id}-format"><option value="wav">WAV (16-bit PCM)</option><option value="opus">Opus (browser-supported format)</option></select></div><div class="form-group"><label for="${id}-rate">Sample rate</label><select id="${id}-rate"><option>44100</option><option>48000</option><option>22050</option><option>16000</option><option>8000</option></select></div><div class="form-group"><label for="${id}-channels">Channels</label><select id="${id}-channels"><option value="2">Stereo</option><option value="1">Mono</option></select></div></div><p class="helper-text">Opus support depends on your browser. WAV is always available.</p>`;
      case "compressor": return `<div class="form-row"><div class="form-group"><label for="${id}-bitrate">Target bitrate</label><select id="${id}-bitrate"><option value="48000">48 kbps (smaller)</option><option value="64000" selected>64 kbps</option><option value="96000">96 kbps (higher quality)</option></select></div></div><p class="helper-text">Encodes compressed Opus audio in real time. Keep this tab open while it processes.</p>`;
      default: return "";
    }
  }

  function renderFileTool(container, tool){
    const id = tool.id;
    container.innerHTML = `
      
      <div class="dropzone" id="${id}-drop"><div class="dz-ico">♫</div><div class="dz-title">Drop ${tool.multi ? "audio files" : "an audio file"} here</div><div class="dz-sub">or Browse · common browser-supported audio formats</div><input id="${id}-files" type="file" accept="audio/*" ${tool.multi ? "multiple" : ""}></div>
      <div class="file-list" id="${id}-list"></div>
      <audio id="${id}-preview" controls class="hidden" style="width:100%;margin-top:14px;"></audio>
      ${controlsFor(tool)}
      <div class="btn-row"><button type="button" class="btn btn-accent" id="${id}-run">${tool.action}</button></div>
      <div class="helper-text" id="${id}-status" aria-live="polite"></div>
      <div id="${id}-result"></div>`;
    const drop = container.querySelector(`#${id}-drop`);
    const input = container.querySelector(`#${id}-files`);
    const list = container.querySelector(`#${id}-list`);
    const preview = container.querySelector(`#${id}-preview`);
    const status = container.querySelector(`#${id}-status`);
    const result = container.querySelector(`#${id}-result`);
    const run = container.querySelector(`#${id}-run`);
    let files = [], sourceUrls = [], resultUrls = [], busy = false;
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
      if(files.some(file => !file.type.startsWith("audio/") &&
        !/\.(aac|aif|aiff|flac|m4a|mp3|oga|ogg|opus|wav|weba|webm)$/i.test(file.name))){
        files = [];
        U.toast("Choose audio files supported by your browser.", "error");
      }
      if(files.some(file => file.size > 300 * 1024 * 1024)){
        files = [];
        U.toast("Each audio file must be smaller than 300 MB.", "error");
      }
      clearUrls();
      list.replaceChildren();
      files.forEach(file => {
        const row = U.el("div", {class:"file-item"});
        row.append(U.el("span", {class:"fi-ico"}, "♫"),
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
    preview.addEventListener("loadedmetadata", () => {
      if(!Number.isFinite(preview.duration) || !preview.duration) return;
      const endField = container.querySelector(`#${id}-end`);
      const splitField = container.querySelector(`#${id}-at`);
      if(endField){
        endField.max = String(Math.min(preview.duration, tool.mode === "ringtone" ? 40 : preview.duration));
        if(Number(endField.value) === 30) endField.value = String(Math.min(preview.duration, 30));
      }
      if(splitField){
        splitField.max = String(preview.duration);
        if(Number(splitField.value) === 30) splitField.value = String(preview.duration / 2);
      }
    });
    drop.addEventListener("click", event => {
      if(event.target !== input) input.click();
    });
    ["dragover","dragleave","drop"].forEach(event => drop.addEventListener(event, e => e.preventDefault()));
    drop.addEventListener("dragover", () => drop.classList.add("drag-over"));
    drop.addEventListener("dragleave", () => drop.classList.remove("drag-over"));
    drop.addEventListener("drop", event => {
      drop.classList.remove("drag-over");
      if(event.dataTransfer && event.dataTransfer.files.length) setFiles(event.dataTransfer.files);
    });

    async function decodeFiles(){
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if(!AudioContext) throw new Error("Audio processing is not supported in this browser.");
      const context = new AudioContext();
      try{
        const buffers = [];
        for(const file of files) buffers.push(await context.decodeAudioData(await file.arrayBuffer()));
        return buffers;
      }finally{
        await context.close();
      }
    }

    run.addEventListener("click", async () => {
      if(busy) return;
      if(!files.length){ U.toast("Choose an audio file first.", "error"); return; }
      if(tool.multi && files.length < 2){ U.toast("Choose at least two audio files.", "error"); return; }
      busy = true;
      run.disabled = true;
      status.textContent = "Reading and processing audio locally…";
      clearResultUrls();
      result.replaceChildren();
      try{
        const buffers = await decodeFiles();
        const source = buffers[0];
        let outputs = [], filesToDownload = [];
        const number = suffix => {
          const value = Number(container.querySelector(`#${id}-${suffix}`).value);
          if(!Number.isFinite(value)) throw new Error("Enter valid numeric settings.");
          return value;
        };
        switch(tool.mode){
          case "trim": {
            const start = number("start"), end = number("end");
            outputs = [A.sliceBuffer(source, start, end)];
            filesToDownload = ["trimmed-audio.wav"];
            break;
          }
          case "merge":
            outputs = [A.mergeBuffers(buffers)];
            filesToDownload = ["merged-audio.wav"];
            break;
          case "split": {
            const at = number("at");
            if(at <= 0 || at >= source.duration) throw new Error(`Choose a split point between 0 and ${source.duration.toFixed(2)} seconds.`);
            outputs = [A.sliceBuffer(source, 0, at), A.sliceBuffer(source, at, source.duration)];
            filesToDownload = ["audio-part-1.wav", "audio-part-2.wav"];
            break;
          }
          case "reverse":
            outputs = [A.reverseBuffer(source)];
            filesToDownload = ["reversed-audio.wav"];
            break;
          case "ringtone": {
            const start = number("start"), end = number("end"), fade = number("fade");
            if(end - start > 40) throw new Error("Choose a ringtone clip no longer than 40 seconds.");
            const clip = A.sliceBuffer(source, start, end);
            outputs = [A.applyFade(clip, 0, fade)];
            filesToDownload = ["ringtone.wav"];
            break;
          }
          case "volume":
            outputs = [A.applyGain(source, number("gain") / 100)];
            filesToDownload = ["volume-adjusted.wav"];
            break;
          case "fade":
            outputs = [A.applyFade(source, number("in"), number("out"))];
            filesToDownload = ["faded-audio.wav"];
            break;
          case "speed":
            outputs = [A.changeRate(source, number("rate"))];
            filesToDownload = ["speed-adjusted.wav"];
            break;
          case "pitch":
            outputs = [A.changeRate(source, Math.pow(2, number("semitones") / 12))];
            filesToDownload = ["pitch-adjusted.wav"];
            break;
          case "noise":
            outputs = [A.noiseGate(source, number("threshold"))];
            filesToDownload = ["noise-gated.wav"];
            break;
          case "silence":
            outputs = [A.removeSilence(source, number("threshold"), number("minimum"))];
            filesToDownload = ["silence-removed.wav"];
            break;
          case "converter": {
            const converted = A.resampleBuffer(source,
              Number(container.querySelector(`#${id}-rate`).value),
              Number(container.querySelector(`#${id}-channels`).value));
            if(container.querySelector(`#${id}-format`).value === "opus"){
              const encoded = await encodeCompressed(converted,
                Number(container.querySelector(`#${id}-bitrate`) && container.querySelector(`#${id}-bitrate`).value || 64000));
              resultForBlob(result, [encoded.blob], [encoded.filename], resultUrls);
              status.textContent = `Converted ${source.duration.toFixed(2)} seconds · ${U.formatBytes(encoded.blob.size)} · ${encoded.blob.type}.`;
              return;
            }
            outputs = [converted];
            filesToDownload = ["converted-audio.wav"];
            break;
          }
          case "compressor": {
            const bitrate = Number(container.querySelector(`#${id}-bitrate`).value);
            const compressed = await encodeCompressed(source, bitrate, true);
            resultForBlob(result, [compressed.blob], [compressed.filename], resultUrls);
            status.textContent = `Compressed ${U.formatBytes(files[0].size)} to ${U.formatBytes(compressed.blob.size)} (${compressed.blob.type}).`;
            return;
          }
          case "separate": {
            const separated = A.splitStereo(source);
            outputs = [separated.vocals, separated.instrumental];
            filesToDownload = ["center-vocals.wav", "center-removed-instrumental.wav"];
            break;
          }
          default: throw new Error("This audio operation is unavailable.");
        }
        const blobs = outputs.map(buffer => A.encodeWav(buffer));
        resultForBlob(result, blobs, filesToDownload, resultUrls);
        status.textContent = outputs.length === 2
          ? `Created ${outputs.length} WAV files. ${outputs.map(buffer => `${buffer.duration.toFixed(2)} s`).join(" and ")}.`
          : `Finished · ${outputs[0].duration.toFixed(2)} seconds · ${outputs[0].numberOfChannels} channel(s) · ${U.formatBytes(blobs[0].size)}.`;
      }catch(error){
        status.textContent = error.message || "Could not process this audio.";
        U.toast(status.textContent, "error");
      }finally{
        busy = false;
        run.disabled = false;
      }
    });

    container._cleanup = () => {
      clearUrls();
      preview.pause();
      preview.removeAttribute("src");
    };
  }

  function resultForBlob(result, blobs, names, urls){
    result.replaceChildren();
    blobs.forEach((blob, index) => {
      const url = URL.createObjectURL(blob);
      urls.push(url);
      const panel = U.el("div", {class:"result-panel"});
      panel.append(
        U.el("div", {class:"result-row"}, [
          U.el("span", {class:"rlabel"}, names[index]),
          U.el("span", {class:"rval"}, U.formatBytes(blob.size)),
        ])
      );
      const audio = U.el("audio", {controls:"", style:"width:100%;margin-top:12px;"});
      audio.src = url;
      const download = U.el("button", {type:"button", class:"btn btn-secondary", style:"margin-top:10px;"}, "Download");
      download.addEventListener("click", () => U.downloadBlob(names[index], blob, {preview:false}));
      panel.append(audio, download);
      result.appendChild(panel);
    });
  }

  function preferredMime(){
    if(typeof MediaRecorder === "undefined") throw new Error("Compressed audio recording is not supported in this browser.");
    const candidates = [
      ["audio/webm;codecs=opus", "webm"],
      ["audio/ogg;codecs=opus", "ogg"],
      ["audio/mp4", "m4a"],
    ];
    const supported = candidates.find(([mime]) => MediaRecorder.isTypeSupported(mime));
    if(!supported) throw new Error("This browser cannot encode Opus audio. Try the WAV output instead.");
    return supported;
  }

  async function encodeCompressed(buffer, bitrate, compress){
    const [mime, extension] = preferredMime();
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if(!AudioContext) throw new Error("Audio processing is not supported in this browser.");
    const context = new AudioContext();
    let recorder, stream;
    try{
      await context.resume();
      const source = context.createBufferSource();
      if(typeof buffer.copyFromChannel === "function"){
        source.buffer = buffer;
      }else{
        const nativeBuffer = context.createBuffer(
          buffer.numberOfChannels,
          buffer.length,
          buffer.sampleRate
        );
        for(let channel = 0; channel < buffer.numberOfChannels; channel++){
          nativeBuffer.copyToChannel(buffer.getChannelData(channel), channel);
        }
        source.buffer = nativeBuffer;
      }
      let output = source;
      if(compress){
        const dynamics = context.createDynamicsCompressor();
        dynamics.threshold.value = -24;
        dynamics.knee.value = 24;
        dynamics.ratio.value = 4;
        dynamics.attack.value = 0.003;
        dynamics.release.value = 0.25;
        source.connect(dynamics);
        output = dynamics;
      }
      const destination = context.createMediaStreamDestination();
      output.connect(destination);
      stream = destination.stream;
      recorder = new MediaRecorder(stream, {mimeType:mime, audioBitsPerSecond:bitrate});
      const chunks = [];
      const encoded = new Promise((resolve, reject) => {
        recorder.addEventListener("dataavailable", event => { if(event.data.size) chunks.push(event.data); });
        recorder.addEventListener("error", event => reject(event.error || new Error("Audio encoding failed.")), {once:true});
        recorder.addEventListener("stop", () => resolve(new Blob(chunks, {type:recorder.mimeType || mime})), {once:true});
      });
      recorder.start();
      source.onended = () => { if(recorder.state !== "inactive") recorder.stop(); };
      source.start();
      return {blob:await encoded, filename:`audio.${extension}`};
    }finally{
      if(recorder && recorder.state !== "inactive") recorder.stop();
      if(stream) stream.getTracks().forEach(track => track.stop());
      await context.close();
    }
  }

  function renderRecorder(container){
    const id = "voice-recorder";
    container.innerHTML = `
      <div class="form-row"><div class="form-group"><label for="${id}-format">Recording format</label><select id="${id}-format"><option value="default">Browser default</option><option value="webm">WebM / Opus</option><option value="ogg">Ogg / Opus</option></select></div></div>
      <div class="btn-row"><button type="button" class="btn btn-accent" id="${id}-start">Start recording</button><button type="button" class="btn btn-secondary" id="${id}-stop" disabled>Stop recording</button></div>
      <div class="helper-text" id="${id}-status" aria-live="polite"></div><div id="${id}-result"></div>`;
    const start = container.querySelector(`#${id}-start`);
    const stop = container.querySelector(`#${id}-stop`);
    const status = container.querySelector(`#${id}-status`);
    const result = container.querySelector(`#${id}-result`);
    let recorder = null, stream = null, chunks = [], url = null;
    start.addEventListener("click", async () => {
      if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
        U.toast("Microphone recording requires a supported browser and a secure connection.", "error");
        return;
      }
      try{
        stream = await navigator.mediaDevices.getUserMedia({audio:true});
        const format = container.querySelector(`#${id}-format`).value;
        const preferred = format === "webm" ? "audio/webm;codecs=opus"
          : format === "ogg" ? "audio/ogg;codecs=opus" : "";
        if(preferred && (!MediaRecorder.isTypeSupported || !MediaRecorder.isTypeSupported(preferred))){
          throw new Error(`${format.toUpperCase()} recording is not supported in this browser.`);
        }
        recorder = new MediaRecorder(stream, preferred ? {mimeType:preferred} : undefined);
        chunks = [];
        recorder.addEventListener("dataavailable", event => { if(event.data.size) chunks.push(event.data); });
        recorder.addEventListener("stop", () => {
          const blob = new Blob(chunks, {type:recorder.mimeType || "audio/webm"});
          if(url) URL.revokeObjectURL(url);
          url = URL.createObjectURL(blob);
          result.replaceChildren();
          const panel = U.el("div", {class:"result-panel"});
          const player = U.el("audio", {controls:"", style:"width:100%;"});
          player.src = url;
          const extension = blob.type.includes("ogg") ? "ogg" : blob.type.includes("mp4") ? "m4a" : "webm";
          const download = U.el("button", {type:"button", class:"btn btn-secondary", style:"margin-top:10px;"}, "Download recording");
          download.addEventListener("click", () => U.downloadBlob(`voice-recording.${extension}`, blob, {preview:false}));
          panel.append(player, download);
          result.appendChild(panel);
          status.textContent = `Recording complete · ${U.formatBytes(blob.size)}.`;
          if(stream) stream.getTracks().forEach(track => track.stop());
          stream = null;
        }, {once:true});
        recorder.start();
        start.disabled = true;
        stop.disabled = false;
        status.textContent = "Recording…";
      }catch(error){
        if(stream) stream.getTracks().forEach(track => track.stop());
        stream = null;
        start.disabled = false;
        stop.disabled = true;
        status.textContent = error.message || "Could not start recording.";
        U.toast(status.textContent, "error");
      }
    });
    stop.addEventListener("click", () => {
      if(recorder && recorder.state !== "inactive"){
        recorder.stop();
        start.disabled = false;
        stop.disabled = true;
      }
    });
    container._cleanup = () => {
      if(recorder && recorder.state !== "inactive") recorder.stop();
      if(stream) stream.getTracks().forEach(track => track.stop());
      if(url) URL.revokeObjectURL(url);
    };
  }

  function renderTranscription(container){
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    container.innerHTML = `
      <div class="form-row"><div class="form-group"><label for="speech-to-text-language">Recognition language</label><select id="speech-to-text-language"><option value="en-US">English (US)</option><option value="en-GB">English (UK)</option><option value="en-IN">English (India)</option><option value="hi-IN">Hindi</option><option value="es-ES">Spanish</option><option value="fr-FR">French</option><option value="de-DE">German</option><option value="ja-JP">Japanese</option></select></div></div>
      <div class="btn-row"><button type="button" class="btn btn-accent" id="speech-to-text-start" ${SpeechRecognition ? "" : "disabled"}>Start dictation</button><button type="button" class="btn btn-secondary" id="speech-to-text-stop" disabled>Stop</button><button type="button" class="btn btn-ghost" id="speech-to-text-clear">Clear</button></div>
      <div class="helper-text" id="speech-to-text-status" aria-live="polite">${SpeechRecognition ? "Press Start dictation and speak into your microphone." : "Speech recognition is not available in this browser."}</div>
      <div class="form-group" style="margin-top:14px;"><label for="speech-to-text-result">Transcription</label><textarea id="speech-to-text-result" placeholder="Recognized speech will appear here."></textarea></div>
      <button type="button" class="btn btn-secondary" id="speech-to-text-copy">Copy transcription</button>`;
    if(!SpeechRecognition) return;
    const start = container.querySelector("#speech-to-text-start");
    const stop = container.querySelector("#speech-to-text-stop");
    const result = container.querySelector("#speech-to-text-result");
    const status = container.querySelector("#speech-to-text-status");
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = event => {
      let interim = "";
      for(let index = event.resultIndex; index < event.results.length; index++){
        const text = event.results[index][0].transcript;
        if(event.results[index].isFinal) result.value += `${text} `;
        else interim += text;
      }
      status.textContent = interim ? `Listening… ${interim}` : "Listening…";
    };
    recognition.onerror = event => {
      status.textContent = `Speech recognition error: ${event.error}.`;
      start.disabled = false;
      stop.disabled = true;
    };
    recognition.onend = () => {
      start.disabled = false;
      stop.disabled = true;
      if(status.textContent === "Listening…") status.textContent = "Dictation stopped.";
    };
    start.addEventListener("click", () => {
      recognition.lang = container.querySelector("#speech-to-text-language").value;
      try{
        recognition.start();
        start.disabled = true;
        stop.disabled = false;
        status.textContent = "Listening…";
      }catch(error){
        status.textContent = error.message || "Could not start speech recognition.";
        U.toast(status.textContent, "error");
      }
    });
    stop.addEventListener("click", () => recognition.stop());
    container.querySelector("#speech-to-text-clear").addEventListener("click", () => { result.value = ""; });
    container.querySelector("#speech-to-text-copy").addEventListener("click", () => {
      U.copyToClipboard(result.value).then(() => U.toast("Copied transcription.", "success"))
        .catch(error => U.toast(error.message || "Could not copy transcription.", "error"));
    });
    container._cleanup = () => recognition.abort();
  }

  tools.forEach(tool => KE.registerTool(tool.id, container => {
    if(tool.mode === "recorder") renderRecorder(container);
    else if(tool.mode === "transcribe") renderTranscription(container);
    else renderFileTool(container, tool);
  }));
})();
