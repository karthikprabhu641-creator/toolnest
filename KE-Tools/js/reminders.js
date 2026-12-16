window.KE = window.KE || {};

KE.Reminders = (function(){
  const DELAY_MS = 30 * 60 * 1000;
  const DEBOUNCE_MS = 1200;
  const TOOL_IDS = ["quick-notes", "checklist", "study-planner"];
  const TOOL_NAMES = {
    "quick-notes": "Quick Notes",
    checklist: "Checklist",
    "study-planner": "Study Session Planner",
  };

  function isMobileDevice(){
    return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  }

  function isIosDevice(){
    return /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function isStandalone(){
    return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      navigator.standalone === true;
  }

  function isSupported(){
    return "Notification" in window &&
      "serviceWorker" in navigator &&
      "PushManager" in window;
  }

  function decodeApplicationServerKey(value){
    const padding = "=".repeat((4 - value.length % 4) % 4);
    const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
    const raw = atob(base64);
    return Uint8Array.from(raw, character => character.charCodeAt(0));
  }

  function defaultState(){
    return { dueAt: null, messageId: null };
  }

  function readState(toolId){
    const saved = KE.Storage.get(`reminders:${toolId}`, null);
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return defaultState();
    return {
      dueAt: Number.isSafeInteger(saved.dueAt) ? saved.dueAt : null,
      messageId: typeof saved.messageId === "string" ? saved.messageId : null,
    };
  }

  function saveState(toolId, state){
    if (!KE.Storage.set(`reminders:${toolId}`, state)) {
      throw new Error("Could not save reminder settings on this device.");
    }
  }

  async function sendRequest(body){
    const response = await fetch("/api/reminders/schedule", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    let result = {};
    try {
      result = await response.json();
    } catch {
      result = {};
    }
    if (!response.ok) {
      throw new Error(result.error || `The reminder request failed (${response.status}).`);
    }
    return result;
  }

  async function getSubscription(){
    if (!isSupported()) return null;
    if (Notification.permission !== "granted") return null;
    const registration = await navigator.serviceWorker.ready;
    return registration.pushManager.getSubscription();
  }

  function mount(container, toolId, hasContent, showControls = false){
    if (!TOOL_NAMES[toolId] || (!showControls && !isMobileDevice())) return { changed: function(){} };

    const panel = document.createElement("section");
    panel.className = "card reminder-card";
    const heading = document.createElement("h3");
    heading.textContent = "Mobile reminders";
    const description = document.createElement("p");
    description.textContent = "Get a generic notification 30 minutes after your last edit. Your text stays on this device.";
    const toolsList = document.createElement("ul");
    toolsList.className = "reminder-tools";
    TOOL_IDS.forEach(id => {
      const item = document.createElement("li");
      item.textContent = TOOL_NAMES[id];
      toolsList.appendChild(item);
    });
    const action = document.createElement("button");
    action.type = "button";
    action.className = "btn btn-secondary";
    const status = document.createElement("p");
    status.className = "helper-text reminder-status";
    status.setAttribute("aria-live", "polite");
    panel.append(heading, description, toolsList, action, status);
    if (showControls) container.appendChild(panel);

    const state = readState(toolId);
    let serviceReady = false;
    let publicKey = "";
    let subscribed = false;
    let busy = false;
    let feedback = "";
    let revision = 0;
    let reconcileRunning = false;
    let reconcileAgain = false;
    let debounceTimer = null;
    let serviceError = "";

    function render(){
      if (showControls && !isMobileDevice()) {
        action.disabled = true;
        action.textContent = "Available on mobile";
        status.textContent = "Open ToolNest on your phone to manage reminders.";
        return;
      }
      if (!isSupported()) {
        action.disabled = true;
        status.textContent = "This browser does not support mobile push notifications.";
        return;
      }
      if (isIosDevice() && !isStandalone()) {
        action.disabled = true;
        status.textContent = "On iPhone or iPad, add ToolNest to your Home Screen to enable push notifications.";
        return;
      }
      if (!serviceReady) {
        action.disabled = true;
        status.textContent = serviceError || "Checking mobile reminder availability…";
        return;
      }
      if (Notification.permission === "denied") {
        action.disabled = true;
        status.textContent = "Notifications are blocked. Allow them for ToolNest in your browser settings.";
        return;
      }
      action.disabled = busy;
      action.textContent = subscribed ? "Turn off mobile reminders" : "Enable mobile reminders";
      status.textContent = feedback || (busy
        ? "Updating reminder settings…"
        : subscribed
          ? "Enabled on this device. Reminders are reset after each edit."
          : "Notifications are off on this device.");
    }

    async function loadServiceConfig(){
      if (showControls && !isMobileDevice()) {
        render();
        return;
      }
      try {
        const response = await fetch("/api/reminders/config", { cache: "no-store" });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Mobile reminders are not configured on the server.");
        if (typeof result.publicKey !== "string" || !result.publicKey) {
          throw new Error("Mobile reminders are not configured on the server.");
        }
        publicKey = result.publicKey;
        serviceReady = true;
      } catch (error) {
        serviceError = error.message || "Mobile reminders are unavailable.";
      }

      try {
        const subscription = isSupported() ? await getSubscription() : null;
        subscribed = !!subscription;
        if (subscribed && state.dueAt && state.dueAt > Date.now() && hasContent()) {
          requestReconcile();
        }
      } catch (error) {
        serviceError = error.message || "Could not check this device's reminder settings.";
      }
      render();
    }

    async function cancelMessage(){
      if (!state.messageId) return;
      const previousMessageId = state.messageId;
      await sendRequest({ action: "cancel", messageId: previousMessageId });
      if (state.messageId === previousMessageId) {
        state.messageId = null;
        saveState(toolId, state);
      }
    }

    async function reconcile(){
      if (reconcileRunning) {
        reconcileAgain = true;
        return;
      }
      reconcileRunning = true;
      try {
        do {
          reconcileAgain = false;
          const currentRevision = revision;
          const contentExists = !!hasContent();
          if (!contentExists) {
            await cancelMessage();
            state.dueAt = null;
            saveState(toolId, state);
          } else if (state.dueAt && state.dueAt > Date.now()) {
            const subscription = await getSubscription();
            if (subscription && serviceReady) {
              const result = await sendRequest({
                action: "schedule",
                toolId,
                subscription: subscription.toJSON(),
                dueAt: state.dueAt,
                previousMessageId: state.messageId,
              });
              state.messageId = result.messageId;
              saveState(toolId, state);
            } else {
              await cancelMessage();
            }
          }
          if (currentRevision !== revision) {
            clearTimeout(debounceTimer);
            debounceTimer = null;
            reconcileAgain = true;
          }
        } while (reconcileAgain);
      } catch (error) {
        feedback = error.message || "Could not update the mobile reminder.";
        status.textContent = feedback;
        console.error("ToolNest reminder update failed:", error);
      } finally {
        reconcileRunning = false;
        render();
        if (reconcileAgain) requestReconcile();
      }
    }

    function requestReconcile(){
      clearTimeout(debounceTimer);
      debounceTimer = null;
      if (reconcileRunning) {
        reconcileAgain = true;
        return;
      }
      void reconcile();
    }

    function changed(){
      revision += 1;
      clearTimeout(debounceTimer);
      if (hasContent()) {
        state.dueAt = Date.now() + DELAY_MS;
        feedback = subscribed
          ? "Reminder set for 30 minutes after your last edit."
          : "Enable mobile reminders on this device to receive alerts.";
      } else {
        state.dueAt = null;
        feedback = "Reminder cancelled because there is no content to revisit.";
      }
      try {
        saveState(toolId, state);
      } catch (error) {
        feedback = error.message;
      }
      status.textContent = feedback;
      debounceTimer = setTimeout(requestReconcile, DEBOUNCE_MS);
    }

    async function enable(){
      busy = true;
      feedback = "";
      render();
      try {
        let permission = Notification.permission;
        if (permission === "default") permission = await Notification.requestPermission();
        if (permission !== "granted") {
          throw new Error("Notification permission was not granted.");
        }
        const registration = await navigator.serviceWorker.ready;
        let subscription = await registration.pushManager.getSubscription();
        if (!subscription) {
          subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: decodeApplicationServerKey(publicKey),
          });
        }
        subscribed = true;
        if (hasContent() && (!state.dueAt || state.dueAt <= Date.now())) {
          state.dueAt = Date.now() + DELAY_MS;
          saveState(toolId, state);
        }
        feedback = "Mobile notifications enabled.";
        if (showControls) await schedulePendingReminders();
        else requestReconcile();
      } catch (error) {
        feedback = error.message || "Could not enable mobile notifications.";
        status.textContent = feedback;
        console.error("ToolNest mobile notification setup failed:", error);
      } finally {
        busy = false;
        render();
      }
    }

    async function disable(){
      busy = true;
      feedback = "";
      render();
      const cancelFailures = [];
      try {
        for (const id of TOOL_IDS) {
          const saved = readState(id);
          if (saved.messageId) {
            try {
              await sendRequest({ action: "cancel", messageId: saved.messageId });
            } catch (error) {
              cancelFailures.push(error);
            }
          }
          saved.messageId = null;
          saved.dueAt = null;
          saveState(id, saved);
        }
        const subscription = await getSubscription();
        if (subscription) await subscription.unsubscribe();
        subscribed = false;
        feedback = cancelFailures.length
          ? "Reminders are off on this device, but a pending alert could not be cancelled."
          : "Mobile reminders are off on this device.";
      } catch (error) {
        feedback = error.message || "Could not turn off mobile reminders.";
        status.textContent = feedback;
        console.error("ToolNest mobile notification removal failed:", error);
      } finally {
        busy = false;
        render();
      }
    }

    action.addEventListener("click", () => {
      if (busy) return;
      if (subscribed) void disable();
      else void enable();
    });

    void loadServiceConfig();
    render();
    return { changed };
  }

  async function schedulePendingReminders(){
    const subscription = await getSubscription();
    if (!subscription) return;
    for (const toolId of TOOL_IDS) {
      const state = readState(toolId);
      if (!state.dueAt || state.dueAt <= Date.now()) continue;
      const result = await sendRequest({
        action: "schedule",
        toolId,
        subscription: subscription.toJSON(),
        dueAt: state.dueAt,
        previousMessageId: state.messageId,
      });
      state.messageId = result.messageId;
      saveState(toolId, state);
    }
  }

  function mountSettings(container){
    return mount(container, TOOL_IDS[0], function(){ return false; }, true);
  }

  return { mount, mountSettings };
})();
