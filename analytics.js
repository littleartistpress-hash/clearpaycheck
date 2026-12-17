/* Cookieless, PII-free funnel analytics for ClearPaycheck, DopamineBudget, HomeLaunch & DopamineHome.
 * Paste your free site code below to stream events to an external dashboard (zero cookies required for GoatCounter / Umami):
 */
const ANALYTICS_CONFIG = {
  goatcounterSite: "trng", // Active: https://trng.goatcounter.com/count
  umamiWebsiteId: "", // e.g. "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
  umamiScriptUrl: "https://cloud.umami.is/script.js",
  ga4MeasurementId: "", // optional "G-XXXXXXXXXX"
};

(() => {
  const dntEnabled =
    navigator.doNotTrack === "1" ||
    window.doNotTrack === "1" ||
    navigator.globalPrivacyControl === true;

  const kitId = document.body.dataset.kitId || "classic";
  const STORAGE_KEY = "lap_funnel_v1";
  const MAX_LOCAL_EVENTS = 60;
  let calcEngagedThisView = false;
  const goatQueue = [];

  function sendToGoatCounter(item) {
    if (window.goatcounter && typeof window.goatcounter.count === "function") {
      window.goatcounter.count(item);
      return true;
    }
    return false;
  }

  function flushGoatQueue() {
    while (goatQueue.length > 0 && sendToGoatCounter(goatQueue[0])) {
      goatQueue.shift();
    }
  }

  function loadProviderScript() {
    if (dntEnabled) return;

    if (ANALYTICS_CONFIG.goatcounterSite && !document.querySelector("script[data-goatcounter]")) {
      const s = document.createElement("script");
      s.dataset.goatcounter = `https://${ANALYTICS_CONFIG.goatcounterSite}.goatcounter.com/count`;
      s.async = true;
      s.addEventListener("load", flushGoatQueue);
      s.src = "https://gc.zgo.at/count.js";
      document.head.appendChild(s);
    }

    if (ANALYTICS_CONFIG.umamiWebsiteId && !document.querySelector("script[data-website-id]")) {
      const s = document.createElement("script");
      s.defer = true;
      s.src = ANALYTICS_CONFIG.umamiScriptUrl;
      s.dataset.websiteId = ANALYTICS_CONFIG.umamiWebsiteId;
      document.head.appendChild(s);
    }

    if (ANALYTICS_CONFIG.ga4MeasurementId && !window.gtag) {
      const s = document.createElement("script");
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${ANALYTICS_CONFIG.ga4MeasurementId}`;
      document.head.appendChild(s);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag() {
        window.dataLayer.push(arguments);
      };
      window.gtag("js", new Date());
      window.gtag("config", ANALYTICS_CONFIG.ga4MeasurementId, { anonymize_ip: true });
    }
  }

  function safeSlug(text) {
    return String(text || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48);
  }

  function classifyCheckoutPlacement(el) {
    if (el.closest(".result-cta")) return "calculator_result";
    if (el.closest(".buy-section")) return "buy_card";
    if (el.closest(".topbar")) return "topbar";
    return "hero_or_inline";
  }

  function getRefHost() {
    if (!document.referrer) return "direct";
    try {
      const u = new URL(document.referrer);
      return u.hostname || "direct";
    } catch {
      return "direct";
    }
  }

  function getStore() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore storage blocks
    }
    return { counts: {}, recent: [] };
  }

  function saveLocalEvent(eventName, props) {
    const store = getStore();
    store.counts[eventName] = (store.counts[eventName] || 0) + 1;
    store.recent.push({
      event: eventName,
      kit: kitId,
      props,
      t: new Date().toISOString().slice(11, 19),
    });
    if (store.recent.length > MAX_LOCAL_EVENTS) {
      store.recent = store.recent.slice(-MAX_LOCAL_EVENTS);
    }
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore storage blocks
    }
    updateDebugHud(store);
  }

  function track(eventName, props = {}) {
    if (dntEnabled) return;
    const payload = { kit: kitId, ...props };
    saveLocalEvent(eventName, payload);

    if (ANALYTICS_CONFIG.goatcounterSite && eventName !== "page_viewed") {
      const label = payload.placement || payload.preset || payload.tab || payload.part || payload.room || "";
      const gcItem = {
        path: `event/${kitId}/${eventName}${label ? "/" + safeSlug(label) : ""}`,
        title: `${eventName} (${kitId})`,
        event: true,
      };
      if (!sendToGoatCounter(gcItem)) {
        goatQueue.push(gcItem);
      }
    }

    if (window.umami && typeof window.umami.track === "function") {
      window.umami.track(eventName, payload);
    }

    if (typeof window.plausible === "function") {
      window.plausible(eventName, { props: payload });
    }

    if (typeof window.gtag === "function") {
      window.gtag("event", eventName, payload);
    }

    if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push({ event: eventName, ...payload });
    }
  }

  function updateDebugHud(store) {
    const hud = document.getElementById("lapFunnelHud");
    if (!hud) return;
    const rows = Object.entries(store.counts)
      .map(([k, v]) => `<div><span>${k}</span><strong>${v}</strong></div>`)
      .join("");
    const last = store.recent.slice(-4).reverse()
      .map((r) => `<li><code>${r.t}</code> ${r.event} (${r.kit})</li>`)
      .join("");
    hud.querySelector("[data-hud-counts]").innerHTML = rows || "<div>No events yet</div>";
    hud.querySelector("[data-hud-recent]").innerHTML = last;
  }

  function initDebugHudIfRequested() {
    if (!new URLSearchParams(window.location.search).has("funnel")) return;
    const hud = document.createElement("aside");
    hud.id = "lapFunnelHud";
    hud.style.cssText = [
      "position:fixed",
      "bottom:14px",
      "left:14px",
      "z-index:80",
      "width:min(310px,92vw)",
      "background:#12231b",
      "color:#fff",
      "border:1px solid rgba(255,255,255,0.2)",
      "border-radius:12px",
      "padding:12px 14px",
      "font-size:12px",
      "box-shadow:0 16px 36px rgba(0,0,0,0.3)",
    ].join(";");
    hud.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong>Privacy Funnel (?funnel=1)</strong>
        <button type="button" id="lapHudClose" style="background:rgba(255,255,255,0.16);color:#fff;border:0;border-radius:6px;padding:2px 8px;cursor:pointer;">Hide</button>
      </div>
      <div style="opacity:0.78;margin-bottom:6px;">DNT/GPC: ${dntEnabled ? "Respected (paused)" : "Off"} · Provider: ${
        ANALYTICS_CONFIG.goatcounterSite || ANALYTICS_CONFIG.umamiWebsiteId || "Local session (ready for ID)"
      }</div>
      <div data-hud-counts style="display:grid;grid-template-columns:1fr auto;gap:3px 10px;margin-bottom:8px;"></div>
      <ul data-hud-recent style="margin:0;padding-left:16px;opacity:0.85;"></ul>
    `;
    document.body.appendChild(hud);
    hud.querySelector("#lapHudClose").addEventListener("click", () => hud.remove());
    updateDebugHud(getStore());
  }

  function wireFunnelListeners() {
    // 1. Page view
    track("page_viewed", {
      path: window.location.pathname,
      referrer_host: getRefHost(),
    });

    // 2. First calculator interaction per page view + preset clicks
    const calcInputs = document.querySelector(".calc-inputs");
    if (calcInputs) {
      calcInputs.addEventListener("input", (e) => {
        if (!calcEngagedThisView) {
          calcEngagedThisView = true;
          track("calculator_interacted", { first_field: e.target.id || "input" });
        }
      });
    }

    document.querySelectorAll("[data-glide-group='presets'] .glide-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        track("preset_selected", { preset: safeSlug(tab.textContent) });
        if (!calcEngagedThisView) {
          calcEngagedThisView = true;
          track("calculator_interacted", { first_field: "preset" });
        }
      });
    });

    // 3. Adhd-home rescue timer & checklist
    const timerBtn = document.getElementById("startTimerBtn");
    if (timerBtn) {
      timerBtn.addEventListener("click", () => {
        const room = document.getElementById("roomPick")?.value || "room";
        track("timer_started", { room: safeSlug(room) });
      });
    }

    // 4. Inside tabs / Workbench tabs
    document.querySelectorAll("[data-glide-group='workbench'] .glide-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        track("workbench_tab_viewed", { tab: tab.dataset.wbTab || safeSlug(tab.textContent) });
      });
    });

    document.querySelectorAll("[data-glide-group='inside'] .glide-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        track("inside_filter_selected", { part: tab.dataset.filter || "all" });
      });
    });

    // 5. High-intent secondary actions
    document.querySelectorAll("[data-progress-btn]").forEach((btn) => {
      btn.addEventListener("click", () => track("summary_copied", {}));
    });

    const printBtn = document.getElementById("printPlanBtn");
    if (printBtn) {
      printBtn.addEventListener("click", () => track("print_clicked", {}));
    }

    document.querySelectorAll("[data-liquid-heart]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const liked = btn.getAttribute("aria-pressed") === "true";
        track("kit_favorited", { liked: String(liked) });
      });
    });

    document.querySelectorAll("[data-squash-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        track("compare_toggled", { expanded: btn.getAttribute("aria-pressed") || "false" });
      });
    });

    // 6. Primary monetization funnel: Gumroad checkout & bundle clicks
    document.addEventListener("click", (e) => {
      const link = e.target.closest("a[href*='gumroad.com/l/']");
      if (!link) return;
      const slug = link.getAttribute("href").split("/l/")[1]?.split(/[?#]/)[0] || "product";
      track("checkout_clicked", {
        placement: classifyCheckoutPlacement(link),
        target_slug: slug,
      });
    });
  }

  window.LittleArtistAnalytics = {
    track,
    getFunnelSummary: () => getStore(),
    isDntActive: () => dntEnabled,
  };

  loadProviderScript();
  initDebugHudIfRequested();
  wireFunnelListeners();
})();
