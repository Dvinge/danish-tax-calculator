# danish-tax-calculator

Danish income tax and net pay for an employee, for the income years 2026 and 2027. Give it a gross salary, a
kommune and a few choices (kirkeskat, pension, ATP), and it returns every step of the calculation: AM-bidrag,
fradrag, bundskat, kommuneskat, kirkeskat, mellemskat, topskat, toptopskat, the marginal rate and the net pay.

Every rate and threshold comes from an official source (listed below), and the tests pin hand-computed worked
examples to the krone. Plain ES modules with no dependencies: the same files run in Node and in the browser.

It is the calculation behind [guldgris.dk](https://guldgris.dk), a free Danish salary and tax calculator.

## Install

```sh
npm install github:Dvinge/danish-tax-calculator#v1.1.0
```

Or copy `tax.mjs`, `marginal.mjs` and `kommuner.mjs` into your project.

## Usage

```js
import { calculateTax, annualize, getKommuneRates } from 'danish-tax-calculator';

const { kommune, kirke } = getKommuneRates('Aarhus', 2027); // 24.52 %, 0.74 %
const r = calculateTax({
  grossAnnual: annualize(40000, 'm'), // 40.000 kr. a month
  kommunePct: kommune,
  kirkePct: kirke,  // 0 if you are not in the church
  pensionPct: 0,    // your own pension share through the employer, % of gross
  employerPensionPct: 0, // the employer's own contribution, % of gross; leave out if unknown
  year: 2027,
  includeAtp: true, // full-time ATP
});
console.log(Math.round(r.net / 12)); // 26128 kr. a month
```

`calculateTax` returns annual amounts: `gross`, `pension`, `atp`, `am`, `personalIncome`, `beskaeftigelsesfradrag`,
`jobfradrag`, `pensionsfradrag`, `personfradrag`, `bundskat`, `kommuneskat`, `kirkeskat`, `mellemskatRate`, `mellemskat`, `topskat`,
`toptopskat`, `totalTax`, `net`, `effectiveRate` (%), `marginalRate` (% tax on the next krone) and `raise1000Net`
(what a 1.000 kr. monthly raise adds to monthly net pay).

Other exports:

- `RATES[2026]`, `RATES[2027]`: the rate tables, with source URLs and the date they were checked.
- `EXCLUDED_RULES`: what the calculation leaves out (Danish labels).
- `annualize(amount, 'm' | 'y' | 'h')` and `HOURS_PER_MONTH` (160,33).
- `marginalSteps({ kommunePct, kirkePct, year, maxMonthly })`: the marginal tax rate as steps by monthly pay, each
  with `from`, `to`, `rate` and a Danish `why`. `stepAt(steps, monthly)` finds the step for a salary.
- `KOMMUNER`, `KOMMUNE_AVG`, `findKommune(nameOrSlug)`, `getKommuneRates(nameOrSlug, year, includeChurch)`,
  `getKommuneStats(year)`: kommuneskat and kirkeskat for all 98 kommuner. An unknown name gives the national average.

## How it is calculated

Annual amounts, one employee, 18 or older, full time.

1. ATP: 99 kr. a month from the employee, 297 kr. in total with the employer's share (when ATP is on).
2. Pension: gross × pension %, the employee's own contribution paid through the employer. The employer's
   contribution (`employerPensionPct`) comes on top of gross and never reduces net pay.
3. AM-bidrag: 8 % of gross − pension − ATP. Personal income is that base minus AM-bidrag.
4. Beskæftigelsesfradrag and jobfradrag are computed on the AM-bidrag base plus own and employer's pension plus the
   total ATP (ligningsloven § 9 J and § 9 K).
5. Bundskat: 12,01 % of personal income above the personfradrag, minus any personfradrag value that kommuneskat and
   kirkeskat cannot use (personskatteloven § 9).
6. Kommuneskat and kirkeskat: the kommune's rates on personal income minus both fradrag, the ekstra pensionsfradrag and
   the personfradrag. The ekstra pensionsfradrag (ligningsloven § 9 L) is 12 % of your own contribution, the employer's
   contribution and the total ATP after AM-bidrag, up to one shared yearly cap.
7. Skatteloft (personskatteloven § 19): when bundskat + mellemskat + kommuneskat would pass 44,57 %, the mellemskat
   rate is cut. Kirkeskat does not count. Topskat and toptopskat are not capped.
8. Mellemskat, topskat and toptopskat on personal income above their thresholds.
9. Net pay = gross − pension − ATP − all taxes.

## Rates

| | 2026 | 2027 |
|---|---|---|
| AM-bidrag | 8 % | 8 % |
| Bundskat | 12,01 % | 12,01 % |
| Personfradrag | 54.100 | 55.700 |
| Beskæftigelsesfradrag 12,75 %, max | 63.300 | 65.200 |
| Jobfradrag 4,5 % over | 235.200 | 242.100 |
| Jobfradrag max | 3.100 | 3.200 |
| Ekstra pensionsfradrag 12 % of contributions, up to | 87.800 | 90.300 |
| Mellemskat 7,5 % over | 641.200 | 659.900 |
| Topskat 7,5 % over | 777.900 | 800.500 |
| Toptopskat 5 % over | 2.592.700 | 2.668.200 |
| Skatteloft | 44,57 % | 44,57 % |
| ATP, employee / total, per month | 99 / 297 | 99 / 297 |

The 2027 ATP amount is the 2026 amount until the 2027 rate is published. The tax agreement of 12 November 2026
(which would move the 2027 mellemskat threshold) is not used until it is enacted.

## What is not modelled

Befordringsfradrag, interest (rentefradrag and the 8 % nedslag), capital income, fringe benefits, transfer of unused
personfradrag between spouses, the under-18 personfradrag, rules for pensioners and seniors, the extra fradrag for
single parents, union and a-kasse fees, part-time ATP rates, and private pension outside the employer. The ekstra
pensionsfradrag leaves out the 32 % rate that applies in the last 15 years before folkepension age, and the yearly cap
on ratepension. A contribution to an aldersopsparing gives no deduction, so leave it out of the pension %. The result is
a calculation, not tax advice: your forskudsopgørelse at skat.dk is the authority.

Furesø and Ringkøbing-Skjern have parishes with their own kirkeskat. The data has one kirkeskat rate per kommune.

## Sources

| Data | Source | Checked | Reuse terms |
|---|---|---|---|
| Personskatteloven rates and thresholds | [svmn.dk: personskatteloven](https://svmn.dk/tal-og-metode/satser/satser-og-beloebsgraenser-i-lovgivningen/personskatteloven) | 2026-12-13 | None stated on the site. The amounts are set by law, and Danish law texts are not subject to copyright (ophavsretsloven § 9). |
| Beskæftigelsesfradrag, jobfradrag, ekstra pensionsfradrag | [svmn.dk: ligningsloven](https://svmn.dk/tal-og-metode/satser/satser-og-beloebsgraenser-i-lovgivningen/ligningsloven) | 2026-12-13 | As above. |
| AM-bidrag | [svmn.dk: arbejdsmarkedsbidragsloven](https://svmn.dk/tal-og-metode/satser/satser-og-beloebsgraenser-i-lovgivningen/arbejdsmarkedsbidragsloven) | 2026-12-13 | As above. |
| ATP | [virk.dk: ATP-satser](https://virk.dk/vejledning/atp/atp-arbejdsgiver/atp-satser/) | 2026-12-13 | None stated on the page. |
| Kommuneskat and kirkeskat, 98 kommuner and the national average, 2026 and 2027 | Danmarks Statistik, table [PSKAT](https://www.statistikbanken.dk/PSKAT) (raw rows in `data/pskat.csv`) | fetched 2026-12-13 | Free to use, commercially and non-commercially, with the source named; Danmarks Statistik states this matches CC BY 4.0 ([kildeangivelse](https://www.dst.dk/da/Statistik/brug-statistikken/kildeangivelse)). |

Kilde: Egne beregninger baseret på tal fra Danmarks Statistik (https://statistikbanken.dk/PSKAT).

The reuse terms were read on each site on 2026-12-20.

## Tests

```sh
node --test
```

The tests cover 14 worked examples (2026 and 2027; low, middle, top and toptop incomes; with and without pension
and kirkeskat; a cheap and an expensive kommune; each with and without ATP), the kommune rates against the raw
PSKAT rows, and the marginal steps for every kommune.

## License

MIT. See [LICENSE](LICENSE).
