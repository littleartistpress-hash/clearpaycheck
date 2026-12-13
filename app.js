const CHECKOUT_URL = "https://littleartistpress.gumroad.com/l/clearpaycheck";

const els = {
  currency: document.getElementById("currency"),
  frequency: document.getElementById("frequency"),
  paycheck: document.getElementById("paycheck"),
  splitPreset: document.getElementById("splitPreset"),
  debtBalance: document.getElementById("debtBalance"),
  debtApr: document.getElementById("debtApr"),
  debtPayment: document.getElementById("debtPayment"),
  extraSnowball: document.getElementById("extraSnowball"),
  monthlyIncomeTag: document.getElementById("monthlyIncomeTag"),
  barNeeds: document.getElementById("barNeeds"),
  barWants: document.getElementById("barWants"),
  barSave: document.getElementById("barSave"),
  pctNeeds: document.getElementById("pctNeeds"),
  pctWants: document.getElementById("pctWants"),
  pctSave: document.getElementById("pctSave"),
  outNeeds: document.getElementById("outNeeds"),
  outWants: document.getElementById("outWants"),
  outSave: document.getElementById("outSave"),
  outNeedsMo: document.getElementById("outNeedsMo"),
  outWantsMo: document.getElementById("outWantsMo"),
  outSaveMo: document.getElementById("outSaveMo"),
  debtWarning: document.getElementById("debtWarning"),
  debtStatsGrid: document.getElementById("debtStatsGrid"),
  baseDate: document.getElementById("baseDate"),
  baseMonths: document.getElementById("baseMonths"),
  snowDate: document.getElementById("snowDate"),
  snowMonths: document.getElementById("snowMonths"),
  savedTime: document.getElementById("savedTime"),
  savedInterest: document.getElementById("savedInterest"),
  printPlanBtn: document.getElementById("printPlanBtn"),
};

function fmtMoney(sym, val) {
  const rounded = Math.round(val);
  return `${sym}${rounded.toLocaleString("en-US")}`;
}

function simulatePayoff(balance, aprPct, monthlyPmt) {
  if (balance <= 0) {
    return { ok: true, months: 0, interest: 0 };
  }
  if (monthlyPmt <= 0) {
    return { ok: false, reason: "Enter a monthly debt payment above 0." };
  }

  const r = aprPct / 100 / 12;
  let bal = balance;
  let totalInterest = 0;
  let months = 0;

  while (bal > 0.01 && months < 600) {
    const interest = bal * r;
    if (monthlyPmt <= interest && r > 0) {
      return {
        ok: false,
        reason: `Monthly payment must exceed monthly interest (${Math.ceil(interest)}/mo) to lower the balance.`,
      };
    }
    const payment = Math.min(monthlyPmt, bal + interest);
    bal = bal + interest - payment;
    totalInterest += interest;
    months += 1;
  }

  return { ok: true, months, interest: totalInterest };
}

function formatFutureMonth(monthsAhead) {
  if (monthsAhead === 0) return "Paid Off";
  const dt = new Date();
  dt.setDate(1);
  dt.setMonth(dt.getMonth() + monthsAhead);
  return dt.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

function updateCalculator() {
  const sym = els.currency.value;
  const freq = Number(els.frequency.value) || 26;
  const paycheck = Math.max(0, Number(els.paycheck.value) || 0);
  const [pNeeds, pWants, pSave] = els.splitPreset.value.split("-").map(Number);

  const monthlyIncome = (paycheck * freq) / 12;
  const perPayNeeds = (paycheck * pNeeds) / 100;
  const perPayWants = (paycheck * pWants) / 100;
  const perPaySave = (paycheck * pSave) / 100;

  els.monthlyIncomeTag.textContent = `Est. ${fmtMoney(sym, monthlyIncome)} / mo`;
  els.pctNeeds.textContent = pNeeds;
  els.pctWants.textContent = pWants;
  els.pctSave.textContent = pSave;

  els.barNeeds.style.width = `${pNeeds}%`;
  els.barWants.style.width = `${pWants}%`;
  els.barSave.style.width = `${pSave}%`;

  els.outNeeds.textContent = fmtMoney(sym, perPayNeeds);
  els.outWants.textContent = fmtMoney(sym, perPayWants);
  els.outSave.textContent = fmtMoney(sym, perPaySave);

  els.outNeedsMo.textContent = `${fmtMoney(sym, (monthlyIncome * pNeeds) / 100)} / mo`;
  els.outWantsMo.textContent = `${fmtMoney(sym, (monthlyIncome * pWants) / 100)} / mo`;
  els.outSaveMo.textContent = `${fmtMoney(sym, (monthlyIncome * pSave) / 100)} / mo`;

  const debtBal = Math.max(0, Number(els.debtBalance.value) || 0);
  const apr = Math.max(0, Number(els.debtApr.value) || 0);
  const basePmt = Math.max(0, Number(els.debtPayment.value) || 0);
  const extraPmt = Math.max(0, Number(els.extraSnowball.value) || 0);

  if (debtBal === 0) {
    els.debtWarning.classList.add("hidden");
    els.debtStatsGrid.classList.remove("hidden");
    els.baseDate.textContent = "Debt Free";
    els.baseMonths.textContent = "0 months";
    els.snowDate.textContent = "Debt Free";
    els.snowMonths.textContent = "0 months";
    els.savedTime.textContent = "0 mo";
    els.savedInterest.textContent = `${sym}0 interest`;
    return;
  }

  const baseSim = simulatePayoff(debtBal, apr, basePmt);
  const snowSim = simulatePayoff(debtBal, apr, basePmt + extraPmt);

  if (!baseSim.ok && !snowSim.ok) {
    els.debtWarning.textContent = baseSim.reason;
    els.debtWarning.classList.remove("hidden");
    els.debtStatsGrid.classList.add("hidden");
    return;
  }

  els.debtWarning.classList.add("hidden");
  els.debtStatsGrid.classList.remove("hidden");

  if (baseSim.ok) {
    els.baseDate.textContent = formatFutureMonth(baseSim.months);
    els.baseMonths.textContent = `${baseSim.months} months`;
  } else {
    els.baseDate.textContent = "Too Low";
    els.baseMonths.textContent = "Covers < interest";
  }

  if (snowSim.ok) {
    els.snowDate.textContent = formatFutureMonth(snowSim.months);
    els.snowMonths.textContent = `${snowSim.months} months`;
  }

  if (baseSim.ok && snowSim.ok) {
    const monthsSaved = Math.max(0, baseSim.months - snowSim.months);
    const interestSaved = Math.max(0, baseSim.interest - snowSim.interest);
    els.savedTime.textContent = `${monthsSaved} mo faster`;
    els.savedInterest.textContent = `${fmtMoney(sym, interestSaved)} saved`;
  } else if (snowSim.ok) {
    els.savedTime.textContent = "Payoff unlocked";
    els.savedInterest.textContent = `${fmtMoney(sym, snowSim.interest)} total int.`;
  }
}

[
  els.currency,
  els.frequency,
  els.paycheck,
  els.splitPreset,
  els.debtBalance,
  els.debtApr,
  els.debtPayment,
  els.extraSnowball,
].forEach((input) => input.addEventListener("input", updateCalculator));

els.printPlanBtn.addEventListener("click", () => window.print());

document.querySelectorAll("[data-checkout-link]").forEach((btn) => {
  btn.setAttribute("href", CHECKOUT_URL);
  btn.removeAttribute("target");
});

updateCalculator();
