/* 3D six-sided dice roller */
window.KE = window.KE || {};

KE.registerTool("dice", function(container){
  container.innerHTML = `
    <div class="dice-layout">
      <div class="dice-stage" id="dice-stage" aria-label="3D dice">
        <div class="dice-shadow"></div>
      </div>
      <div class="dice-controls">
        <div class="dice-result" id="dice-result">Ready to roll</div>
        <button id="dice-roll" class="btn btn-accent dice-roll-button" type="button">Roll dice</button>
        <button id="dice-bot" class="btn btn-secondary" type="button" aria-pressed="false">Bot mode: Off</button>
      </div>
    </div>
  `;

  const stage = container.querySelector("#dice-stage");
  const result = container.querySelector("#dice-result");
  const rollButton = container.querySelector("#dice-roll");
  const botButton = container.querySelector("#dice-bot");
  let cleanup = () => {};

  if(typeof THREE === "undefined"){
    stage.innerHTML = `<div class="dice-error">3D engine failed to load. Check your internet connection and retry.</div>`;
    botButton.disabled = true;
    return;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 3.1, 7.6);
  camera.lookAt(0, -.15, 0);

  const renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.prepend(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xfff6db, 0x6a5a43, 2.2));
  const key = new THREE.DirectionalLight(0xffffff, 3.2);
  key.position.set(4, 7, 6);
  key.castShadow = true;
  scene.add(key);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(3.1, 48),
    new THREE.ShadowMaterial({ opacity:.18 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.48;
  floor.receiveShadow = true;
  scene.add(floor);

  function makeFace(value){
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fffdf7";
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = "#29281f";
    const positions = {
      1:[[256,256]],
      2:[[150,150],[362,362]],
      3:[[150,150],[256,256],[362,362]],
      4:[[150,150],[362,150],[150,362],[362,362]],
      5:[[150,150],[362,150],[256,256],[150,362],[362,362]],
      6:[[150,150],[150,256],[150,362],[362,150],[362,256],[362,362]]
    };
    positions[value].forEach(([x,y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 48, 0, Math.PI * 2);
      ctx.fill();
    });
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map:texture,
      roughness:.52,
      metalness:.02
    });
  }

  const dice = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 2.15, 2.15),
    [makeFace(3), makeFace(4), makeFace(1), makeFace(6), makeFace(2), makeFace(5)]
  );
  dice.scale.setScalar(1.12);
  dice.position.y = .12;
  dice.rotation.set(.38, -.55, -.12);
  dice.castShadow = true;
  dice.receiveShadow = true;
  scene.add(dice);

  const faceRotations = {
    1:[0,0,0],
    2:[-Math.PI/2,0,0],
    3:[0,0,-Math.PI/2],
    4:[0,0,Math.PI/2],
    5:[Math.PI/2,0,0],
    6:[Math.PI,0,0]
  };

  let animationFrame = 0;
  let rolling = false;
  let botMode = false;
  let botTimer = 0;
  let rollStart = 0;
  let targetRotation = [0,0,0];
  let audioContext = null;

  function resize(){
    const width = stage.clientWidth || 360;
    const height = stage.clientHeight || 300;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function playRollSound(){
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if(!AudioCtx) return;
    if(!audioContext) audioContext = new AudioCtx();
    if(audioContext.state === "suspended") audioContext.resume();
    const now = audioContext.currentTime;
    const duration = 1.05;
    const buffer = audioContext.createBuffer(1, audioContext.sampleRate * duration, audioContext.sampleRate);
    const data = buffer.getChannelData(0);
    for(let i=0;i<data.length;i++){
      const decay = 1 - i / data.length;
      data[i] = (Math.random()*2-1) * decay * .35;
    }
    const noise = audioContext.createBufferSource();
    noise.buffer = buffer;
    const filter = audioContext.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(780, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + duration);
    const gain = audioContext.createGain();
    gain.gain.setValueAtTime(.001, now);
    gain.gain.exponentialRampToValueAtTime(.28, now + .03);
    gain.gain.exponentialRampToValueAtTime(.001, now + duration);
    noise.connect(filter).connect(gain).connect(audioContext.destination);
    noise.start(now);
  }

  function roll(){
    if(rolling) return;
    rolling = true;
    rollButton.disabled = true;
    rollButton.textContent = "Rolling...";
    result.textContent = "Rolling";
    playRollSound();
    const value = Number(rollButton.dataset.pendingValue || Math.floor(Math.random()*6)+1);
    rollButton.dataset.pendingValue = String(value);
    const extra = [Math.PI*4+Math.random()*Math.PI*2, Math.PI*4+Math.random()*Math.PI*2, Math.PI*2];
    targetRotation = faceRotations[value].map((v,i) => v + extra[i]);
    rollStart = performance.now();

    if(animationFrame) cancelAnimationFrame(animationFrame);
    animate(rollStart);
  }

  function rollAutomatically(){
    if(!botMode || rolling) return;
    rollButton.dataset.pendingValue = String(Math.floor(Math.random()*6)+1);
    roll();
  }

  function stopBot(){
    clearTimeout(botTimer);
    botTimer = 0;
    botMode = false;
    botButton.textContent = "Bot mode: Off";
    botButton.setAttribute("aria-pressed","false");
    if(!rolling) rollButton.disabled = false;
  }

  function animate(now){
    const elapsed = now - rollStart;
    const duration = 1050;
    const t = Math.min(1, elapsed/duration);
    if(t < 1){
      dice.rotation.x = dice.rotation.x + .32*(1-t) + targetRotation[0]*.004;
      dice.rotation.y = dice.rotation.y + .38*(1-t) + targetRotation[1]*.004;
      dice.rotation.z = dice.rotation.z + .24*(1-t);
      dice.position.y = Math.abs(Math.sin(t*Math.PI*5))*1.05 - .15;
      dice.position.x = Math.sin(t*Math.PI*9)*.12*(1-t);
    }else{
      dice.rotation.set(...targetRotation);
      dice.position.y = 0;
      dice.position.x = 0;
      rolling = false;
      rollButton.disabled = botMode;
      rollButton.textContent = botMode ? "Bot is rolling..." : "Roll again";
      const displayed = getTopFace();
      result.innerHTML = `<span class="dice-value">${displayed}</span><span class="dice-label">You rolled</span>`;
      renderer.render(scene,camera);
      if(botMode) botTimer = setTimeout(rollAutomatically,650);
      return;
    }
    renderer.render(scene,camera);
    animationFrame = requestAnimationFrame(animate);
  }

  function getTopFace(){
    const value = rollButton.dataset.pendingValue;
    return value || "—";
  }

  rollButton.onclick = () => {
    if(botMode) return;
    const value = Math.floor(Math.random()*6)+1;
    rollButton.dataset.pendingValue = String(value);
    roll();
  };
  botButton.onclick = () => {
    if(botMode){stopBot();rollButton.textContent="Roll again";return;}
    botMode = true;
    botButton.textContent = "Stop bot mode";
    botButton.setAttribute("aria-pressed","true");
    rollAutomatically();
  };

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage);
  resize();
  dice.position.y = 0;
  renderer.render(scene,camera);

  cleanup = () => {
    stopBot();
    if(animationFrame) cancelAnimationFrame(animationFrame);
    resizeObserver.disconnect();
    renderer.dispose();
    if(audioContext) audioContext.close();
  };
  container._cleanup = cleanup;
});
