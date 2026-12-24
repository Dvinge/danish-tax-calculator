import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculateTax, RATES, EXCLUDED_RULES, HOURS_PER_MONTH, annualize } from './tax.mjs';
import { marginalSteps, stepAt } from './marginal.mjs';
import { KOMMUNER, KOMMUNE_AVG, KOMMUNE_SOURCE, KOMMUNE_SOURCE_URL, KOMMUNE_FETCHED, findKommune, getKommuneRates, getKommuneStats } from './kommuner.mjs';
import * as index from './index.mjs';

const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');

// Worked examples computed by hand from the rate tables (S1–S4 in tax.mjs) and the PSKAT kommune rates.
// [kr./md, year, kommune %, kirke %, pension %, AM, beskæftigelsesfradrag, jobfradrag, bundskat, kommuneskat,
//  kirkeskat, mellemskat, mellemskat rate %, topskat, toptopskat, net kr./md, net kr./md without ATP]
const CASES = [
  [25000, 2027, 24.52, 0.74, 0, 23905, 38553, 2712, 26327, 43535, 1314, 0, 7.5, 0, 0, 16978, 17018],
  [40000, 2027, 24.52, 0.74, 0, 38305, 61503, 3200, 46215, 78393, 2366, 0, 7.5, 0, 0, 26128, 26170],
  [40000, 2027, 24.52, 0, 0, 38305, 61503, 3200, 46215, 78393, 0, 0, 7.5, 0, 0, 26325, 26368],
  [40000, 2027, 24.52, 0.74, 5, 36385, 61503, 3200, 43564, 72329, 2183, 0, 7.5, 0, 0, 25029, 25072],
  [65000, 2027, 24.52, 0.74, 0, 62305, 65200, 3200, 79363, 145162, 4381, 4246, 7.5, 0, 0, 40280, 40322],
  [65000, 2027, 26.3, 1.3, 0, 62305, 65200, 3200, 79363, 155700, 7696, 3544, 6.26, 0, 0, 39184, 39224],
  [90000, 2027, 26.3, 1.3, 0, 86305, 65200, 3200, 112511, 228288, 11284, 20821, 6.26, 14401, 0, 50434, 50467],
  [90000, 2027, 23.39, 0.8, 5, 81985, 65200, 3200, 106544, 190014, 6499, 21220, 7.5, 10675, 0, 50656, 50693],
  [250000, 2027, 24.04, 0, 0, 239905, 65200, 3200, 324655, 633313, 0, 157426, 7.5, 146881, 4535, 124341, 124374],
  [40000, 2026, 24.52, 0.74, 0, 38305, 61503, 3100, 46407, 78810, 2378, 0, 7.5, 0, 0, 26076, 26118],
  [65000, 2026, 26.3, 1.3, 0, 62305, 63300, 3100, 79555, 156646, 7743, 4714, 6.26, 0, 0, 38987, 39028],
  [25000, 2026, 23.39, 0, 0, 23905, 38553, 3023, 26519, 41830, 0, 0, 7.5, 0, 0, 17213, 17256],
  [90000, 2026, 24.52, 0.74, 5, 81985, 63300, 3100, 106736, 200076, 6038, 22622, 7.5, 12370, 0, 49582, 49617],
  [20000, 2027, 26.3, 1.3, 0, 19105, 30903, 12, 19697, 34900, 1725, 0, 6.26, 0, 0, 13615, 13654],
];

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.01, `${msg}: ${a} vs ${b}`);

CASES.forEach(([md, year, kommunePct, kirkePct, pensionPct, ...want], i) => {
  const [am, bf, jf, bund, kom, kir, mel, melRate, top, tt, net, netNoAtp] = want;
  test(`case ${i + 1}: ${md} kr./md ${year}, kommune ${kommunePct} %, kirke ${kirkePct} %, pension ${pensionPct} %`, () => {
    const input = { grossAnnual: md * 12, kommunePct, kirkePct, pensionPct, year };
    const r = calculateTax(input);
    const got = [r.am, r.beskaeftigelsesfradrag, r.jobfradrag, r.bundskat, r.kommuneskat, r.kirkeskat, r.mellemskat];
    assert.deepEqual(got.map(Math.round), [am, bf, jf, bund, kom, kir, mel]);
    near(r.mellemskatRate * 100, melRate, 'mellemskat rate');
    assert.deepEqual([r.topskat, r.toptopskat].map(Math.round), [top, tt]);
    assert.equal(r.atp, 99 * 12);
    assert.equal(Math.round(r.net / 12), net);
    near(r.pension + r.atp + r.totalTax + r.net, r.gross, 'invariant');

    const n = calculateTax({ ...input, includeAtp: false });
    assert.equal(n.atp, 0);
    assert.equal(Math.round(n.net / 12), netNoAtp);
    near(n.pension + n.atp + n.totalTax + n.net, n.gross, 'invariant without ATP');
  });
});

test('case 2 by hand: fradrag base is AM base + total ATP', () => {
  const r = calculateTax({ grossAnnual: 480000, kommunePct: 24.52, kirkePct: 0.74, year: 2027 });
  assert.equal(r.amBase, 478812);
  assert.equal(r.fradragBase, 478812 + 3564);
  assert.equal(Math.round(r.kommuneBase), 319711);
});

// LL § 9 L: 12 % of own contribution, employer's contribution and total ATP after AM-bidrag, on at most 87.800 (2026) / 90.300 (2027).
test('ekstra pensionsfradrag: own, employer and ATP share one cap', () => {
  for (const [md, pensionPct, employerPensionPct, base, bf, pf, net] of [
    [40000, 0, 0, 482376, 61502.94, 393.4656, 313532.81], // 3.564 × 0,92 × 12 %
    [40000, 0, 10, 530376, 65200, 5692.6656, 315805.26], // + 48.000 × 0,92 × 12 %, and beskæftigelsesfradrag reaches its max
    [40000, 5, 10, 530376, 65200, 8342.2656, 302623.77],
    [90000, 5, 10, 1190376, 65200, 10836, 600315.75], // (54.000 + 108.000 + 3.564) × 0,92 is over 90.300
  ]) {
    const r = calculateTax({ grossAnnual: md * 12, kommunePct: 24.52, kirkePct: 0.74, pensionPct, employerPensionPct, year: 2027 });
    const name = `${md} own ${pensionPct} % employer ${employerPensionPct} %`;
    near(r.fradragBase, base, `${name} base`);
    near(r.beskaeftigelsesfradrag, bf, `${name} beskæftigelsesfradrag`);
    near(r.pensionsfradrag, pf, `${name} pensionsfradrag`);
    near(r.net, net, `${name} net`);
    near(r.pension + r.atp + r.totalTax + r.net, r.gross, `${name}: the employer's contribution is not part of gross`);
  }
  const capped = calculateTax({ grossAnnual: 1200000, kommunePct: 25.07, pensionPct: 15, year: 2026 });
  near(capped.pensionsfradrag, 10536, '12 % of 87.800');
});

test('no employer pension given counts as 0', () => {
  const net = (employerPensionPct) => calculateTax({ grossAnnual: 480000, kommunePct: 24.52, employerPensionPct }).net;
  for (const v of [undefined, null, '', -5]) assert.equal(net(v), net(0), String(v));
  assert.equal(calculateTax({ grossAnnual: 480000, kommunePct: 24.52, includeAtp: false }).pensionsfradrag, 0);
});

test('zero and negative income give zeros, no NaN', () => {
  for (const grossAnnual of [0, -5, NaN]) {
    const r = calculateTax({ grossAnnual, kommunePct: 24.52, kirkePct: 0.74 });
    for (const [key, v] of Object.entries(r)) if (typeof v === 'number' && key !== 'year' && key !== 'personfradrag' && key !== 'mellemskatRate' && key !== 'raise1000Net') assert.equal(v, 0, key);
    assert.ok(r.raise1000Net > 0 && r.raise1000Net < 1000, 'a first 1.000 kr./md is still taxed, not NaN');
  }
});

test('every year has sources and a check date', () => {
  for (const R of Object.values(RATES)) {
    assert.deepEqual(Object.keys(R.sources), ['S1', 'S2', 'S3', 'S4']);
    assert.equal(R.checked, '2026-12-13');
  }
});

test('EXCLUDED_RULES lists what is not modelled', () => {
  assert.equal(EXCLUDED_RULES.length, 12);
  assert.ok(EXCLUDED_RULES.includes('befordringsfradrag'));
});

const aarhus = { kommunePct: 24.52, kirkePct: 0.74, year: 2027 };
const laesoe = { kommunePct: 26.3, kirkePct: 1.3, year: 2027 };

test('marginal rate and net of a 1.000 kr. raise', () => {
  for (const [monthly, place, netM, marginal, raise] of [
    [40000, aarhus, 26128, '39.1', 609],
    [65000, aarhus, null, '49.2', 508],
    [65000, laesoe, null, '50.2', 498], // skatteloft binds
    [90000, aarhus, null, '56.1', 439], // topskat
  ]) {
    const r = calculateTax({ ...place, grossAnnual: monthly * 12 });
    if (netM) {
      assert.equal(Math.round(r.net / 12), netM);
      assert.equal(r.effectiveRate.toFixed(1), '34.4');
    }
    assert.equal(r.marginalRate.toFixed(1), marginal, `${monthly} ${place.kommunePct}`);
    assert.equal(Math.round(r.raise1000Net), raise, `${monthly} ${place.kommunePct}`);
  }
  assert.equal(calculateTax({ ...aarhus, grossAnnual: 0 }).marginalRate, 0);
  // Employee pension is not tax.
  const p = calculateTax({ ...aarhus, grossAnnual: 480000, pensionPct: 5 });
  assert.ok(p.marginalRate < 39.1 && p.marginalRate > 35, String(p.marginalRate));
});

test('income below personfradrag pays only AM-bidrag', () => {
  const r = calculateTax({ ...aarhus, grossAnnual: 48000, includeAtp: false });
  assert.deepEqual([r.bundskat, r.kommuneskat, r.kirkeskat, r.highTax, r.am], [0, 0, 0, 0, 3840]);
});

// PSL § 9: personfradrag value that kommuneskat cannot use reduces bundskat. By hand, 2027, 25,07 %, no ATP:
// credit 55.700 × 37,08 % = 20.653,56; tax before it 12,01 % × P + 25,07 % × (P − the other fradrag).
test('unused personfradrag value reduces bundskat', () => {
  const at = (grossAnnual) => calculateTax({ grossAnnual, kommunePct: 25.07, year: 2027, includeAtp: false });
  const low = at(66800); // 20.652,67 before the credit
  assert.equal(low.bundskat + low.kommuneskat, 0);
  near(low.net, 61456, 'net 66.800');
  const r = at(68400); // 21.147,35 − 20.653,56
  near(r.bundskat + r.kommuneskat, 493.79, 'income tax 68.400');
  near(r.net, 62434.21, 'net 68.400');
  // Kirkeskat counts too, and the sum equals the § 9 formula across the whole range where the value is split.
  for (const year of [2026, 2027]) for (const kirkePct of [0, 0.74]) for (let g = 40000; g <= 90000; g += 500) {
    const x = calculateTax({ grossAnnual: g, kommunePct: 25.07, kirkePct, year }), R = RATES[year], l = (25.07 + kirkePct) / 100;
    const want = Math.max(0, R.bundskat * x.personalIncome + l * (x.personalIncome - x.beskaeftigelsesfradrag - x.jobfradrag - x.pensionsfradrag) - R.personfradrag * (R.bundskat + l));
    near(x.bundskat + x.kommuneskat + x.kirkeskat, want, `${year} ${g} kirke ${kirkePct}`);
  }
});

test('annualize', () => {
  assert.equal(annualize(40000, 'm'), 480000);
  assert.equal(annualize(480000, 'y'), 480000);
  assert.equal(annualize(250, 'h'), 250 * HOURS_PER_MONTH * 12);
  for (const [a, p] of [[-5, 'm'], [NaN, 'm'], ['x', 'y'], [100, 'w']]) assert.equal(annualize(a, p), 0);
});

test('kommune data matches the raw PSKAT rows in data/pskat.csv', () => {
  assert.equal(KOMMUNER.length, 98);
  assert.equal(new Set(KOMMUNER.map((k) => k.name)).size, 98);
  assert.equal(new Set(KOMMUNER.map((k) => k.slug)).size, 98);
  for (const k of KOMMUNER) {
    assert.match(k.slug, /^[a-z-]+$/, k.slug);
    for (const f of ['k2026', 'c2026', 'k2027', 'c2027']) assert.ok(Number.isFinite(k[f]), `${k.name} ${f}`);
  }
  const csv = {};
  for (const [omr, pct, tid, v] of read('data/pskat.csv').trim().split('\n').slice(1).map((l) => l.split(';'))) {
    const f = { 'Kommunal udskrivningsprocent': 'k', Kirkeskatteprocent: 'c' }[pct]; // skip Grundskyldspromille
    if (f) (csv[omr] ??= {})[f + tid] = Number(v.replace(',', '.'));
  }
  for (const k of KOMMUNER) for (const f of ['k2026', 'c2026', 'k2027', 'c2027']) assert.equal(k[f], csv[k.name][f], `${k.name} ${f}`);
  for (const y of [2026, 2027]) assert.deepEqual(KOMMUNE_AVG[y], { kommune: csv['Hele landet']['k' + y], kirke: csv['Hele landet']['c' + y] });
  assert.equal(KOMMUNE_SOURCE, 'Danmarks Statistik (PSKAT)');
  assert.equal(KOMMUNE_SOURCE_URL, 'https://www.statistikbanken.dk/PSKAT');
  assert.equal(KOMMUNE_FETCHED, '2026-12-13');
});

test('kommune lookups and spot values', () => {
  const at = (q, y) => { const r = getKommuneRates(q, y); return [r.kommune, r.kirke]; };
  assert.deepEqual(at('Aarhus', 2027), [24.52, 0.74]);
  assert.deepEqual(at('København', 2027), [23.39, 0.8]);
  assert.deepEqual(at('Gentofte', 2027), [24.04, 0.4]);
  assert.deepEqual(at('Gentofte', 2026), [24.14, 0.38]);
  assert.deepEqual(at('Læsø', 2027), [26.3, 1.3]);
  for (const [q, name] of [['Aarhus', 'Aarhus'], ['aarhus', 'Aarhus'], ['København', 'København'], ['koebenhavn', 'København'],
    ['KØBENHAVN', 'København'], ['Læsø', 'Læsø'], ['laesoe', 'Læsø'], ['ringkoebing-skjern', 'Ringkøbing-Skjern'], ['aeroe', 'Ærø'],
    ['lyngby-taarbaek', 'Lyngby-Taarbæk']]) assert.equal(findKommune(q)?.name, name, q);
  for (const q of ['avg', 'landsgennemsnit', '', null, undefined, 'Atlantis']) assert.equal(findKommune(q), null, String(q));
  assert.deepEqual(getKommuneRates('aarhus', 2027, false), { name: 'Aarhus', slug: 'aarhus', isAvg: false, year: 2027, kommune: 24.52, kirke: 0 });
  assert.deepEqual(getKommuneRates('avg', 2027, true), { name: 'Landsgennemsnit', slug: 'avg', isAvg: true, year: 2027, kommune: 25.07, kirke: 0.87 });
  for (const q of ['landsgennemsnit', '', 'Atlantis']) assert.equal(getKommuneRates(q, 2026).kommune, 25.05);
});

test('kommune stats', () => {
  const s = getKommuneStats(2027);
  assert.equal(s.count, 98);
  assert.equal(s.minKommune.name, 'København');
  assert.equal(s.minKommune.kommune, 23.39);
  assert.equal(s.maxKommune.kommune, 26.3);
  assert.equal(s.maxKommuneCount, KOMMUNER.filter((k) => k.k2027 === 26.3).length);
  assert.equal(s.skatteloftCappedCount, 75);
  assert.equal(getKommuneStats(2026).skatteloftCappedCount, 75);
  assert.equal(s.minKirke.kirke, Math.min(...KOMMUNER.map((k) => k.c2027)));
  assert.equal(s.maxKirke.kirke, Math.max(...KOMMUNER.map((k) => k.c2027)));
  // the cap threshold is the one the engine's skatteloft implies
  const R = RATES[2027];
  assert.ok(Math.abs((R.skatteloft - R.bundskat - R.mellemskatRate) * 100 - 25.06) < 1e-9);
});

test('modules are browser-safe: no imports beyond each other, no Node APIs', () => {
  for (const f of ['tax.mjs', 'marginal.mjs', 'kommuner.mjs']) {
    const src = read(f);
    assert.doesNotMatch(src, /\brequire\(|node:|\bprocess\.|['"](fs|path)['"]/, f);
    for (const m of src.matchAll(/\bfrom '([^']+)'/g)) assert.match(m[1], /^\.\/[a-z]+\.mjs$/, f);
  }
  for (const k of ['calculateTax', 'annualize', 'RATES', 'EXCLUDED_RULES', 'HOURS_PER_MONTH', 'marginalSteps', 'stepAt', 'KOMMUNER', 'getKommuneRates']) assert.ok(k in index, k);
});

test('marginalSteps: national average 2027, hand-checked', () => {
  const R = RATES[2027], k = KOMMUNE_AVG[2027].kommune; // 25,07 %
  const steps = marginalSteps({ kommunePct: k, year: 2027, maxMonthly: 260000 }); // toptopskat starts at ~222.400 kr./md
  // Hand check: 8 + 0,92 × (12,01 + 25,07) = 42,11; −12,75 % × 25,07 while beskæftigelsesfradrag grows = 38,92; −4,5 % × 25,07 jobfradrag = 37,79.
  assert.deepEqual(steps.map((s) => s.rate), [8, 38.92, 37.79, 38.92, 42.11, 49, 55.9, 60.5]);
  // Fradrag ceiling: 65.200 / 0,1275 = 511.373 kr. fradrag base = gross − 1.188 + 3.564 → 508.997 kr./år = 42.417 kr./md.
  const ceiling = steps[4].from;
  assert.equal(ceiling, Math.ceil((R.beskaeftigelsesfradragMax / R.beskaeftigelsesfradragRate - (R.atpTotalMonthly - R.atpEmployeeMonthly) * 12) / 12));
  assert.equal(steps[5].from, 59873); // mellemskat starts
  assert.equal(stepAt(steps, 50000), steps[4]);
  assert.equal(stepAt(steps, 0), steps[0]);
  for (const s of steps) assert.equal(typeof s.why, 'string');
  // Pension moves mellemskat up but not the fradrag ceiling (the fradrag base includes own pension).
  const m = (md, p) => calculateTax({ grossAnnual: md * 12, kommunePct: k, pensionPct: p, year: 2027 }).marginalRate;
  for (const p of [5, 10]) assert.ok(m(ceiling + 20, p) - m(ceiling - 20, p) > 2, `pension ${p} %`);
  // Copenhagen in the 42.400–59.900 band: 8 + 0,92 × (12,01 + 23,39) = 40,57.
  assert.equal(stepAt(marginalSteps({ kommunePct: 23.39 }), 50000).rate, 40.57);
});

test('marginalSteps: float noise at an exact half-hundredth does not split a step', () => {
  for (const year of [2026, 2027]) { // Guldborgsund + kirke: 8 + 0,92 × 12,01 + 26,96 × (0,92 − 0,1275) = 40,415 %
    const s = marginalSteps({ kommunePct: 25.8, kirkePct: 1.16, year, maxMonthly: 260000 });
    assert.ok(s.length <= 12, `${year}: ${s.length} steps`);
    assert.deepEqual([s[1].rate, s[3].rate], [40.42, 40.42], String(year)); // from ~6.000 kr./md and again after jobfradrag
  }
  // Every kommune and the average, with and without kirkeskat, both years.
  for (const year of [2026, 2027]) for (const [k, c] of [[KOMMUNE_AVG[year].kommune, KOMMUNE_AVG[year].kirke], ...KOMMUNER.map((x) => [x[`k${year}`], x[`c${year}`]])]) {
    for (const kirkePct of [0, c]) {
      const s = marginalSteps({ kommunePct: k, kirkePct, year });
      s.slice(1).forEach((x, i) => assert.ok(Math.abs(x.rate - s[i].rate) > 0.011, `${year} ${k}/${kirkePct}: ${s[i].rate} → ${x.rate} at ${x.from}`));
    }
  }
});

test('README example: 40.000 kr./md in Aarhus with kirkeskat, 2027, ATP on → 26.128 kr./md', () => {
  const { kommune, kirke } = getKommuneRates('Aarhus', 2027);
  const r = calculateTax({ grossAnnual: annualize(40000, 'm'), kommunePct: kommune, kirkePct: kirke, year: 2027 });
  assert.equal(Math.round(r.net / 12), 26128);
});
