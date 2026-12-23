window.KE = window.KE || {};

KE.Reminders = (function(){
  const DELAY_MS = 30 * 60 * 1000;
  const DEBOUNCE_MS = 1200;
  const LOCAL_ENABLED_KEY = "reminders:enabled";
  const DAILY_SENT_KEY = "reminders:daily-last-date";
  const DAILY_MESSAGE_ID_KEY = "reminders:daily-message-id";
  const DAILY_TIMEZONE_KEY = "reminders:daily-timezone";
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

  let localTimers = {};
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

  function isPushSupported(){
    return "Notification" in window &&
      "serviceWorker" in navigator &&
      "PushManager" in window;
  }

  function isLocalEnabled(){
    return KE.Storage.get(LOCAL_ENABLED_KEY, false) === true &&
      isNotificationSupported() &&
      Notification.permission === "granted";
  }

  function setLocalEnabled(val){
    KE.Storage.set(LOCAL_ENABLED_KEY, !!val);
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

  async function showLocalNotification(title, body, route){
    if (!isNotificationSupported() || Notification.permission !== "granted") return false;
    const options = {
      body,
      icon: "./assets/toolnest-logo-192.png",
      badge: "./assets/toolnest-logo-192.png",
      tag: `toolnest-reminder-${route || "test"}`,
      renotify: true,
      data: { route: route || "dashboard" },
    };
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && reg.active) {
          await reg.showNotification(title, options);
          return true;
        }
      }
      const n = new Notification(title, options);
      n.onclick = () => {
        window.focus();
        if (route && window.KE && window.KE.Router) {
          window.KE.Router.navigate(route);
        }
        n.close();
      };
      return true;
    } catch (err) {
      console.error("ToolNest notification display failed:", err);
      return false;
    }
  }

  function scheduleLocalTimer(toolId){
    clearTimeout(localTimers[toolId]);
    delete localTimers[toolId];
    if (!isLocalEnabled()) return;
    const state = readState(toolId);
    if (!state.dueAt) return;
    const remaining = state.dueAt - Date.now();
    if (remaining <= 0) {
      state.dueAt = null;
      saveState(toolId, state);
      void showLocalNotification(
        `ToolNest · ${TOOL_NAMES[toolId]}`,
        TOOL_MESSAGES[toolId] || "You have a saved reminder.",
        toolId
      );
      return;
    }
    // Cap setTimeout to 24 days to avoid 32-bit int overflow
    const wait = Math.min(remaining, 2147483647);
    localTimers[toolId] = setTimeout(() => scheduleLocalTimer(toolId), wait);
  }

  function todayDateKey(d = new Date()){
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function msUntilNext8AM(){
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 8, 0, 0, 0);
    if (now >= target) {
      target.setDate(target.getDate() + 1);
    }
    return Math.max(1000, target.getTime() - now.getTime());
  }

  function scheduleDaily8AM(){
    clearTimeout(dailyTimer);
    dailyTimer = null;
    if (!isLocalEnabled()) return;

    const wait = msUntilNext8AM();
    dailyTimer = setTimeout(async () => {
      if (!isLocalEnabled()) return;
      const today = todayDateKey();
      if (KE.Storage.get(DAILY_SENT_KEY, "") !== today) {
        KE.Storage.set(DAILY_SENT_KEY, today);
        await showLocalNotification(
          "Good morning from ToolNest",
          "Your 180+ everyday tools, calculators, PDF utilities & games are ready whenever you need them.",
          "dashboard"
        );
      }
      scheduleDaily8AM();
    }, Math.min(wait, 2147483647));
  }

  function syncAllLocalTimers(){
    if (!isLocalEnabled()) return;
    TOOL_IDS.forEach(scheduleLocalTimer);
    scheduleDaily8AM();
  }

  function startScheduler(){
    if (schedulerStarted) return;
    schedulerStarted = true;
    syncAllLocalTimers();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") syncAllLocalTimers();
    });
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
    if (!isPushSupported()) return null;
    if (Notification.permission !== "granted") return null;
    const registration = await navigator.serviceWorker.ready;
    return registration.pushManager.getSubscription();
  }

  function getDeviceTimeZone(){
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch (_) {
      return "UTC";
    }
  }

  async function scheduleBackendDaily(){
    const subscription = await getSubscription();
    if (!subscription) return;
    const timezone = getDeviceTimeZone();
    const previousMessageId = KE.Storage.get(DAILY_MESSAGE_ID_KEY, null);
    const result = await sendRequest({
      action: "schedule-daily",
      subscription: subscription.toJSON(),
      timezone,
      previousMessageId: typeof previousMessageId === "string" ? previousMessageId : undefined,
    });
    KE.Storage.set(DAILY_MESSAGE_ID_KEY, result.messageId);
    KE.Storage.set(DAILY_TIMEZONE_KEY, timezone);
  }

  async function cancelBackendDaily(){
    const messageId = KE.Storage.get(DAILY_MESSAGE_ID_KEY, null);
    if (typeof messageId === "string") {
      try { await sendRequest({ action:"cancel-daily", messageId }); } catch (_) {}
    }
    KE.Storage.remove(DAILY_MESSAGE_ID_KEY);
    KE.Storage.remove(DAILY_TIMEZONE_KEY);
  }

  function mount(container, toolId, hasContent, showControls = false){
    startScheduler();
    if (!TOOL_NAMES[toolId]) return { changed: function(){} };

    const panel = document.createElement("section");
    panel.className = "card reminder-card";
    const heading = document.createElement("h3");
    heading.textContent = "Notifications & Reminders";
    const action = document.createElement("button");
    action.type = "button";
    action.className = "reminder-toggle";
    action.setAttribute("role", "switch");
    action.setAttribute("aria-label", "Notifications & Reminders");
    panel.append(heading, action);
    if (showControls) container.appendChild(panel);

    const state = readState(toolId);
    let pushReady = false;
    let publicKey = "";
    let subscribed = false;
    let busy = false;
    let revision = 0;
    let reconcileRunning = false;
    let reconcileAgain = false;
    let debounceTimer = null;

    function isActive(){
      return subscribed || isLocalEnabled();
    }

    function render(){
      const active = isActive();
      const unavailable = !isNotificationSupported() ||
        (isIosDevice() && !isStandalone()) ||
        Notification.permission === "denied";
      action.disabled = busy || unavailable;
      action.setAttribute("aria-checked", String(active));
      action.setAttribute("aria-label", active
        ? "Turn notifications and reminders off"
        : "Turn notifications and reminders on");
      action.classList.toggle("is-on", active);
    }

    async function loadServiceConfig(){
      try {
        const response = await fetch("/api/reminders/config", { cache: "no-store" });
        const result = await response.json().catch(() => ({}));
        if (response.ok && typeof result.publicKey === "string" && result.publicKey) {
          publicKey = result.publicKey;
          pushReady = true;
        }
      } catch (_) {
        // Server push is optional; local notifications work without it
      }

      try {
        const subscription = isPushSupported() ? await getSubscription() : null;
        subscribed = !!subscription;
        if (subscribed && state.dueAt && state.dueAt > Date.now() && hasContent()) {
          requestReconcile();
        }
        if (subscribed && !KE.Storage.get(DAILY_MESSAGE_ID_KEY, null)) {
          void scheduleBackendDaily();
        }
      } catch (_) {}
      render();
    }

    async function cancelMessage(){
      if (!state.messageId) return;
      const previousMessageId = state.messageId;
      try {
        await sendRequest({ action: "cancel", messageId: previousMessageId });
      } catch (_) {}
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
            clearTimeout(localTimers[toolId]);
            await cancelMessage();
            state.dueAt = null;
            saveState(toolId, state);
          } else if (state.dueAt && state.dueAt > Date.now()) {
            scheduleLocalTimer(toolId);
            const subscription = await getSubscription();
            if (subscription && pushReady) {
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
          if (currentRevision !== revision) {
            clearTimeout(debounceTimer);
            debounceTimer = null;
            reconcileAgain = true;
          }
        } while (reconcileAgain);
      } catch (error) {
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
        feedback = isActive()
          ? "Reminder set for 30 minutes after your last edit."
          : "Enable notifications in About ToolNest to receive alerts.";
      } else {
        state.dueAt = null;
        clearTimeout(localTimers[toolId]);
        feedback = "Reminder cancelled because there is no content to revisit.";
      }
      try {
        saveState(toolId, state);
      } catch (error) {
        feedback = error.message;
      }
      debounceTimer = setTimeout(requestReconcile, DEBOUNCE_MS);
    }

    async function enable(){
      busy = true;
      render();
      try {
        let permission = Notification.permission;
        if (permission === "default") permission = await Notification.requestPermission();
        if (permission !== "granted") {
          throw new Error("Notification permission was not granted.");
        }
        setLocalEnabled(true);

        if (pushReady && isPushSupported()) {
          try {
            const registration = await navigator.serviceWorker.ready;
            let subscription = await registration.pushManager.getSubscription();
            if (!subscription) {
              subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: decodeApplicationServerKey(publicKey),
              });
            }
            subscribed = true;
          } catch (_) {
            // Fall back cleanly to local notifications
          }
        }

        if (hasContent() && (!state.dueAt || state.dueAt <= Date.now())) {
          state.dueAt = Date.now() + DELAY_MS;
          saveState(toolId, state);
        }
        syncAllLocalTimers();
        if (subscribed) {
          await scheduleBackendDaily();
          if (showControls) await schedulePendingReminders();
          else requestReconcile();
        }
      } catch (error) {
        console.error("ToolNest notification setup failed:", error);
      } finally {
        busy = false;
        render();
      }
    }

    async function disable(){
      busy = true;
      render();
      try {
        setLocalEnabled(false);
        clearTimeout(dailyTimer);
        dailyTimer = null;
        await cancelBackendDaily();
        for (const id of TOOL_IDS) {
          clearTimeout(localTimers[id]);
          const saved = readState(id);
          if (saved.messageId) {
            try { await sendRequest({ action: "cancel", messageId: saved.messageId }); } catch (_) {}
          }
          saved.messageId = null;
          saved.dueAt = null;
          saveState(id, saved);
        }
        const subscription = await getSubscription();
        if (subscription) await subscription.unsubscribe();
        subscribed = false;
      } catch (error) {
        console.error("ToolNest notification shutdown failed:", error);
      } finally {
        busy = false;
        render();
      }
    }

    action.addEventListener("click", () => {
      if (busy) return;
      if (isActive()) void disable();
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

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startScheduler);
  } else {
    startScheduler();
  }

  return { mount, mountSettings, notify: showLocalNotification };
})();
