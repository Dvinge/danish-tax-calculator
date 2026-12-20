// Kommune and kirke rates per kommune from Danmarks Statistik table PSKAT (raw rows in data/pskat.csv). No imports.
export const KOMMUNE_SOURCE = 'Danmarks Statistik (PSKAT)';
export const KOMMUNE_SOURCE_URL = 'https://www.statistikbanken.dk/PSKAT';
export const KOMMUNE_FETCHED = '2026-12-13';

// Hele landet (weighted national average, from PSKAT).
export const KOMMUNE_AVG = { 2026: { kommune: 25.05, kirke: 0.87 }, 2027: { kommune: 25.07, kirke: 0.87 } };

// Skatteloft (PSL § 19): above 44,57 − 12,01 − 7,5 = 25,06 % kommuneskat the mellemskat rate is cut.
const SKATTELOFT_KOMMUNE = 25.06;

// [name, kommune 2026, kirke 2026, kommune 2027, kirke 2027], from data/pskat.csv (Danish sort order).
const ROWS = [["Aabenraa",25.6,0.95,25.6,0.95],["Aalborg",25.6,0.98,25.6,0.98],["Aarhus",24.52,0.74,24.52,0.74],["Albertslund",25.6,0.8,25.6,0.8],["Allerød",25.3,0.58,25.3,0.58],["Assens",26.1,0.98,26.1,0.98],["Ballerup",25.5,0.75,25.5,0.8],["Billund",24.0,0.89,24.0,0.89],["Bornholm",26.2,0.93,26.2,0.93],["Brøndby",24.3,0.8,24.3,0.8],["Brønderslev",26.3,1.06,26.3,1.06],["Dragør",24.8,0.61,24.8,0.61],["Egedal",25.7,0.76,25.7,0.76],["Esbjerg",26.1,0.81,26.1,0.81],["Faaborg-Midtfyn",26.1,1.05,26.1,1.05],["Fanø",26.1,1.14,26.1,1.14],["Favrskov",25.7,0.96,25.7,0.96],["Faxe",25.8,1.08,25.8,1.08],["Fredensborg",25.3,0.64,25.9,0.64],["Fredericia",25.5,0.88,25.5,0.88],["Frederiksberg",24.5,0.5,24.5,0.5],["Frederikshavn",26.2,1.03,26.2,1.03],["Frederikssund",25.6,0.96,25.5,0.96],["Furesø",24.88,0.7,24.88,0.7],["Gentofte",24.14,0.38,24.04,0.4],["Gladsaxe",23.6,0.75,23.5,0.75],["Glostrup",24.6,0.8,24.6,0.8],["Greve",24.59,0.81,24.59,0.81],["Gribskov",25.4,0.85,25.4,0.85],["Guldborgsund",25.8,1.16,25.8,1.16],["Haderslev",26.3,0.95,26.3,0.95],["Halsnæs",25.7,0.85,25.7,0.85],["Hedensted",25.52,0.98,25.52,0.98],["Helsingør",25.82,0.63,25.82,0.74],["Herlev",23.7,0.8,23.7,0.8],["Herning",25.4,0.99,25.4,0.99],["Hillerød",25.6,0.69,25.6,0.69],["Hjørring",26.21,1.19,26.3,1.19],["Holbæk",25.3,0.96,25.3,0.96],["Holstebro",25.5,1.08,26.0,1.08],["Horsens",25.69,0.79,25.69,0.79],["Hvidovre",25.4,0.72,25.4,0.72],["Høje-Taastrup",24.6,0.8,24.6,0.8],["Hørsholm",23.7,0.62,24.4,0.64],["Ikast-Brande",25.1,0.97,25.1,0.97],["Ishøj",25.0,0.9,25.0,0.9],["Jammerbugt",25.7,1.2,25.7,1.2],["Kalundborg",24.2,1.01,24.6,1.01],["Kerteminde",26.1,0.98,26.1,0.98],["Kolding",25.5,0.92,25.5,0.92],["København",23.39,0.8,23.39,0.8],["Køge",25.26,0.87,25.26,0.87],["Langeland",26.3,1.14,26.3,1.14],["Lejre",25.31,1.05,25.31,1.05],["Lemvig",25.7,1.27,25.7,1.27],["Lolland",26.3,1.23,26.3,1.23],["Lyngby-Taarbæk",24.38,0.6,24.38,0.62],["Læsø",26.3,1.3,26.3,1.3],["Mariagerfjord",25.9,1.15,25.9,1.15],["Middelfart",25.8,0.9,25.8,0.9],["Morsø",25.8,1.2,26.05,1.2],["Norddjurs",26.0,1.0,26.0,1.0],["Nordfyns",26.0,1.04,26.0,1.04],["Nyborg",26.3,1.0,26.3,1.0],["Næstved",25.0,0.98,25.0,0.98],["Odder",25.1,0.95,25.6,0.95],["Odense",25.5,0.68,25.5,0.68],["Odsherred",26.3,0.98,26.3,0.98],["Randers",26.0,0.89,26.0,0.89],["Rebild",25.83,1.2,25.83,1.2],["Ringkøbing-Skjern",25.0,1.05,25.0,1.05],["Ringsted",26.1,0.95,26.1,0.95],["Roskilde",25.2,0.84,25.2,0.84],["Rudersdal",23.47,0.57,23.47,0.56],["Rødovre",25.7,0.72,25.7,0.72],["Samsø",25.9,1.2,25.9,1.2],["Silkeborg",25.5,0.94,25.5,0.94],["Skanderborg",26.0,0.86,26.0,0.86],["Skive",25.5,1.09,25.5,1.09],["Slagelse",26.1,0.96,26.1,0.96],["Solrød",24.99,0.84,24.99,0.84],["Sorø",26.3,0.95,26.3,0.95],["Stevns",26.0,1.1,26.0,1.1],["Struer",25.3,1.2,25.3,1.2],["Svendborg",26.3,1.02,26.3,1.02],["Syddjurs",25.9,0.98,25.9,0.98],["Sønderborg",25.7,0.91,25.7,0.91],["Thisted",25.5,1.27,25.5,1.27],["Tønder",25.3,1.16,25.3,1.16],["Tårnby",24.1,0.61,24.1,0.61],["Vallensbæk",25.6,0.8,25.6,0.8],["Varde",25.1,0.95,25.1,0.95],["Vejen",25.8,1.06,25.8,1.06],["Vejle",23.4,0.89,23.4,0.89],["Vesthimmerlands",26.3,1.18,26.3,1.18],["Viborg",25.5,0.93,25.7,0.93],["Vordingborg",26.3,1.02,26.3,1.02],["Ærø",26.1,1.07,26.1,1.2]];

const slugify = (s) => s.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'oe').replace(/å/g, 'aa').replace(/\s+/g, '-');

export const KOMMUNER = ROWS.map(([name, k2026, c2026, k2027, c2027]) => ({ name, slug: slugify(name), k2026, c2026, k2027, c2027 }));

export function findKommune(query) {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return null;
  return KOMMUNER.find((k) => k.name.toLowerCase() === q || k.slug === q || k.slug === slugify(q)) ?? null;
}

export function getKommuneRates(nameOrSlug, year = 2027, includeChurch = true) {
  const k = findKommune(nameOrSlug);
  const r = k ? { kommune: k['k' + year], kirke: k['c' + year] } : KOMMUNE_AVG[year];
  return { name: k ? k.name : 'Landsgennemsnit', slug: k ? k.slug : 'avg', isAvg: !k, year, kommune: r.kommune, kirke: includeChurch ? r.kirke : 0 };
}

export function getKommuneStats(year = 2027) {
  const rows = KOMMUNER.map((k) => ({ name: k.name, slug: k.slug, kommune: k['k' + year], kirke: k['c' + year] }));
  const by = (f, d) => rows.reduce((a, b) => (d * (f(b) - f(a)) > 0 ? b : a));
  const maxKommune = by((r) => r.kommune, 1);
  return {
    count: rows.length,
    avg: KOMMUNE_AVG[year],
    minKommune: by((r) => r.kommune, -1),
    maxKommune,
    maxKommuneCount: rows.filter((r) => r.kommune === maxKommune.kommune).length,
    minKirke: by((r) => r.kirke, -1),
    maxKirke: by((r) => r.kirke, 1),
    skatteloftCappedCount: rows.filter((r) => r.kommune > SKATTELOFT_KOMMUNE).length,
  };
}
