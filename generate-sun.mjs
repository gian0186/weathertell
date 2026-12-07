// Writes today's sun times into the hand-made /sunrise-sunset/ page at build time, so the answer is in the HTML: title, meta
// description, an intro with London and New York, and the London stat cards and 14-day table (sun.js still replaces these in
// the browser for the place the visitor picks). Runs daily via the scheduled deploy.
// NOAA/Almanac sunrise algorithm (within about a minute of astronomy-engine); "light" and "dark" are civil twilight (sun 6 degrees
// below the horizon).
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const file = path.join(root, 'sunrise-sunset', 'index.html');
const rad = Math.PI / 180;
const sunEvent = (date, lat, lon, zenith, rising) => {
  const N = Math.floor((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - Date.UTC(date.getUTCFullYear(), 0, 0)) / 86400000);
  const lngHour = lon / 15;
  const t = N + ((rising ? 6 : 18) - lngHour) / 24;
  const M = 0.9856 * t - 3.289;
  let L = M + 1.916 * Math.sin(M * rad) + 0.020 * Math.sin(2 * M * rad) + 282.634;
  L = ((L % 360) + 360) % 360;
  let RA = Math.atan(0.91764 * Math.tan(L * rad)) / rad;
  RA = ((RA % 360) + 360) % 360;
  RA += Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90;
  RA /= 15;
  const sinDec = 0.39782 * Math.sin(L * rad), cosDec = Math.cos(Math.asin(sinDec));
  const cosH = (Math.cos(zenith * rad) - sinDec * Math.sin(lat * rad)) / (cosDec * Math.cos(lat * rad));
  if (cosH > 1 || cosH < -1) return null;
  const H = (rising ? 360 - Math.acos(cosH) / rad : Math.acos(cosH) / rad) / 15;
  const T = H + RA - 0.06571 * t - 6.622;
  const UT = ((T - lngHour) % 24 + 24) % 24;
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) + UT * 3600000);
};
const places = { london: { name: 'London', lat: 51.5074, lon: -0.1278, tz: 'Europe/London' }, ny: { name: 'New York', lat: 40.7128, lon: -74.006, tz: 'America/New_York' } };
const info = (p, date) => ({ rise: sunEvent(date, p.lat, p.lon, 90.833, true), set: sunEvent(date, p.lat, p.lon, 90.833, false), dawn: sunEvent(date, p.lat, p.lon, 96, true), dusk: sunEvent(date, p.lat, p.lon, 96, false) });
const hm = (d, tz) => d ? d.toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' }) : '--:--';
const ampm = (d, tz) => d ? d.toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).replace(' AM', ' a.m.').replace(' PM', ' p.m.') : '--';
const len = i => i.rise && i.set ? Math.round((i.set - i.rise) / 60000) : null;
const lenText = m => m == null ? '--h --m' : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const nowLon = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/London' }));
const today = new Date(Date.UTC(nowLon.getFullYear(), nowLon.getMonth(), nowLon.getDate(), 12));
const label = d => `${days[d.getUTCDay()]}, ${months[d.getUTCMonth()]} ${d.getUTCDate()}`;
const L = info(places.london, today), Y = info(places.ny, today), tzL = places.london.tz, tzY = places.ny.tz;

let h = fs.readFileSync(file, 'utf8');
const rep = (re, val, what) => { if (!re.test(h)) throw new Error('sun: not found: ' + what); h = h.replace(re, () => val); };
const intro = `<!-- sun-today -->Today, ${label(today)}, it gets light in London at ${ampm(L.dawn, tzL)} and the sun rises at ${ampm(L.rise, tzL)}; it sets at ${ampm(L.set, tzL)}, and by ${ampm(L.dusk, tzL)} it is dark. In New York the sun rises at ${ampm(Y.rise, tzY)} and sets at ${ampm(Y.set, tzY)} local time. Search your own city for exact times, the next 14 days and the whole year.<!-- /sun-today -->`;
rep(/<p class="hero-intro">(?:<!-- sun-today -->[\s\S]*?<!-- \/sun-today -->|[^<]*)<\/p>/, `<p class="hero-intro">${intro}</p>`, 'hero-intro');
rep(/<title>[^<]*<\/title>/, '<title>Sunrise and Sunset Times Today: When Does It Get Dark? | WeatherTell.com</title>', 'title');
const desc = `Today the sun rises at ${ampm(L.rise, tzL)} and sets at ${ampm(L.set, tzL)} in London, and rises at ${ampm(Y.rise, tzY)} and sets at ${ampm(Y.set, tzY)} in New York. Check your city.`;
rep(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${desc}">`, 'description');
h = h.replace(/<meta property="og:description" content="[^"]*">/, () => `<meta property="og:description" content="${desc}">`);
rep(/<h2 id="sunDateLabel">[^<]*<\/h2>/, `<h2 id="sunDateLabel">${label(today)}</h2>`, 'date');
rep(/<strong id="sunRiseValue">[^<]*<\/strong>/, `<strong id="sunRiseValue">${hm(L.rise, tzL)}</strong>`, 'rise');
rep(/<strong id="sunSetValue">[^<]*<\/strong>/, `<strong id="sunSetValue">${hm(L.set, tzL)}</strong>`, 'set');
rep(/<strong id="sunDaylightValue">[^<]*<\/strong>/, `<strong id="sunDaylightValue">${lenText(len(L))}</strong>`, 'daylight');
rep(/<strong id="sunDuskValue">[^<]*<\/strong>/, `<strong id="sunDuskValue">${hm(L.dusk, tzL)}</strong>`, 'dusk');
const rows = Array.from({ length: 14 }, (_, i) => {
  const d = new Date(today.getTime() + i * 86400000); const x = info(places.london, d);
  return `<tr><td>${i === 0 ? 'Today' : `${days[d.getUTCDay()].slice(0, 3)} ${months[d.getUTCMonth()].slice(0, 3)} ${d.getUTCDate()}`}</td><td>${hm(x.rise, tzL)}</td><td>${hm(x.set, tzL)}</td><td>${lenText(len(x))}</td></tr>`;
}).join('');
rep(/<tbody id="sunDaysTable">[\s\S]*?<\/tbody>/, `<tbody id="sunDaysTable">${rows}</tbody>`, 'table');
// Month table (the 15th of each of the next 12 months), the art label and the status line, as sun.js shows them.
const months12 = Array.from({ length: 12 }, (_, i) => {
  const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + i, 15, 12)); const x = info(places.london, d);
  return `<tr><td>${months[d.getUTCMonth()]} ${d.getUTCFullYear()}</td><td>${hm(x.rise, tzL)}</td><td>${hm(x.set, tzL)}</td><td>${lenText(len(x))}</td></tr>`;
}).join('');
rep(/<tbody id="sunMonthsTable">[\s\S]*?<\/tbody>/, `<tbody id="sunMonthsTable">${months12}</tbody>`, 'months');
rep(/<strong id="sunArtLabel">[^<]*<\/strong>/, `<strong id="sunArtLabel">sunset ${hm(L.set, tzL)}</strong>`, 'art label');
rep(/<span id="sunUpdatedText">[^<]*<\/span>/, '<span id="sunUpdatedText">Times for London</span>', 'updated');
fs.writeFileSync(file, h, 'utf8');
console.log(`Sun today: London ${hm(L.rise, tzL)}-${hm(L.set, tzL)}, New York ${hm(Y.rise, tzY)}-${hm(Y.set, tzY)}`);
