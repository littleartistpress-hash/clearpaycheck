const HOME_CHECKOUT_URL = "https://littleartistpress.gumroad.com/l/homelaunch";

const els = {
  currency: document.getElementById("currency"),
  homePrice: document.getElementById("homePrice"),
  downPct: document.getElementById("downPct"),
  closingPct: document.getElementById("closingPct"),
  savedNow: document.getElementById("savedNow"),
  monthlySave: document.getElementById("monthlySave"),
  ratePct: document.getElementById("ratePct"),
  netPay: document.getElementById("netPay"),
  monthsReadyTag: document.getElementById("monthsReadyTag"),
  barDown: document.getElementById("barDown"),
  barClose: document.getElementById("barClose"),
  barSetup: document.getElementById("barSetup"),
  outDown: document.getElementById("outDown"),
  outLoan: document.getElementById("outLoan"),
  outClosing: document.getElementById("outClosing"),
  outTotalCash: document.getElementById("outTotalCash"),
  outGap: document.getElementById("outGap"),
  outPI: document.getElementById("outPI"),
  outExtras: document.getElementById("outExtras"),
  outAllIn: document.getElementById("outAllIn"),
  outPayPct: document.getElementById("outPayPct"),
  printPlanBtn: document.getElementById("printPlanBtn"),
  setupModal: document.getElementById("setupModal"),
  closeModalBtn: document.getElementById("closeModalBtn"),
};

function fmt(sym, val) {
  return `${sym}${Math.round(val).toLocaleString("en-US")}`;
}

function updateHomeCalc() {
  const sym = els.currency.value;
  const price = Math.max(0, Number(els.homePrice.value) || 0);
  const downPct = Math.max(0, Math.min(100, Number(els.downPct.value) || 0)) / 100;
  const closePct = Math.max(0, Number(els.closingPct.value) || 0) / 100;
  const saved = Math.max(0, Number(els.savedNow.value) || 0);
  const moSave = Math.max(0, Number(els.monthlySave.value) || 0);
  const apr = Math.max(0, Number(els.ratePct.value) || 0) / 100;
  const netPay = Math.max(1, Number(els.netPay.value) || 1);

  const setupBuffer = 4700; // Inspection + locks + basic move buffer
  const downAmt = price * downPct;
  const closeAmt = price * closePct;
  const totalCash = downAmt + closeAmt + setupBuffer;
  const loanAmt = Math.max(0, price - downAmt);
  const gap = Math.max(0, totalCash - saved);

  els.outDown.textContent = fmt(sym, downAmt);
  els.outLoan.textContent = `Loan: ${fmt(sym, loanAmt)}`;
  els.outClosing.textContent = fmt(sym, closeAmt + setupBuffer);
  els.outTotalCash.textContent = fmt(sym, totalCash);
  els.outGap.textContent = gap <= 0 ? "Cash goal reached" : `${fmt(sym, gap)} left to save`;

  if (gap <= 0) {
    els.monthsReadyTag.textContent = "Ready now";
  } else if (moSave <= 0) {
    els.monthsReadyTag.textContent = "Add monthly savings";
  } else {
    els.monthsReadyTag.textContent = `${(gap / moSave).toFixed(1)} months away`;
  }

  const denom = Math.max(1, totalCash);
  const pDown = Math.round((downAmt / denom) * 100);
  const pClose = Math.round((closeAmt / denom) * 100);
  const pSetup = Math.max(0, 100 - pDown - pClose);
  els.barDown.style.width = `${pDown}%`;
  els.barClose.style.width = `${pClose}%`;
  els.barSetup.style.width = `${pSetup}%`;

  const r = apr / 12;
  const n = 360;
  const pi = loanAmt <= 0 ? 0 : (r === 0 ? loanAmt / n : (loanAmt * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1));
  const estExtras = (price * 0.012 + price * 0.0047 + price * 0.01) / 12; // ~1.2% tax + 0.47% ins + 1% upkeep
  const allIn = pi + estExtras;
  const pctPay = Math.round((allIn / netPay) * 100);

  els.outPI.textContent = fmt(sym, pi);
  els.outExtras.textContent = fmt(sym, estExtras);
  els.outAllIn.textContent = fmt(sym, allIn);
  els.outPayPct.textContent = `${pctPay}% of net pay`;
}

[
  els.currency,
  els.homePrice,
  els.downPct,
  els.closingPct,
  els.savedNow,
  els.monthlySave,
  els.ratePct,
  els.netPay,
].forEach((input) => input.addEventListener("input", updateHomeCalc));

els.printPlanBtn.addEventListener("click", () => window.print());

document.querySelectorAll("[data-checkout-link]").forEach((btn) => {
  if (HOME_CHECKOUT_URL && !HOME_CHECKOUT_URL.startsWith("REPLACE_WITH")) {
    btn.setAttribute("href", HOME_CHECKOUT_URL);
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

updateHomeCalc();
