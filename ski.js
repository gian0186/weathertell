(function () {
  // English port of weersvooruitzicht.nl/wintersport.js for /ski-resorts/. The build (generate-ski.mjs) already puts the
  // same numbers in the HTML; this replaces them with live data. Open-Meteo goes via /api/om once OM_PROXY is on.
  var OM_PROXY = false;
  function om(url) { return OM_PROXY ? '/api/om?url=' + encodeURIComponent(url) : url; }
  var cfg = window.SKI;
  if (!cfg) return;

  var API = 'https://api.open-meteo.com/v1/forecast';
  var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function dayLabel(iso, i) {
    var d = new Date(iso + 'T12:00:00');
    return (i === 0 ? 'Today' : days[d.getDay()]) + ' ' + d.getDate() + ' ' + months[d.getMonth()];
  }
  function fmtCm(v) {
    if (v === null || v === undefined) return '–';
    if (v < 0.5) return '0 cm';
    return (Math.round(v * 10) / 10) + ' cm (' + (v / 2.54).toFixed(1) + ' in)';
  }
  function f(c) { return Math.round(c * 9 / 5 + 32); }
  function sum(arr, n) {
    var s = 0;
    for (var i = 0; i < Math.min(n, arr.length); i++) s += arr[i] || 0;
    return s;
  }

  // Measured snow depth (SLF / GeoSphere) via our cached /api/snow-stations
  function fillMeasured() {
    var cells = document.querySelectorAll('[data-hs]');
    if (!cells.length) return;
    fetch('/api/snow-stations').then(function (r) { return r.json(); }).then(function (data) {
      var st = data && data.stations;
      if (!st) return;
      Array.prototype.forEach.call(cells, function (el) {
        var s = st[el.getAttribute('data-hs')];
        if (!s || s.hs === null) { el.textContent = 'no reading'; return; }
        el.textContent = s.hs + ' cm';
        el.classList.toggle('ws-has-snow', s.hs >= 1);
      });
      Array.prototype.forEach.call(document.querySelectorAll('[data-hsd]'), function (el) {
        var s = st[el.getAttribute('data-hsd')];
        if (!s || s.hs === null || s.prev === null) return;
        var diff = s.hs - s.prev;
        el.textContent = diff === 0 ? '0 cm' : (diff > 0 ? '+' : '−') + Math.abs(diff) + ' cm';
      });
      Array.prototype.forEach.call(document.querySelectorAll('[data-hst]'), function (el) {
        var s = st[el.getAttribute('data-hst')];
        if (!s || !s.at) return;
        var d = new Date(s.at);
        el.textContent = s.daily
          ? d.getUTCDate() + ' ' + months[d.getUTCMonth()] + ' (daily value)'
          : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' });
      });
    }).catch(function () {});
  }
  fillMeasured();

  if (cfg.mode === 'hub') {
    var url = API + '?latitude=' + cfg.items.map(function (r) { return r.lat; }).join(',') +
      '&longitude=' + cfg.items.map(function (r) { return r.lon; }).join(',') +
      '&elevation=' + cfg.items.map(function (r) { return r.elev; }).join(',') +
      '&daily=snowfall_sum&forecast_days=7&timezone=auto';
    fetch(om(url)).then(function (r) { return r.json(); }).then(function (data) {
      if (!Array.isArray(data)) return;
      data.forEach(function (loc, i) {
        var el = document.querySelector('[data-snow="' + cfg.items[i].slug + '"]');
        if (!el || !loc.daily) return;
        var total = sum(loc.daily.snowfall_sum || [], 7);
        el.textContent = total < 0.5 ? '0 cm' : Math.round(total) + ' cm';
        el.classList.toggle('has-snow', total >= 1);
      });
    }).catch(function () {});
    return;
  }

  var r = cfg.item;
  var url2 = API + '?latitude=' + r.lat + '&longitude=' + r.lon + '&elevation=' + r.elev +
    '&daily=snowfall_sum,temperature_2m_max,temperature_2m_min,wind_gusts_10m_max,precipitation_sum' +
    '&hourly=freezing_level_height&forecast_days=14&timezone=auto';
  var body = document.getElementById('wsBody');
  var summary = document.getElementById('wsSummary');
  var note = document.getElementById('wsNote');

  fetch(om(url2)).then(function (res) { return res.json(); }).then(function (data) {
    if (!data || !data.daily) throw new Error('no data');
    var d = data.daily;
    var freeze = [];
    var h = data.hourly && data.hourly.freezing_level_height;
    if (h) {
      for (var i = 0; i < d.time.length; i++) {
        var slice = h.slice(i * 24, i * 24 + 24).filter(function (v) { return v !== null && v !== undefined; });
        freeze.push(slice.length ? Math.round(slice.reduce(function (a, b) { return a + b; }, 0) / slice.length / 50) * 50 : null);
      }
    }
    var rows = '';
    for (var k = 0; k < d.time.length; k++) {
      var snow = d.snowfall_sum[k], mx = d.temperature_2m_max[k], mn = d.temperature_2m_min[k], g = d.wind_gusts_10m_max[k];
      rows += '<tr><td>' + dayLabel(d.time[k], k) + '</td><td class="' + (snow >= 1 ? 'ws-has-snow' : '') + '">' + fmtCm(snow) + '</td><td>' +
        Math.round(mx) + '° / ' + Math.round(mn) + '°C (' + f(mx) + '° / ' + f(mn) + '°F)</td><td>' +
        Math.round(g) + ' km/h (' + Math.round(g / 1.609) + ' mph)</td><td>' +
        (freeze[k] !== null && freeze[k] !== undefined ? freeze[k].toLocaleString('en-GB') + ' m (' + (Math.round(freeze[k] * 3.281 / 100) * 100).toLocaleString('en-GB') + ' ft)' : '–') + '</td></tr>';
    }
    if (body) body.innerHTML = rows;
    var s7 = sum(d.snowfall_sum, 7), s14 = sum(d.snowfall_sum, 14);
    if (summary) summary.textContent = 'Expected snowfall in ' + r.name + ': ' + fmtCm(s7) + ' over the next 7 days and ' + fmtCm(s14) + ' over the next 14 days.';
    if (note) note.hidden = s14 >= 1;
  }).catch(function () {
    if (body && /Loading/.test(body.textContent)) body.innerHTML = '<tr><td colspan="5">The forecast could not be loaded. Please try again later.</td></tr>';
  });
})();
