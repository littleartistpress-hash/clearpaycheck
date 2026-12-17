/* Exclusive Luxury Motion Controllers for ClearPaycheck Homepage */
(() => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 1. Cursor Border Spotlight across .spotlight-card elements
  function initSpotlights() {
    if (reducedMotion || window.matchMedia("(pointer: coarse)").matches) return;
    document.querySelectorAll(".spotlight-card").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const rect = card.getBoundingClientRect();
        card.classList.add("is-spotlight");
        card.style.setProperty("--sx", `${(e.clientX - rect.left).toFixed(1)}px`);
        card.style.setProperty("--sy", `${(e.clientY - rect.top).toFixed(1)}px`);
      });
      card.addEventListener("pointerleave", () => card.classList.remove("is-spotlight"));
    });
  }

  // 2. Sync Hero Live Telemetry Pill & Animate Value Ticks
  function initTelemetryAndValuePop() {
    const tNeeds = document.getElementById("heroTelNeeds");
    const tWants = document.getElementById("heroTelWants");
    const tSave = document.getElementById("heroTelSave");

    const syncTelemetry = () => {
      const n = document.getElementById("outNeeds");
      const w = document.getElementById("outWants");
      const s = document.getElementById("outSave");
      if (tNeeds && n) tNeeds.textContent = `Needs ${n.textContent}`;
      if (tWants && w) tWants.textContent = `Wants ${w.textContent}`;
      if (tSave && s) tSave.textContent = `Save ${s.textContent}`;
    };

    const watchIds = [
      "outNeeds",
      "outWants",
      "outSave",
      "outNeedsMo",
      "outWantsMo",
      "outSaveMo",
      "monthlyIncomeTag",
      "snowDate",
      "savedInterest",
    ];

    watchIds.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const obs = new MutationObserver(() => {
        syncTelemetry();
        if (reducedMotion) return;
        el.classList.remove("is-value-pop");
        void el.offsetWidth;
        el.classList.add("is-value-pop");
      });
      obs.observe(el, { childList: true, characterData: true, subtree: true });
    });

    syncTelemetry();
  }

  // 3. Interactive Workbench Explorer (Tap Pill Glide + Skeleton Handoff)
  function initWorkbench() {
    const wb = document.querySelector("[data-workbench]");
    if (!wb) return;

    const DATA = {
      dashboard: {
        badge: "Tab 2 • Overview Dashboard",
        title: "See every paycheck bucket, chart, and variance in one screen",
        desc: "Pulls totals live from your Expense Log and Paycheck Planner so you never manually update summary formulas.",
        formula: '=SUMIF(\'Expense Log\'!$D$7:$D$306, B14, \'Expense Log\'!$F$7:$F$306)',
        kpis: [
          ["Monthly Take-Home", "$4,550"],
          ["50 / 30 / 20 Health", "Auto-Graded"],
          ["Live Charts", "Bar + Doughnut"],
          ["Linked Categories", "13 Presets"],
        ],
      },
      planner: {
        badge: "Tab 3 • Zero-Based Paycheck Planner",
        title: "Assign every incoming dollar until Unassigned Cash hits $0.00",
        desc: "Built for real biweekly and weekly schedules with up to 4 paycheck columns per month instead of assuming one lump deposit.",
        formula: "=E6 - SUM(D15:D27)  /* Unassigned Left to Assign */",
        kpis: [
          ["Paycheck Columns", "Up to 4 / mo"],
          ["Bill Checkboxes", "Paid / Planned"],
          ["Zero-Based Check", "Hits $0.00"],
          ["PDF Counterpart", "Binder Pg 4"],
        ],
      },
      snowball: {
        badge: "Tab 5 • Debt Snowball Engine",
        title: "Rank up to 10 balances smallest-to-largest with exact months left",
        desc: "Automatically rolls paid-off minimums into the next balance and computes progress bars across cards, loans, or auto notes.",
        formula: "=IFERROR(ROUNDUP(NPER(APR/12, -Pmt, Bal), 0), 0)",
        kpis: [
          ["Debts Supported", "Up to 10"],
          ["Snowball Rollover", "Auto-Applied"],
          ["Progress Visual", "Live % Paid"],
          ["PDF Counterpart", "Binder Pg 6"],
        ],
      },
      sinking: {
        badge: "Tab 6 • Savings & Sinking Funds",
        title: "Fund car repairs, travel & $1,000 milestones before they hurt payday",
        desc: "Separates true emergency reserves from upcoming seasonal expenses so a car bill never wrecks your groceries.",
        formula: "=IF(Goal>0, MIN(1, Saved/Goal), 0)",
        kpis: [
          ["Envelope Grid", "$1,000 Visual"],
          ["No-Spend Track", "31-Day Matrix"],
          ["Goal Funding", "% Complete"],
          ["PDF Counterpart", "Binder Pg 7-9"],
        ],
      },
    };

    const body = wb.querySelector(".workbench-body");
    const badgeEl = wb.querySelector("[data-wb-badge]");
    const titleEl = wb.querySelector("[data-wb-title]");
    const descEl = wb.querySelector("[data-wb-desc]");
    const formulaEl = wb.querySelector("[data-wb-formula]");
    const previewEl = wb.querySelector("[data-wb-preview]");

    wb.querySelectorAll(".glide-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        const entry = DATA[tab.dataset.wbTab];
        if (!entry) return;
        body.classList.remove("is-switching");
        void body.offsetWidth;
        body.classList.add("is-switching");

        setTimeout(() => {
          badgeEl.textContent = entry.badge;
          titleEl.textContent = entry.title;
          descEl.textContent = entry.desc;
          formulaEl.textContent = entry.formula;
          previewEl.innerHTML = entry.kpis
            .map(([k, v]) => `<div class="wb-kpi"><small>${k}</small><strong>${v}</strong></div>`)
            .join("");
        }, reducedMotion ? 0 : 90);
      });
    });
  }

  // 4. Desktop Section Waypoint Rail
  function initSectionRail() {
    const rail = document.querySelector(".luxe-rail");
    if (!rail || !("IntersectionObserver" in window)) return;
    const links = [...rail.querySelectorAll("a")];
    const sections = links
      .map((a) => document.querySelector(a.getAttribute("href")))
      .filter(Boolean);

    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = `#${entry.target.id}`;
          links.forEach((lnk) => lnk.classList.toggle("is-active", lnk.getAttribute("href") === id));
        });
      },
      { rootMargin: "-38% 0px -48% 0px", threshold: 0.01 }
    );
    sections.forEach((sec) => obs.observe(sec));
  }

  initSpotlights();
  initTelemetryAndValuePop();
  initWorkbench();
  initSectionRail();
})();
