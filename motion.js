/* Shared tactile micro-interactions for ClearPaycheck, DopamineBudget, HomeLaunch & DopamineHome */
(() => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pageEl = document.documentElement;
  const kitId = document.body.dataset.kitId || "classic";
  const basePath = document.body.dataset.basePath || "";

  const SEARCH_INDEX = [
    {
      title: "ClearPaycheck Budget & Debt Kit ($17)",
      meta: "Paycheck split, 6-tab .xlsx + 10-page binder",
      href: `${basePath}`,
      keys: "paycheck budget debt snowball 50 30 20 sinking funds excel sheets",
    },
    {
      title: "DopamineBudget ADHD Money Kit ($15)",
      meta: "3-bucket Safe-to-Spend, ADHD Tax Radar & 108 PDF links",
      href: `${basePath}adhd/`,
      keys: "adhd budget dopamine safe to spend impulse pause subscription tax",
    },
    {
      title: "HomeLaunch First-Home & Renovation Kit ($19)",
      meta: "Cash-to-close, walkthrough scorecard & contractor bids",
      href: `${basePath}home/`,
      keys: "home buyer mortgage closing cost renovation contractor down payment",
    },
    {
      title: "DopamineHome ADHD Home & Meal Kit ($15)",
      meta: "10-min chaos rescue, no-brain meals & auto-grocery",
      href: `${basePath}adhd-home/`,
      keys: "adhd cleaning chaos rescue meal grocery laundry doom pile",
    },
    {
      title: "Complete Budget Bundle ($24 — Save $8)",
      meta: "ClearPaycheck Classic + DopamineBudget ADHD together",
      href: "https://littleartistpress.gumroad.com/l/budget-bundle",
      keys: "bundle save both paycheck adhd discount",
    },
    {
      title: "Free Interactive Calculator (On This Page)",
      meta: "Run instant numbers with zero signup",
      href: "#calculator",
      keys: "calculator free tool interactive reset preset summary",
    },
    {
      title: "Inside the Spreadsheet & 10-Page PDF",
      meta: "Inspect tabs, pages & zoom previews",
      href: "#whats-inside",
      keys: "spreadsheet pdf binder pages preview goodnotes print tabs",
    },
    {
      title: "Frequently Asked Questions",
      meta: "Google Sheets, Excel, currency & tablet tabs",
      href: "#faq",
      keys: "faq help excel google sheets currency reuse ipad goodnotes",
    },
  ];

  // 1. Scroll Progress Bar + Scroll Transition Reveals + Parallax
  function initScrollEffects() {
    const fill = document.querySelector(".topbar-scroll-fill");
    const topbar = document.querySelector(".topbar");
    const heroVisual = document.querySelector(".hero-visual");

    const onScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      if (fill) fill.style.transform = `scaleX(${ratio})`;
      if (topbar) topbar.classList.toggle("is-scrolled", window.scrollY > 14);
      if (heroVisual && !reducedMotion) {
        const y = Math.min(window.scrollY, 480);
        pageEl.style.setProperty("--parallax-front", `${(-y * 0.045).toFixed(1)}px`);
        pageEl.style.setProperty("--parallax-back", `${(y * 0.035).toFixed(1)}px`);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const reveals = document.querySelectorAll("[data-reveal]");
    if (reducedMotion || !("IntersectionObserver" in window)) {
      reveals.forEach((el) => el.classList.add("is-revealed"));
      return;
    }

    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const delay = entry.target.dataset.delay || "0";
            entry.target.style.transitionDelay = `${delay}ms`;
            entry.target.classList.add("is-revealed");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
    );
    reveals.forEach((el) => obs.observe(el));
  }

  // 2. Origin-Aware Menu ("All 4 Kits")
  function initOriginMenu() {
    const wrap = document.querySelector(".origin-menu-wrap");
    if (!wrap) return;
    const btn = wrap.querySelector(".origin-menu-btn");
    const pop = wrap.querySelector(".origin-popover");
    const hoverBg = wrap.querySelector(".origin-hover-bg");
    const items = [...wrap.querySelectorAll(".origin-item")];

    items.forEach((it) => {
      if (it.dataset.kit === kitId) it.classList.add("is-active");
    });

    const syncOrigin = () => {
      const bRect = btn.getBoundingClientRect();
      const originX = bRect.left + bRect.width * 0.5;
      const pRect = pop.getBoundingClientRect();
      const pWidth = pop.offsetWidth || Math.min(318, window.innerWidth - 24);
      const pLeft = window.innerWidth <= 600 ? 12 : Math.max(12, bRect.right - pWidth);
      const localX = Math.max(24, Math.min(pWidth - 24, originX - pLeft));
      pop.style.transformOrigin = `${localX.toFixed(0)}px -8px`;
    };

    const closeMenu = () => {
      btn.setAttribute("aria-expanded", "false");
      pop.classList.remove("is-open");
      if (hoverBg) hoverBg.style.opacity = "0";
    };

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = btn.getAttribute("aria-expanded") === "true";
      if (open) {
        closeMenu();
      } else {
        syncOrigin();
        btn.setAttribute("aria-expanded", "true");
        pop.classList.add("is-open");
      }
    });

    items.forEach((item) => {
      item.addEventListener("mouseenter", () => {
        if (!hoverBg) return;
        hoverBg.style.opacity = "1";
        hoverBg.style.height = `${item.offsetHeight}px`;
        hoverBg.style.transform = `translateY(${item.offsetTop}px)`;
      });
    });

    const listEl = wrap.querySelector(".origin-popover-list");
    if (listEl && hoverBg) {
      listEl.addEventListener("mouseleave", () => {
        hoverBg.style.opacity = "0";
      });
    }

    document.addEventListener("click", (e) => {
      if (!wrap.contains(e.target)) closeMenu();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeMenu();
    });
  }

  // 3. Expanding Search Pill
  function initSearchExpand() {
    const box = document.querySelector(".search-expand");
    if (!box) return;
    const trigger = box.querySelector(".search-trigger");
    const input = box.querySelector(".search-input");
    const results = box.querySelector(".search-results");

    const renderMatches = (query) => {
      const q = query.trim().toLowerCase();
      const list = q
        ? SEARCH_INDEX.filter(
            (item) =>
              item.title.toLowerCase().includes(q) ||
              item.meta.toLowerCase().includes(q) ||
              item.keys.includes(q)
          )
        : SEARCH_INDEX.slice(0, 5);

      if (!list.length) {
        results.innerHTML = `<div class="search-empty">No matching kit or section for "${query}".</div>`;
      } else {
        results.innerHTML = list
          .map(
            (item) =>
              `<a class="search-result-item" href="${item.href}"><strong>${item.title}</strong><small>${item.meta}</small></a>`
          )
          .join("");
      }
    };

    const openSearch = () => {
      box.classList.add("is-open");
      renderMatches(input.value);
      results.classList.add("is-visible");
      setTimeout(() => input.focus(), 60);
    };

    const closeSearch = () => {
      box.classList.remove("is-open");
      results.classList.remove("is-visible");
    };

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      openSearch();
    });

    input.addEventListener("input", () => renderMatches(input.value));

    results.addEventListener("click", (e) => {
      if (e.target.closest("a")) closeSearch();
    });

    document.addEventListener("click", (e) => {
      if (!box.contains(e.target)) closeSearch();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
        e.preventDefault();
        openSearch();
      } else if (e.key === "Escape") {
        closeSearch();
        input.blur();
      }
    });
  }

  // 4. Tap Pill Glide + Preset & Filter Actions + Skeleton Handoff
  function initPillGlides() {
    const groups = document.querySelectorAll("[data-glide-group]");
    groups.forEach((group) => {
      const indicator = group.querySelector(".glide-pill-indicator");
      const tabs = [...group.querySelectorAll(".glide-tab")];
      if (!indicator || !tabs.length) return;

      const moveTo = (tab) => {
        indicator.style.width = `${tab.offsetWidth}px`;
        indicator.style.transform = `translateX(${tab.offsetLeft - 4}px)`;
      };

      const active = tabs.find((t) => t.classList.contains("is-active")) || tabs[0];
      requestAnimationFrame(() => moveTo(active));
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          const cur = tabs.find((t) => t.classList.contains("is-active")) || tabs[0];
          moveTo(cur);
        });
      }
      window.addEventListener("resize", () => {
        const cur = tabs.find((t) => t.classList.contains("is-active")) || tabs[0];
        moveTo(cur);
      });

      tabs.forEach((tab) => {
        tab.addEventListener("click", () => {
          tabs.forEach((t) => t.classList.remove("is-active"));
          tab.classList.add("is-active");
          moveTo(tab);

          // Preset application + Skeleton handoff on calculator
          if (group.dataset.glideGroup === "presets" && tab.dataset.preset) {
            const values = JSON.parse(tab.dataset.preset);
            Object.entries(values).forEach(([id, val]) => {
              const el = document.getElementById(id);
              if (el) {
                el.value = val;
                el.dispatchEvent(new Event("input", { bubbles: true }));
              }
            });
            const calcResults = document.querySelector(".calc-results");
            if (calcResults) {
              calcResults.classList.remove("is-handoff");
              void calcResults.offsetWidth;
              calcResults.classList.add("is-handoff");
            }
          }

          // Inside section filter highlight
          if (group.dataset.glideGroup === "inside" && tab.dataset.filter) {
            const mode = tab.dataset.filter;
            const sheetCard = document.querySelector("[data-inside-part='sheet']");
            const pdfCard = document.querySelector("[data-inside-part='pdf']");
            if (sheetCard && pdfCard) {
              sheetCard.classList.remove("is-dimmed", "is-focused");
              pdfCard.classList.remove("is-dimmed", "is-focused");
              if (mode === "sheet") {
                sheetCard.classList.add("is-focused");
                pdfCard.classList.add("is-dimmed");
              } else if (mode === "pdf") {
                pdfCard.classList.add("is-focused");
                sheetCard.classList.add("is-dimmed");
              }
            }
          }
        });
      });
    });
  }

  // 5. Image Skeleton Handoff + Lightbox Zoom
  function initImagesAndLightbox() {
    document.querySelectorAll(".gallery-item img, .preview-stack img").forEach((img) => {
      const wrap = img.closest(".skeleton-wrap");
      if (!wrap) return;
      if (img.complete && img.naturalWidth > 0) {
        wrap.classList.remove("is-loading");
      } else {
        wrap.classList.add("is-loading");
        const finish = () => wrap.classList.remove("is-loading");
        img.addEventListener("load", finish, { once: true });
        img.addEventListener("error", finish, { once: true });
      }
    });

    const galleryItems = document.querySelectorAll(".gallery-item");
    if (!galleryItems.length) return;

    const modal = document.createElement("div");
    modal.className = "modal hidden";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.innerHTML = `
      <div class="lightbox-card">
        <img src="" alt="" />
        <div class="lightbox-foot">
          <strong class="lightbox-caption"></strong>
          <button type="button" class="btn btn-sm btn-secondary" data-close-lightbox>Close</button>
        </div>
      </div>`;
    document.body.appendChild(modal);

    const modalImg = modal.querySelector("img");
    const modalCap = modal.querySelector(".lightbox-caption");

    const closeModal = () => modal.classList.add("hidden");
    modal.querySelector("[data-close-lightbox]").addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeModal();
    });

    galleryItems.forEach((fig) => {
      fig.addEventListener("click", () => {
        const img = fig.querySelector("img");
        const cap = fig.querySelector("figcaption");
        if (!img) return;
        modalImg.src = img.src;
        modalImg.alt = img.alt;
        modalCap.textContent = cap ? cap.textContent : img.alt;
        modal.classList.remove("hidden");
      });
    });
  }

  // 6. Toggle Squash (Price vs App Subscription Comparison)
  function initToggleSquash() {
    document.querySelectorAll("[data-squash-toggle]").forEach((btn) => {
      const priceEl = document.querySelector(btn.dataset.targetPrice || ".price-tag");
      const onceEl = document.querySelector(btn.dataset.targetOnce || ".price-once");
      const compareEl = document.querySelector("[data-compare-note]");
      const basePrice = priceEl ? priceEl.textContent.trim() : "$17";
      const baseOnce = onceEl ? onceEl.textContent.trim() : "One-time payment";
      const baseNumeric = Number(basePrice.replace(/[^0-9.]/g, "")) || 17;

      btn.addEventListener("click", () => {
        const nextPressed = btn.getAttribute("aria-pressed") !== "true";
        btn.style.setProperty("--tx-start", nextPressed ? "0px" : "22px");
        btn.style.setProperty("--tx-mid", "11px");
        btn.style.setProperty("--tx-end", nextPressed ? "22px" : "0px");
        btn.classList.remove("is-squashing");
        void btn.offsetWidth;
        btn.classList.add("is-squashing");
        btn.setAttribute("aria-pressed", String(nextPressed));

        if (nextPressed && priceEl && onceEl) {
          priceEl.textContent = `${basePrice} vs $109/yr`;
          onceEl.textContent = `Save ~$${Math.max(80, 109 - baseNumeric)} in year one vs budget apps`;
          if (compareEl) compareEl.classList.remove("hidden");
        } else if (priceEl && onceEl) {
          priceEl.textContent = basePrice;
          onceEl.textContent = baseOnce;
          if (compareEl) compareEl.classList.add("hidden");
        }
      });
    });
  }

  // 7. Velocity Tilt + Specular Sheen
  function initVelocityTilt() {
    if (reducedMotion || window.matchMedia("(pointer: coarse)").matches) return;
    document.querySelectorAll("[data-velocity-tilt]").forEach((card) => {
      const sheen = document.createElement("span");
      sheen.className = "tilt-sheen";
      card.appendChild(sheen);

      let lastX = 0;
      let lastT = performance.now();
      let velX = 0;

      card.addEventListener("pointermove", (e) => {
        const rect = card.getBoundingClientRect();
        const now = performance.now();
        const dt = Math.max(8, now - lastT);
        const dx = e.clientX - lastX;
        velX = Math.max(-6, Math.min(6, (dx / dt) * 14));
        lastX = e.clientX;
        lastT = now;

        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const rotY = (px - 0.5) * 9 + velX * 0.45;
        const rotX = (0.5 - py) * 7;

        card.classList.add("is-tilting");
        card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
        card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
        card.style.transform = `perspective(920px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-2px)`;
      });

      card.addEventListener("pointerleave", () => {
        card.classList.remove("is-tilting");
        card.style.transform = "";
      });
    });
  }

  // 8. Magnetic Buttons
  function initMagneticButtons() {
    if (reducedMotion || window.matchMedia("(pointer: coarse)").matches) return;
    document.querySelectorAll(".btn-primary, .btn-secondary").forEach((btn) => {
      const label = btn.querySelector(".btn-label");
      btn.addEventListener("pointermove", (e) => {
        const rect = btn.getBoundingClientRect();
        const ox = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
        const oy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
        btn.style.transform = `translate3d(${(ox * 6).toFixed(1)}px, ${(oy * 4 - 1).toFixed(1)}px, 0)`;
        if (label) {
          label.style.transform = `translate3d(${(ox * 3).toFixed(1)}px, ${(oy * 2).toFixed(1)}px, 0)`;
        }
      });
      btn.addEventListener("pointerleave", () => {
        btn.style.transform = "";
        if (label) label.style.transform = "";
      });
    });
  }

  // 9. Button-to-Progress (Copy Summary Action)
  function initButtonProgress() {
    document.querySelectorAll("[data-progress-btn]").forEach((btn) => {
      const fill = btn.querySelector(".btn-progress-fill");
      const label = btn.querySelector(".btn-label");
      const originalText = label ? label.textContent : btn.textContent;
      let busy = false;

      btn.addEventListener("click", async () => {
        if (busy) return;
        busy = true;
        btn.classList.add("is-running");
        if (fill) fill.style.width = "100%";
        if (label) label.textContent = "Packaging Summary...";

        const lines = [...document.querySelectorAll(".calc-results strong")]
          .map((el) => {
            const labelEl = el.parentElement?.querySelector("small");
            return `${labelEl ? labelEl.textContent.trim() + ": " : ""}${el.textContent.trim()}`;
          })
          .filter(Boolean);
        const summaryText = `${document.title.split("—")[0].trim()} Plan\n` + lines.join("\n");
        try {
          if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(summaryText);
          }
        } catch {
          // Safe fallback if clipboard is blocked in preview frame
        }

        setTimeout(() => {
          btn.classList.remove("is-running");
          btn.classList.add("is-done");
          if (label) label.textContent = "Summary Copied ✓";
          setTimeout(() => {
            btn.classList.remove("is-done");
            if (fill) fill.style.width = "0%";
            if (label) label.textContent = originalText;
            busy = false;
          }, 1600);
        }, 420);
      });
    });
  }

  // 10. Hold-to-Confirm Reset Defaults
  function initHoldReset() {
    document.querySelectorAll("[data-hold-reset]").forEach((btn) => {
      const fill = btn.querySelector(".hold-confirm-fill");
      const txt = btn.querySelector("span");
      const defaultLabel = txt ? txt.textContent : "Hold 1s to Reset Defaults";
      const calcInputs = document.querySelector(".calc-inputs");
      if (!calcInputs) return;

      const defaults = {};
      calcInputs.querySelectorAll("input, select").forEach((el) => {
        if (!el.id) return;
        defaults[el.id] = el.type === "checkbox" ? el.checked : el.defaultValue || el.value;
      });

      let timer = null;
      let start = 0;
      const DURATION = 850;

      const cancelHold = () => {
        if (timer) cancelAnimationFrame(timer);
        timer = null;
        btn.classList.remove("is-holding");
        if (fill && !btn.classList.contains("is-done")) fill.style.width = "0%";
        if (txt && !btn.classList.contains("is-done")) txt.textContent = defaultLabel;
      };

      const completeReset = () => {
        btn.classList.remove("is-holding");
        btn.classList.add("is-done");
        if (txt) txt.textContent = "Defaults Restored ✓";

        Object.entries(defaults).forEach(([id, val]) => {
          const el = document.getElementById(id);
          if (!el) return;
          if (el.type === "checkbox") {
            el.checked = Boolean(val);
            el.dispatchEvent(new Event("change", { bubbles: true }));
          } else {
            el.value = val;
            el.dispatchEvent(new Event("input", { bubbles: true }));
          }
        });

        const firstPreset = document.querySelector("[data-glide-group='presets'] .glide-tab");
        if (firstPreset) firstPreset.click();

        setTimeout(() => {
          btn.classList.remove("is-done");
          if (fill) fill.style.width = "0%";
          if (txt) txt.textContent = defaultLabel;
        }, 1500);
      };

      const beginHold = (e) => {
        if (e.button && e.button !== 0) return;
        btn.classList.add("is-holding");
        if (txt) txt.textContent = "Keep Holding...";
        start = performance.now();

        const step = (now) => {
          const pct = Math.min(100, ((now - start) / DURATION) * 100);
          if (fill) fill.style.width = `${pct.toFixed(1)}%`;
          if (pct >= 100) {
            timer = null;
            completeReset();
          } else {
            timer = requestAnimationFrame(step);
          }
        };
        timer = requestAnimationFrame(step);
      };

      btn.addEventListener("pointerdown", beginHold);
      ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => btn.addEventListener(ev, cancelHold));
    });
  }

  // 11. Liquid Heart Favorite + Local Persistence
  function initLiquidHearts() {
    const key = `lap_heart_${kitId}`;
    let liked = false;
    try {
      liked = localStorage.getItem(key) === "1";
    } catch {
      liked = false;
    }

    const syncButtons = () => {
      document.querySelectorAll("[data-liquid-heart]").forEach((btn) => {
        btn.classList.toggle("is-liked", liked);
        btn.setAttribute("aria-pressed", String(liked));
        const lbl = btn.querySelector(".heart-label");
        if (lbl) lbl.textContent = liked ? "Saved to Favorites" : "Save Kit";
      });
    };

    const spawnBurst = (btn) => {
      if (reducedMotion) return;
      const layer = btn.querySelector(".heart-burst-layer");
      if (!layer) return;
      layer.innerHTML = "";
      const angles = [0, 50, 105, 160, 215, 275, 325];
      angles.forEach((deg) => {
        const dot = document.createElement("span");
        dot.className = "heart-particle";
        const rad = (deg * Math.PI) / 180;
        const dist = 22 + Math.random() * 14;
        dot.style.setProperty("--tx", `${(Math.cos(rad) * dist).toFixed(1)}px`);
        dot.style.setProperty("--ty", `${(Math.sin(rad) * dist).toFixed(1)}px`);
        layer.appendChild(dot);
      });
      setTimeout(() => {
        layer.innerHTML = "";
      }, 700);
    };

    syncButtons();
    document.querySelectorAll("[data-liquid-heart]").forEach((btn) => {
      btn.addEventListener("click", () => {
        liked = !liked;
        try {
          localStorage.setItem(key, liked ? "1" : "0");
        } catch {
          // Ignore storage quota errors
        }
        syncButtons();
        if (liked) spawnBurst(btn);
      });
    });
  }

  initScrollEffects();
  initOriginMenu();
  initSearchExpand();
  initPillGlides();
  initImagesAndLightbox();
  initToggleSquash();
  initVelocityTilt();
  initMagneticButtons();
  initButtonProgress();
  initHoldReset();
  initLiquidHearts();
})();
