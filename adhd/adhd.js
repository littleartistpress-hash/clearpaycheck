const ADHD_CHECKOUT_URL = "https://littleartistpress.gumroad.com/l/dopaminebudget";

const els = {
  currency: document.getElementById("currency"),
  daysBetween: document.getElementById("daysBetween"),
  paycheck: document.getElementById("paycheck"),
  bills: document.getElementById("bills"),
  savings: document.getElementById("savings"),
  buffer: document.getElementById("buffer"),
  unusedSubs: document.getElementById("unusedSubs"),
  impulseWk: document.getElementById("impulseWk"),
  weeklySafeTag: document.getElementById("weeklySafeTag"),
  barBills: document.getElementById("barBills"),
  barSave: document.getElementById("barSave"),
  barFun: document.getElementById("barFun"),
  outBills: document.getElementById("outBills"),
  outSave: document.getElementById("outSave"),
  outFun: document.getElementById("outFun"),
  pctBills: document.getElementById("pctBills"),
  pctSave: document.getElementById("pctSave"),
  outDaily: document.getElementById("outDaily"),
  shortfallWarn: document.getElementById("shortfallWarn"),
  subsYear: document.getElementById("subsYear"),
  impulseYear: document.getElementById("impulseYear"),
  totalReclaim: document.getElementById("totalReclaim"),
  jarsFilled: document.getElementById("jarsFilled"),
  printPlanBtn: document.getElementById("printPlanBtn"),
};

function fmt(sym, num) {
  return `${sym}${Math.round(num).toLocaleString("en-US")}`;
}

function updateAdhdCalc() {
  const sym = els.currency.value;
  const days = Math.max(1, Number(els.daysBetween.value) || 14);
  const pay = Math.max(0, Number(els.paycheck.value) || 0);
  const bills = Math.max(0, Number(els.bills.value) || 0);
  const save = Math.max(0, Number(els.savings.value) || 0);
  const buffer = Math.max(0, Number(els.buffer.value) || 0);

  const totalAvailable = pay + buffer;
  const rawFun = totalAvailable - bills - save;
  const fun = Math.max(0, rawFun);
  const perWeek = fun / (days / 7);
  const perDay = fun / days;

  els.weeklySafeTag.textContent = `${fmt(sym, perWeek)} / week`;
  els.outBills.textContent = fmt(sym, bills);
  els.outSave.textContent = fmt(sym, save);
  els.outFun.textContent = fmt(sym, fun);
  els.outDaily.textContent = `${fmt(sym, perDay)} / day`;

  const denom = Math.max(1, totalAvailable);
  const bPct = Math.min(100, Math.round((bills / denom) * 100));
  const sPct = Math.min(100 - bPct, Math.round((save / denom) * 100));
  const fPct = Math.max(0, 100 - bPct - sPct);

  els.barBills.style.width = `${bPct}%`;
  els.barSave.style.width = `${sPct}%`;
  els.barFun.style.width = `${fPct}%`;
  els.pctBills.textContent = `${bPct}% of pay`;
  els.pctSave.textContent = `${sPct}% of pay`;

  if (rawFun < 0) {
    els.shortfallWarn.textContent = `Bills + savings exceed available cash by ${fmt(sym, Math.abs(rawFun))}. Lower savings transfer this cycle or pause an extra bill first.`;
    els.shortfallWarn.classList.remove("hidden");
  } else {
    els.shortfallWarn.classList.add("hidden");
  }

  const unusedMo = Math.max(0, Number(els.unusedSubs.value) || 0);
  const impulseWk = Math.max(0, Number(els.impulseWk.value) || 0);
  const subsYr = unusedMo * 12;
  const impYr = impulseWk * 52;
  const totalYr = subsYr + impYr;
  const jars = (totalYr / 500).toFixed(1);

  els.subsYear.textContent = fmt(sym, subsYr);
  els.impulseYear.textContent = fmt(sym, impYr);
  els.totalReclaim.textContent = fmt(sym, totalYr);
  els.jarsFilled.textContent = `Fills ${jars}x $500 jars`;
}

[
  els.currency,
  els.daysBetween,
  els.paycheck,
  els.bills,
  els.savings,
  els.buffer,
  els.unusedSubs,
  els.impulseWk,
].forEach((input) => input.addEventListener("input", updateAdhdCalc));

els.printPlanBtn.addEventListener("click", () => window.print());

document.querySelectorAll("[data-checkout-link]").forEach((btn) => {
  btn.setAttribute("href", ADHD_CHECKOUT_URL);
  btn.removeAttribute("target");
});

updateAdhdCalc();
