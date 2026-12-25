window.KE = window.KE || {};

KE.Reminders = (function(){
  const DELAY_MS = 30 * 60 * 1000;
  const LOCAL_ENABLED_KEY = "reminders:enabled";
  const DAILY_SENT_KEY = "reminders:daily-last-date";
  const TOOL_IDS = ["quick-notes", "checklist", "study-planner"];
  const TOOL_NAMES = {
    "quick-notes": "Quick Notes",
    checklist: "Checklist",
    "study-planner": "Study Session Planner",
  };
  const TOOL_MESSAGES = {
    "quick-notes": "You have notes to revisit.",
    checklist: "You have checklist items to review.",
    "study-planner": "Your study plan is ready to revisit.",
  };

  const localTimers = Object.create(null);
  let dailyTimer = null;
  let schedulerStarted = false;

  function isIosDevice(){
    return /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function isStandalone(){
    return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      navigator.standalone === true;
  }

  function isNotificationSupported(){
    return "Notification" in window;
  }

  function isLocalEnabled(){
    return KE.Storage.get(LOCAL_ENABLED_KEY, false) === true &&
      isNotificationSupported() &&
      Notification.permission === "granted";
  }

  function defaultState(){
    return {dueAt:null};
  }

  function readState(toolId){
    const saved = KE.Storage.get(`reminders:${toolId}`, null);
    if(!saved || typeof saved !== "object" || Array.isArray(saved)) return defaultState();
    return {dueAt:Number.isSafeInteger(saved.dueAt) ? saved.dueAt : null};
  }

  function saveState(toolId, state){
    if(!KE.Storage.set(`reminders:${toolId}`, state)){
      throw new Error("Could not save reminder settings on this device.");
    }
  }

  async function showLocalNotification(title, body, route){
    if(!isNotificationSupported() || Notification.permission !== "granted") return false;
    const options = {
      body,
      icon:"./assets/toolnest-logo-192.png",
      badge:"./assets/toolnest-logo-192.png",
      tag:`toolnest-reminder-${route || "test"}`,
      renotify:true,
      data:{route:route || "dashboard"},
    };
    try{
      if("serviceWorker" in navigator){
        const registration = await navigator.serviceWorker.getRegistration();
        if(registration && registration.active){
          await registration.showNotification(title, options);
          return true;
        }
      }
      const notification = new Notification(title, options);
      notification.onclick = () => {
        window.focus();
        if(route && window.KE && window.KE.Router) window.KE.Router.navigate(route);
        notification.close();
      };
      return true;
    }catch(error){
      console.error("ToolNest notification display failed:", error);
      return false;
    }
  }

  function scheduleLocalTimer(toolId){
    clearTimeout(localTimers[toolId]);
    delete localTimers[toolId];
    if(!isLocalEnabled()) return;
    const state = readState(toolId);
    if(!state.dueAt) return;
    const remaining = state.dueAt - Date.now();
    if(remaining <= 0){
      state.dueAt = null;
      saveState(toolId, state);
      void showLocalNotification(
        `ToolNest · ${TOOL_NAMES[toolId]}`,
        TOOL_MESSAGES[toolId] || "You have a saved reminder.",
        toolId
      );
      return;
    }
    localTimers[toolId] = setTimeout(
      () => scheduleLocalTimer(toolId),
      Math.min(remaining, 2147483647)
    );
  }

  function todayDateKey(date = new Date()){
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function msUntilNext8AM(){
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 8, 0, 0, 0);
    if(now >= target) target.setDate(target.getDate() + 1);
    return Math.max(1000, target.getTime() - now.getTime());
  }

  function scheduleDaily8AM(){
    clearTimeout(dailyTimer);
    dailyTimer = null;
    if(!isLocalEnabled()) return;
    dailyTimer = setTimeout(async () => {
      if(!isLocalEnabled()) return;
      const today = todayDateKey();
      if(KE.Storage.get(DAILY_SENT_KEY, "") !== today){
        if(!KE.Storage.set(DAILY_SENT_KEY, today)){
          console.error("Could not save the local daily reminder date.");
        }else{
          await showLocalNotification(
            "Good morning from ToolNest",
            "Your everyday tools are ready whenever you need them.",
            "dashboard"
          );
        }
      }
      scheduleDaily8AM();
    }, Math.min(msUntilNext8AM(), 2147483647));
  }

  function syncAllLocalTimers(){
    if(!isLocalEnabled()) return;
    TOOL_IDS.forEach(scheduleLocalTimer);
    scheduleDaily8AM();
  }

  function startScheduler(){
    if(schedulerStarted) return;
    schedulerStarted = true;
    syncAllLocalTimers();
    document.addEventListener("visibilitychange", () => {
      if(document.visibilityState === "visible") syncAllLocalTimers();
    });
  }

  function mount(container, toolId, hasContent, showControls = false){
    startScheduler();
    if(!TOOL_NAMES[toolId]) return {changed:function(){}};

    const panel = document.createElement("section");
    panel.className = "card reminder-card";
    const heading = document.createElement("h3");
    heading.textContent = "On-device notifications & reminders";
    const description = document.createElement("p");
    description.className = "helper-text";
    description.textContent = "Reminders are stored on this device and can fire only while ToolNest is open; no server or push service is used.";
    const action = document.createElement("button");
    action.type = "button";
    action.className = "reminder-toggle";
    action.setAttribute("role", "switch");
    action.setAttribute("aria-label", "On-device notifications and reminders");
    const status = document.createElement("p");
    status.className = "helper-text";
    status.setAttribute("aria-live", "polite");
    panel.append(heading, description, action, status);
    if(showControls) container.appendChild(panel);

    let busy = false;
    let feedback = "";

    function render(){
      const active = isLocalEnabled();
      const permission = isNotificationSupported() ? Notification.permission : "unsupported";
      const unavailable = permission === "unsupported" ||
        (isIosDevice() && !isStandalone()) ||
        permission === "denied";
      action.disabled = busy || unavailable;
      action.textContent = active ? "Turn off local reminders" : "Enable local reminders";
      action.setAttribute("aria-checked", String(active));
      action.setAttribute("aria-label", active ? "Turn off local reminders" : "Enable local reminders");
      action.classList.toggle("is-on", active);
      status.textContent = feedback || (active
        ? "Enabled on this device. The app must remain open for scheduled notifications."
        : permission === "denied"
          ? "Notifications are blocked. Allow them in your browser settings."
          : permission === "unsupported"
            ? "This browser does not support notifications."
            : isIosDevice() && !isStandalone()
              ? "On iPhone or iPad, add ToolNest to your Home Screen to enable notifications."
              : "Notifications are off on this device.");
    }

    function changed(){
      const state = readState(toolId);
      if(hasContent()){
        state.dueAt = Date.now() + DELAY_MS;
        feedback = isLocalEnabled()
          ? "Local reminder set for 30 minutes after your last edit."
          : "Enable local reminders in About ToolNest to receive alerts.";
      }else{
        state.dueAt = null;
        feedback = "Reminder cleared because there is no content to revisit.";
      }
      try{
        saveState(toolId, state);
        scheduleLocalTimer(toolId);
      }catch(error){
        feedback = error.message;
      }
      render();
    }

    async function toggle(){
      if(busy) return;
      busy = true;
      feedback = "";
      render();
      try{
        if(isLocalEnabled()){
          if(!KE.Storage.set(LOCAL_ENABLED_KEY, false)) throw new Error("Could not save reminder settings on this device.");
          clearTimeout(dailyTimer);
          dailyTimer = null;
          TOOL_IDS.forEach(id => {
            clearTimeout(localTimers[id]);
            delete localTimers[id];
            const state = readState(id);
            state.dueAt = null;
            saveState(id, state);
          });
          feedback = "Local reminders are off.";
        }else{
          let permission = Notification.permission;
          if(permission === "default") permission = await Notification.requestPermission();
          if(permission !== "granted") throw new Error("Notification permission was not granted.");
          if(!KE.Storage.set(LOCAL_ENABLED_KEY, true)) throw new Error("Could not save reminder settings on this device.");
          const currentState = readState(toolId);
          if(hasContent() && (!currentState.dueAt || currentState.dueAt <= Date.now())){
            currentState.dueAt = Date.now() + DELAY_MS;
            saveState(toolId, currentState);
          }
          feedback = "Local reminders are on. ToolNest must stay open for delivery.";
          syncAllLocalTimers();
        }
      }catch(error){
        feedback = error.message || "Could not update local reminder settings.";
        KE.Utils.toast(feedback, "error");
      }finally{
        busy = false;
        render();
      }
    }

    action.addEventListener("click", toggle);
    render();
    return {changed};
  }

  function mountSettings(container){
    return mount(container, TOOL_IDS[0], function(){ return false; }, true);
  }

  if(document.readyState === "loading"){
    document.addEventListener("DOMContentLoaded", startScheduler);
  }else{
    startScheduler();
  }

  return {mount, mountSettings, notify:showLocalNotification};
})();
