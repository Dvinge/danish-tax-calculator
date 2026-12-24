// Danish income tax and net pay for an employee, 18+, full time. Annual amounts. No imports: runs in Node and the browser.
// Sources: S1–S4 below (Skatte- og Vækstministeriet's rate tables and virk.dk for ATP), checked on CHECKED.

const S1 = 'https://svmn.dk/tal-og-metode/satser/satser-og-beloebsgraenser-i-lovgivningen/personskatteloven';
const S2 = 'https://svmn.dk/tal-og-metode/satser/satser-og-beloebsgraenser-i-lovgivningen/ligningsloven';
const S3 = 'https://svmn.dk/tal-og-metode/satser/satser-og-beloebsgraenser-i-lovgivningen/arbejdsmarkedsbidragsloven';
const S4 = 'https://virk.dk/vejledning/atp/atp-arbejdsgiver/atp-satser/';
const CHECKED = '2026-12-13';
const SOURCES = { S1, S2, S3, S4 };

const common = {
  am: 0.08, // S3, AMBL § 1
  bundskat: 0.1201, // S1, PSL § 6
  beskaeftigelsesfradragRate: 0.1275, // S2, LL § 9 J
  jobfradragRate: 0.045, // S2, LL § 9 K
  pensionsfradragRate: 0.12, // S2, LL § 9 L; 32 % in the last 15 years before folkepension age is not modelled (checked 2026-12-24)
  mellemskatRate: 0.075, // S1, PSL § 7
  topskatRate: 0.075, // S1, PSL § 7 a
  toptopskatRate: 0.05, // S1, PSL § 8
  skatteloft: 0.4457, // S1, PSL § 19
  atpEmployeeMonthly: 99, // S4, A-sats full time; 2027 to be re-checked in January 2027
  atpTotalMonthly: 297, // S4, employee + employer
  sources: SOURCES,
  checked: CHECKED,
};

export const RATES = {
  2026: {
    ...common, year: 2026,
    personfradrag: 54100, beskaeftigelsesfradragMax: 63300,
    jobfradragLimit: 235200, jobfradragMax: 3100, pensionsfradragBaseMax: 87800,
    mellemskatLimit: 641200, topskatLimit: 777900, toptopskatLimit: 2592700,
  },
  2027: {
    ...common, year: 2027,
    personfradrag: 55700, beskaeftigelsesfradragMax: 65200,
    jobfradragLimit: 242100, jobfradragMax: 3200, pensionsfradragBaseMax: 90300,
    mellemskatLimit: 659900, topskatLimit: 800500, toptopskatLimit: 2668200,
  },
};

// What the calculation does not include (Danish labels).
export const EXCLUDED_RULES = [
  'befordringsfradrag',
  'renter (rentefradrag og nedslag på 8 %)',
  'kapitalindkomst',
  'personalegoder',
  'ægtefælleoverførsel',
  'personfradrag under 18 år',
  'regler for pensionister og seniorer',
  'ekstra fradrag for enlige forsørgere',
  'fagforening og a-kasse',
  'ATP for deltid',
  'privat pension uden om arbejdsgiveren',
  'ekstra pensionsfradrag på 32 % tæt på folkepensionsalderen',
];

const pos = (n) => Math.max(0, n);

function compute({ grossAnnual, kommunePct, kirkePct = 0, pensionPct = 0, employerPensionPct = 0, year = 2027, includeAtp = true }) {
  const R = RATES[year];
  if (!R) throw new Error(`no rates for ${year}`);
  const gross = pos(Number(grossAnnual) || 0);
  const k = (Number(kommunePct) || 0) / 100, kirke = (Number(kirkePct) || 0) / 100;
  const pct = Math.min(100, pos(Number(pensionPct) || 0)) / 100;

  // 1–3. ATP only on a positive wage; it can never exceed what is left after pension.
  const pension = gross * pct;
  // The employer's contribution comes on top of gross: it only raises the fradrag, never lowers net.
  const employerPension = gross * Math.min(100, pos(Number(employerPensionPct) || 0)) / 100;
  const atp = includeAtp && gross > 0 ? Math.min(R.atpEmployeeMonthly * 12, gross - pension) : 0;
  const atpTotal = atp ? R.atpTotalMonthly * 12 : 0;
  const amBase = gross - pension - atp;
  const am = amBase * R.am;
  const personalIncome = amBase - am;

  // 4. Fradrag base includes own and employer's pension and the total ATP (LL § 9 J, stk. 1).
  const fradragBase = amBase + pension + employerPension + atpTotal;
  const beskaeftigelsesfradrag = Math.min(fradragBase * R.beskaeftigelsesfradragRate, R.beskaeftigelsesfradragMax);
  const jobfradrag = Math.min(pos(fradragBase - R.jobfradragLimit) * R.jobfradragRate, R.jobfradragMax);
  // LL § 9 L: own contribution, employer's contribution and total ATP, after AM-bidrag.
  const pensionsfradrag = Math.min((pension + employerPension + atpTotal) * (1 - R.am), R.pensionsfradragBaseMax) * R.pensionsfradragRate;

  // 5–6.
  const personfradrag = R.personfradrag;
  const localIncome = personalIncome - beskaeftigelsesfradrag - jobfradrag - pensionsfradrag;
  const kommuneBase = pos(localIncome - personfradrag);
  // PSL § 9: personfradrag value that kommune- and kirkeskat cannot use reduces bundskat.
  const unusedLocal = pos(personfradrag - pos(localIncome)) * (k + kirke);
  const bundskat = pos(pos(personalIncome - personfradrag) * R.bundskat - unusedLocal);
  const kommuneskat = kommuneBase * k;
  const kirkeskat = kommuneBase * kirke;

  // 7–8. Skatteloft cuts the mellemskat rate (kirkeskat does not count); topskat and toptopskat are not capped.
  const mellemskatRate = pos(R.mellemskatRate - pos(R.bundskat + R.mellemskatRate + k - R.skatteloft));
  const mellemskat = pos(personalIncome - R.mellemskatLimit) * mellemskatRate;
  const topskat = pos(personalIncome - R.topskatLimit) * R.topskatRate;
  const toptopskat = pos(personalIncome - R.toptopskatLimit) * R.toptopskatRate;

  // 9.
  const highTax = mellemskat + topskat + toptopskat;
  const totalTax = am + bundskat + kommuneskat + kirkeskat + highTax;
  const net = gross - pension - atp - totalTax;
  return {
    year, gross, pension, atp, amBase, am, personalIncome, fradragBase, beskaeftigelsesfradrag, jobfradrag, pensionsfradrag,
    personfradrag, kommuneBase, bundskat, kommuneskat, kirkeskat, mellemskatRate, mellemskat, topskat, toptopskat,
    highTax, totalTax, net, effectiveRate: gross > 0 ? (100 * totalTax) / gross : 0,
  };
}

// Finite differences on the same inputs, so every fradrag, bracket and skatteloft counts.
export function calculateTax(input) {
  const r = compute(input);
  const next = compute({ ...input, grossAnnual: r.gross + 100 });
  const raised = compute({ ...input, grossAnnual: r.gross + 12000 });
  // Tax only: employee pension and ATP are not tax.
  r.marginalRate = r.gross > 0 ? next.totalTax - r.totalTax : 0;
  r.raise1000Net = (raised.net - r.net) / 12;
  return r;
}

export const HOURS_PER_MONTH = 160.33;
const PER_YEAR = { m: 12, y: 1, h: HOURS_PER_MONTH * 12 };

export function annualize(amount, period) {
  const n = Number(amount);
  return Number.isFinite(n) && n > 0 && PER_YEAR[period] ? n * PER_YEAR[period] : 0;
}
