// Text and table with the cloud forecast for the Christmas Eve supermoon (data/maan.json, see fetch-maan.mjs),
// for the [[live:maan-kort]] and [[live:maan-tabel]] tokens. Same file on both sites: lang 'nl' or 'en'.
import fs from 'node:fs';
import path from 'node:path';

const uk = ['London', 'Edinburgh'];
export const maan = lang => {
  const nl = lang === 'nl', nu = new Date().toISOString().slice(0, 10);
  // After 24 December the forecast is history: no old figures, only the next date.
  if (nu > '2026-12-24') return {
    kort: nl ? 'De supermaan van kerstavond 2026 is voorbij. De volgende volle maan, op 22 januari 2027, is opnieuw een supermaan.' : 'The Christmas Eve supermoon of 2026 has passed. The next full moon, on January 22, 2027, is a supermoon too.',
    tabel: ''
  };
  let m; try { m = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'maan.json'), 'utf8')); } catch { m = null; }
  if (!m) return { kort: nl ? 'De bewolkingsverwachting is nu niet beschikbaar.' : 'The cloud forecast is not available right now.', tabel: '' };
  const dag = new Date(`${m.opgehaald}T12:00:00Z`).toLocaleDateString(nl ? 'nl-NL' : 'en-US', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const p = Object.entries(m.plaatsen), en = xs => `${xs.slice(0, -1).join(', ')} ${nl ? 'en' : 'and'} ${xs.at(-1)}`;
  const gem = i => Math.round(p.reduce((a, [, v]) => a + v[i].gat, 0) / p.length);
  let kort;
  if (nl) {
    const span = i => { const xs = p.map(([, v]) => v[i].gat).sort((a, b) => a - b); return xs[0] === xs.at(-1) ? `${xs[0]}%` : `${xs[0]} tot ${xs.at(-1)}%`; };
    const a = gem(0), b = gem(1), slot = Math.abs(a - b) < 8 ? 'De twee avonden verschillen weinig.' : a > b ? 'De avond van 23 december maakt dus de meeste kans.' : 'Kerstavond maakt dus de meeste kans.';
    kort = `Volgens de verwachting van ${dag} is de kans op opklaringen ${span(0)} op de avond van 23 december en ${span(1)} op kerstavond, afhankelijk van de plaats. ${slot}`;
  } else {
    const us = p.filter(([n]) => !uk.includes(n)), best = i => en([...us].sort((x, y) => y[1][i].gat - x[1][i].gat).slice(0, 3).map(([n, v]) => `${n} (${v[i].gat}%)`));
    const slecht = en([...us].sort((x, y) => x[1][0].gat - y[1][0].gat).slice(0, 3).map(([n, v]) => `${n} (${v[0].gat}%)`));
    kort = `In the ${dag} forecast, ${best(0)} have the best chance of a break in the clouds on the evening of December 23, and ${slecht} the poorest. On Christmas Eve the best odds are in ${best(1)}.`;
  }
  const kop = nl ? ['Plaats', 'Bewolking 23 dec', 'Kans op opklaring 23 dec', 'Bewolking 24 dec', 'Kans op opklaring 24 dec'] : ['City', 'Clouds Dec 23', 'Chance of a break Dec 23', 'Clouds Dec 24', 'Chance of a break Dec 24'];
  const slug = n => (n === 'Washington' ? 'washington-dc' : n.toLowerCase().replace(/ /g, '-'));
  const link = n => { const d = nl ? `weer/${slug(n)}` : `weather/${slug(n)}`; return fs.existsSync(path.join(process.cwd(), d)) ? `<a href="../../${d}/">${n}</a>` : n; };
  const tabel = `<div class="sun-table-wrap"><table class="sun-table"><thead><tr>${kop.map(k => `<th>${k}</th>`).join('')}</tr></thead><tbody>${p.map(([n, v]) => `<tr><td>${link(n)}</td>${v.map(x => `<td>${x.wolk}%</td><td>${x.gat}%</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="rain-hint" style="margin-top:10px">${nl
    ? `Europees ECMWF-model via Open-Meteo, verwachting van ${dag}; ververst elke nacht. Bewolking: de middelste van 51 berekeningen, gemiddeld over 17.00 tot 23.00 uur. Kans op opklaring: het deel van de berekeningen met minstens één uur waarin hooguit de helft van de hemel bewolkt is.`
    : `European ECMWF model via Open-Meteo, forecast of ${dag}; refreshed every night. Clouds: the middle of 51 model runs, averaged over 5pm to 11pm local time. Chance of a break: the share of runs with at least one hour in which no more than half the sky is cloudy.`}</p>`;
  return { kort, tabel };
};
