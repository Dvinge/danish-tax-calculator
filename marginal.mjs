// Marginal tax steps: the tax on the next krone, by monthly pay. Steps come from calculateTax, never typed in.
import { RATES, calculateTax } from './tax.mjs';

const SAMPLE = 10; // kr./md between samples
const FROM = 1000; // below this, part-year ATP makes the full-time line meaningless; the first step starts at 0

// Why the rate is what it is on a step (Danish).
const why = (r, R) =>
  r.personalIncome <= r.personfradrag ? 'Kun AM-bidrag: du er under personfradraget'
    : r.kommuneBase <= 0 ? 'AM-bidrag og bundskat; fradragene dækker kommuneskatten'
    : r.toptopskat > 0 ? 'Toptopskat kommer oveni'
    : r.topskat > 0 ? 'Topskat kommer oveni'
    : r.mellemskat > 0 ? 'Mellemskat kommer oveni'
    : r.jobfradrag > 0 && r.jobfradrag < R.jobfradragMax ? 'Job- og beskæftigelsesfradraget vokser'
    : r.beskaeftigelsesfradrag < R.beskaeftigelsesfradragMax ? 'Beskæftigelsesfradraget vokser'
    : 'Beskæftigelsesfradraget er brugt op';

// Steps of equal marginal rate (tax of the next krone, in %) by monthly pay, full time, ATP on, no pension.
// Each start is bisected to the whole krone a month where the rate changes.
export function marginalSteps({ kommunePct, kirkePct = 0, year = 2027, maxMonthly = 100000 }) {
  const R = RATES[year];
  const at = (md) => calculateTax({ grossAnnual: md * 12, kommunePct, kirkePct, year, includeAtp: true });
  const tax = (g) => calculateTax({ grossAnnual: g, kommunePct, kirkePct, year, includeAtp: true }).totalTax;
  // +1 kr. a year; toFixed(8) (true rates have ≤ 8 decimals) so float noise at a half-hundredth (40,415 %) always rounds alike
  const rate = (md) => Math.round(Number((tax(md * 12 + 1) - tax(md * 12)).toFixed(8)) * 10000) / 100;
  const steps = [{ from: 0, rate: rate(FROM) }];
  for (let md = FROM + SAMPLE, prev = FROM; md <= maxMonthly; prev = md, md += SAMPLE) {
    const r = rate(md);
    if (r === steps.at(-1).rate) continue;
    let lo = prev, hi = md; // rate(lo) is the old rate, rate(hi) the new one
    while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); if (rate(mid) === steps.at(-1).rate) lo = mid; else hi = mid; }
    steps.push({ from: hi, rate: r });
  }
  steps.forEach((s, i) => { s.to = steps[i + 1]?.from ?? maxMonthly; s.why = why(at(Math.max(FROM, (s.from + s.to) / 2)), R); });
  return steps;
}

export const stepAt = (steps, md) => steps.findLast((s) => md >= s.from) ?? steps[0];

