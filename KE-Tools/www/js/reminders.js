window.KE = window.KE || {};

KE.Reminders = (function(){
  const DELAY_MS = 30 * 60 * 1000;
  const ENABLED_KEY = "reminders:enabled";
  const TOOL_IDS = ["quick-notes", "checklist", "study-planner"];
  const TOOL_NAMES = {
    "quick-notes":"Quick Notes",
    checklist:"Checklist",
    "study-planner":"Study Session Planner",
  };
  const timers = Object.create(null);
  let dailyTimer = null;
  let started = false;

  function isEnabled(){
    return KE.Storage.get(ENABLED_KEY, false) === true &&
      "Notification" in window &&
      Notification.permission === "granted";
  }

  function readState(toolId){
    const saved = KE.Storage.get(`reminders:${toolId}`, null);
    if(!saved || typeof saved !== "object" || Array.isArray(saved)) return {dueAt:null};
    return {dueAt:Number.isSafeInteger(saved.dueAt) ? saved.dueAt : null};
  }

  function saveState(toolId, state){
    if(!KE.Storage.set(`reminders:${toolId}`, state)){
      throw new Error("Could not save reminder settings on this device.");
    }
  }

  async function notify(title, body, route){
    if(!("Notification" in window) || Notification.permission !== "granted") return;
    const options = {
      body,
      icon:"./assets/toolnest-logo-192.png",
      badge:"./assets/toolnest-logo-192.png",
      tag:`toolnest-reminder-${route}`,
      data:{route},
    };
    try{
      const registration = "serviceWorker" in navigator
        ? await navigator.serviceWorker.getRegistration()
        : null;
      if(registration && registration.active){
        await registration.showNotification(title, options);
      }else{
        new Notification(title, options);
      }
    }catch(error){
      console.error("ToolNest notification display failed:", error);
    }
  }

  function scheduleTool(toolId){
    clearTimeout(timers[toolId]);
    delete timers[toolId];
    if(!isEnabled()) return;
    const state = readState(toolId);
    if(!state.dueAt) return;
    const wait = state.dueAt - Date.now();
    if(wait <= 0){
      state.dueAt = null;
      saveState(toolId, state);
      void notify("ToolNest reminder", `You have ${TOOL_NAMES[toolId]} to revisit.`, toolId);
      return;
    }
    timers[toolId] = setTimeout(() => scheduleTool(toolId), Math.min(wait, 2147483647));
  }

  function scheduleDaily(){
    clearTimeout(dailyTimer);
    if(!isEnabled()) return;
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 8, 0, 0, 0);
    if(now >= target) target.setDate(target.getDate() + 1);
    dailyTimer = setTimeout(() => {
      if(isEnabled()) void notify("Good morning from ToolNest", "Your tools are ready whenever you need them.", "dashboard");
      scheduleDaily();
    }, Math.min(target.getTime() - now.getTime(), 2147483647));
  }

  function sync(){
    if(!isEnabled()) return;
    TOOL_IDS.forEach(scheduleTool);
    scheduleDaily();
  }

  function start(){
    if(started) return;
    started = true;
    sync();
    document.addEventListener("visibilitychange", () => {
      if(document.visibilityState === "visible") sync();
    });
  }

  function mount(container, toolId, hasContent, showControls = false){
    start();
    if(!TOOL_NAMES[toolId]) return {changed:function(){}};
    const panel = document.createElement("section");
    panel.className = "card reminder-card";
    const title = document.createElement("h3");
    title.textContent = "On-device notifications & reminders";
    const description = document.createElement("p");
    description.className = "helper-text";
    description.textContent = "These reminders stay on this device and can fire only while ToolNest is open. No server or push service is used.";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-secondary";
    const status = document.createElement("p");
    status.className = "helper-text reminder-status";
    status.setAttribute("aria-live", "polite");
    panel.append(title, description, button, status);
    if(showControls) container.appendChild(panel);

    let busy = false;
    function render(message = ""){
      const supported = "Notification" in window;
      const active = isEnabled();
      button.disabled = busy || !supported || Notification.permission === "denied";
      button.textContent = active ? "Turn off local reminders" : "Enable local reminders";
      status.textContent = message || (active
        ? "Enabled on this device. ToolNest must stay open for delivery."
        : !supported
          ? "This browser does not support notifications."
          : Notification.permission === "denied"
            ? "Notifications are blocked in browser settings."
            : "Notifications are off on this device.");
    }

    async function toggle(){
      busy = true;
      render();
      try{
        if(isEnabled()){
          if(!KE.Storage.set(ENABLED_KEY, false)) throw new Error("Could not save reminder settings.");
          clearTimeout(dailyTimer);
          TOOL_IDS.forEach(id => {
            clearTimeout(timers[id]);
            delete timers[id];
            const state = readState(id);
            state.dueAt = null;
            saveState(id, state);
          });
          render("Local reminders are off.");
        }else{
          let permission = Notification.permission;
          if(permission === "default") permission = await Notification.requestPermission();
          if(permission !== "granted") throw new Error("Notification permission was not granted.");
          if(!KE.Storage.set(ENABLED_KEY, true)) throw new Error("Could not save reminder settings.");
          sync();
          render("Local reminders are on. ToolNest must stay open for delivery.");
        }
      }catch(error){
        render(error.message || "Could not update local reminders.");
        KE.Utils.toast(error.message || "Could not update local reminders.", "error");
      }finally{
        busy = false;
        render();
      }
    }

    button.addEventListener("click", toggle);
    render();
    return {
      changed(){
        const state = readState(toolId);
        state.dueAt = hasContent() ? Date.now() + DELAY_MS : null;
        saveState(toolId, state);
        scheduleTool(toolId);
      },
    };
  }

  function mountSettings(container){
    return mount(container, TOOL_IDS[0], function(){ return false; }, true);
  }

  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();

  return {mount, mountSettings};
})();
