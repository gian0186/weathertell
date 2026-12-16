// Text and tables about snow in the Alps for the [[live:alpen-...]] tokens in blog posts (data/alpen.json, see fetch-alpen.mjs).
// Same file on both sites: lang 'nl' (weersvooruitzicht.nl) or 'en' (weathertell.com).
import fs from 'node:fs';
import path from 'node:path';

const stations = [['geosphere:14305', 'Galzig (St. Anton)', 2079], ['slf:ATT2', 'Lac des Vaux (Verbier)', 2550], ['slf:WFJ2', 'Weissfluhjoch (Davos)', 2536], ['slf:TIT2', 'Titlisboden (Engelberg)', 2149], ['slf:GOS3', 'Gütsch (Andermatt)', 2209], ['slf:GOR2', 'Gornergrat (Zermatt)', 2953], ['slf:MAE2', 'Itramen (Grindelwald)', 2162], ['slf:ZER4', 'Stafelalp (Zermatt)', 2408], ['slf:SAA4', 'Gibidum (Saas)', 2680], ['slf:BEV2', 'Valetta (Engadin)', 2512], ['slf:SLF2', { nl: 'Davos (dorp)', en: 'Davos (village)' }, 1563], ['geosphere:83', { nl: 'Saalbach (dorp)', en: 'Saalbach (village)' }, 975], ['geosphere:119', { nl: 'St. Anton (dorp)', en: 'St. Anton (village)' }, 1304], ['geosphere:118', 'Kitzbühel', 772], ['geosphere:61', 'Mayrhofen', 640]];
const landen = { nl: ['Oostenrijk', 'Zwitserland', 'Frankrijk', 'Italië', 'Duitsland'], en: ['Austria', 'Switzerland', 'France', 'Italy', 'Germany'] };
const land = { 1: 'zermatt davos st-moritz grindelwald verbier saas-fee laax andermatt engelberg wengen', 2: 'val-thorens tignes val-d-isere chamonix les-deux-alpes meribel courchevel la-plagne alpe-d-huez', 3: 'cortina-d-ampezzo livigno val-gardena cervinia courmayeur', 4: 'garmisch-partenkirchen oberstdorf' };
const landVan = slug => Number((Object.entries(land).find(([, s]) => s.split(' ').includes(slug)) || [0])[0]);

export const alpen = lang => {
  let a; try { a = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'alpen.json'), 'utf8')); } catch { a = null; }
  const nl = lang === 'nl';
  const datum = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString(nl ? 'nl-NL' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const oud = !a || (Date.now() - Date.parse(a.opgehaald)) / 864e5 > 4;
  if (oud) { const t = nl ? 'De nieuwste sneeuwcijfers staan op onze pagina\'s per skigebied.' : 'The latest snow figures are on our ski resort pages.'; return { kort: t, gemeten: '', verwachting: '', bijgewerkt: a ? datum(a.opgehaald) : '' }; }
  const cm = v => nl ? `${v} cm` : `${v} cm (${Math.round(v / 2.54)} in)`, hoogte = v => nl ? `${v.toLocaleString('nl-NL')} m` : `${v.toLocaleString('en-US')} m (${(Math.round(v * 3.2808 / 100) * 100).toLocaleString('en-US')} ft)`;
  const tabel = (kop, rijen) => `<div class="sun-table-wrap"><table class="sun-table"><thead><tr>${kop.map(k => `<th>${k}</th>`).join('')}</tr></thead><tbody>${rijen.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const m = stations.filter(s => a.metingen[s[0]]).map(([id, n, h]) => ({ n: typeof n === 'string' ? n : n[lang], h, ...a.metingen[id] }));
  const hoog = m.filter(x => x.h >= 2000).sort((x, y) => y.hs - x.hs), map = nl ? 'wintersport' : 'ski-resorts';
  const g5 = [...a.gebieden].sort((x, y) => y.s5 - x.s5 || y.s14 - x.s14), top = g5.slice(0, 3);
  const en = xs => `${xs.slice(0, -1).join(', ')} ${nl ? 'en' : 'and'} ${xs.at(-1)}`, dag = datum(a.opgehaald);
  const kort = `${nl ? `Boven 2.000 meter ligt op de meetpunten ${hoog.at(-1).hs} tot ${hoog[0].hs} cm sneeuw, het meest bij ${hoog[0].n}.` : `Above 2,000 m (6,600 ft) the stations measure ${hoog.at(-1).hs} to ${hoog[0].hs} cm of snow (${Math.round(hoog.at(-1).hs / 2.54)} to ${Math.round(hoog[0].hs / 2.54)} in), the most at ${hoog[0].n}.`} ${top[0].s5 >= 5 ? (nl ? `De komende vijf dagen valt volgens het model de meeste nieuwe sneeuw bij ${en(top.map(x => `${x.naam} (${x.s5} cm)`))}.` : `Over the next five days the model has the most new snow at ${en(top.map(x => `${x.naam} (${cm(x.s5).replace(/[()]/g, '').replace(' cm ', ' cm, ')})`))}.`) : (nl ? 'De komende vijf dagen valt er volgens het model nauwelijks nieuwe sneeuw.' : 'The model has hardly any new snow over the next five days.')}`;
  return {
    kort, bijgewerkt: dag,
    gemeten: `${tabel(nl ? ['Meetstation', 'Hoogte', 'Sneeuwhoogte'] : ['Station', 'Height', 'Snow depth'], m.map(x => [x.n, hoogte(x.h), cm(x.hs)]))}<p class="rain-hint" style="margin-top:10px">${nl ? `Metingen van de Zwitserse SLF en GeoSphere Austria, opgehaald op ${dag}; ververst elke nacht. Een meetstation meet op één plek en zegt niet precies hoeveel sneeuw er op de piste ligt. Meer metingen: <a href="../../sneeuwhoogte-alpen/">sneeuwhoogte in de Alpen</a>.` : `Readings from the Swiss SLF and GeoSphere Austria, retrieved on ${dag}; refreshed every night. A station measures at one spot and does not tell you exactly how much snow is on the piste. More readings: <a href="../../snow-depth/">measured snow depth</a>.`}</p>`,
    verwachting: `${tabel(nl ? ['Skigebied', 'Land', 'Komende 5 dagen', '14 dagen'] : ['Resort', 'Country', 'Next 5 days', '14 days'], g5.slice(0, 15).map(x => [`<a href="../../${map}/${x.slug}/">${x.naam}</a>`, landen[lang][landVan(x.slug)], cm(x.s5), cm(x.s14)]))}<p class="rain-hint" style="margin-top:10px">${nl ? `Verwachte verse sneeuw op 2.000 meter hoogte, de 15 gebieden met de meeste sneeuw in de komende vijf dagen van de 39 die we volgen. Open-Meteo, ${dag}; ververst elke nacht. Het model kent niet elke helling: plaatselijk kan veel meer of minder vallen. Na een week is de verwachting onzeker.` : `Expected fresh snow at 2,000 m (6,600 ft): the 15 resorts with the most snow in the next five days out of the 39 we track. Open-Meteo, ${dag}; refreshed every night. The model does not know every slope, so local amounts can be much higher or lower. Beyond a week the forecast is uncertain.`}</p>`
  };
};
