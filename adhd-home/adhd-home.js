const ADHD_HOME_CHECKOUT_URL = "https://littleartistpress.gumroad.com/l/dopaminehome";

const els = {
  roomPick: document.getElementById("roomPick"),
  timerReadout: document.getElementById("timerReadout"),
  startTimerBtn: document.getElementById("startTimerBtn"),
  resetTimerBtn: document.getElementById("resetTimerBtn"),
  rescueStatus: document.getElementById("rescueStatus"),
  deliveriesWk: document.getElementById("deliveriesWk"),
  orderCost: document.getElementById("orderCost"),
  outMealCost: document.getElementById("outMealCost"),
  outSavedMo: document.getElementById("outSavedMo"),
  outSavedYr: document.getElementById("outSavedYr"),
  setupModal: document.getElementById("setupModal"),
  closeModalBtn: document.getElementById("closeModalBtn"),
};

let secondsLeft = 600;
let timerId = null;

function renderTimer() {
  const m = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const s = String(secondsLeft % 60).padStart(2, "0");
  els.timerReadout.textContent = `${m}:${s}`;
}

els.startTimerBtn.addEventListener("click", () => {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
    els.startTimerBtn.textContent = "Resume 10-Min Timer";
    return;
  }
  els.startTimerBtn.textContent = "Pause Timer";
  timerId = setInterval(() => {
    if (secondsLeft > 0) {
      secondsLeft -= 1;
      renderTimer();
    } else {
      clearInterval(timerId);
      timerId = null;
      els.startTimerBtn.textContent = "Done!";
      els.rescueStatus.textContent = `10 minutes finished in ${els.roomPick.value} — stop proudly!`;
    }
  }, 1000);
});

els.resetTimerBtn.addEventListener("click", () => {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
  secondsLeft = 600;
  renderTimer();
  els.startTimerBtn.textContent = "Start 10-Min Timer";
});

document.querySelectorAll(".rescue-box").forEach((box) => {
  box.addEventListener("change", () => {
    const done = document.querySelectorAll(".rescue-box:checked").length;
    els.rescueStatus.textContent = `${done} of 5 steps done in ${els.roomPick.value} — progress counts even if partial.`;
  });
});

function updateMealCalc() {
  const wk = Math.max(0, Number(els.deliveriesWk.value) || 0);
  const cost = Math.max(0, Number(els.orderCost.value) || 0);
  const homeMeal = 8;
  const savedPerSwap = Math.max(0, cost - homeMeal);
  const savedYr = wk * savedPerSwap * 52;
  const savedMo = savedYr / 12;

  els.outMealCost.textContent = `$${homeMeal}`;
  els.outSavedMo.textContent = `$${Math.round(savedMo).toLocaleString("en-US")}`;
  els.outSavedYr.textContent = `$${Math.round(savedYr).toLocaleString("en-US")}`;
}

[els.deliveriesWk, els.orderCost].forEach((i) => i.addEventListener("input", updateMealCalc));

document.querySelectorAll("[data-checkout-link]").forEach((btn) => {
  if (ADHD_HOME_CHECKOUT_URL && !ADHD_HOME_CHECKOUT_URL.startsWith("REPLACE_WITH")) {
    btn.setAttribute("href", ADHD_HOME_CHECKOUT_URL);
    btn.removeAttribute("target");
  } else {
    btn.addEventListener("click", (event) => {
      if (btn.getAttribute("href") === "#buy") return;
      event.preventDefault();
      els.setupModal.classList.remove("hidden");
    });
  }
});

els.closeModalBtn.addEventListener("click", () => els.setupModal.classList.add("hidden"));
els.setupModal.addEventListener("click", (e) => {
  if (e.target === els.setupModal) els.setupModal.classList.add("hidden");
});

renderTimer();
updateMealCalc();
