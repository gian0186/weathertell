// Blog overview: search, topic buttons and numbered pages. All articles are in the HTML; this only shows and hides them.
// The same file is used on Weersvooruitzicht.nl and WeatherTell.com (language from <html lang>).
(function () {
  var nl = document.documentElement.lang === 'nl';
  var T = nl
    ? { search: 'Zoek een artikel', hint: 'Zoek op sneeuw, mist…', all: 'Alles', clear: 'Wis', topics: 'Kies een onderwerp', pages: 'Pagina\'s', prev: 'Vorige', next: 'Volgende', page: 'Pagina ', none: 'Geen artikelen gevonden. Probeer een ander woord.', one: ' artikel', many: ' artikelen', of: ' van ', p: 'pagina', q: 'zoek', c: 'onderwerp' }
    : { search: 'Search articles', hint: 'Search snow, fog, travel…', all: 'All', clear: 'Clear', topics: 'Choose a topic', pages: 'Pages', prev: 'Previous', next: 'Next', page: 'Page ', none: 'No articles found. Try another word.', one: ' article', many: ' articles', of: ' of ', p: 'page', q: 'q', c: 'topic' };
  var PER_PAGE = 12, grid = document.querySelector('.article-grid');
  if (!grid) return;
  var plain = function (s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  var cards = [].map.call(grid.querySelectorAll('.article-card'), function (el) {
    var topic = el.querySelector('.article-label').textContent;
    return { el: el, topic: topic, title: plain(el.querySelector('h2').textContent), text: plain(el.querySelector('p').textContent + ' ' + topic) };
  });
  var counts = {};
  cards.forEach(function (c) { counts[c.topic] = (counts[c.topic] || 0) + 1; });
  var topics = Object.keys(counts).filter(function (t) { return counts[t] >= 3; }).sort(function (a, b) { return counts[b] - counts[a]; });

  var make = function (tag, name, text) { var el = document.createElement(tag); if (name) el.className = name; if (text) el.textContent = text; return el; };
  var button = function (name, text) { var el = make('button', name, text); el.type = 'button'; return el; };
  var tools = make('div', 'blog-tools'), field = make('div', 'blog-search'), input = make('input'), clear = button('blog-clear', T.clear), chips = make('div', 'blog-topics');
  input.type = 'search'; input.placeholder = T.hint; input.setAttribute('aria-label', T.search); input.autocomplete = 'off'; input.enterKeyHint = 'search';
  field.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';
  field.append(input, clear);
  chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', T.topics);
  [''].concat(topics).forEach(function (t) { var b = button('', t || T.all); b.dataset.topic = t; chips.append(b); });
  var count = make('p', 'blog-count'); count.setAttribute('role', 'status');
  tools.append(field, chips, count);
  grid.before(tools);
  var pager = make('nav', 'blog-pages'); pager.setAttribute('aria-label', T.pages);
  grid.after(pager);

  var state;
  function read() {
    var u = new URLSearchParams(location.search), topic = u.get(T.c) || '';
    state = { page: Math.max(1, parseInt(u.get(T.p), 10) || 1), query: u.get(T.q) || '', topic: topics.indexOf(topic) >= 0 ? topic : '' };
    input.value = state.query;
  }
  function write(replace) {
    var u = new URLSearchParams();
    if (state.query) u.set(T.q, state.query);
    if (state.topic) u.set(T.c, state.topic);
    if (state.page > 1) u.set(T.p, state.page);
    var s = u.toString();
    history[replace ? 'replaceState' : 'pushState'](null, '', location.pathname + (s ? '?' + s : ''));
  }
  function show() {
    var words = plain(state.query).split(/\s+/).filter(Boolean);
    var hits = cards.filter(function (c) { return (!state.topic || c.topic === state.topic) && words.every(function (w) { return c.title.indexOf(w) >= 0 || c.text.indexOf(w) >= 0; }); });
    if (words.length) { // Articles with the words in their title come first.
      var inTitle = function (c) { return words.every(function (w) { return c.title.indexOf(w) >= 0; }); };
      hits = hits.filter(inTitle).concat(hits.filter(function (c) { return !inTitle(c); }));
    }
    var pages = Math.max(1, Math.ceil(hits.length / PER_PAGE));
    state.page = Math.min(state.page, pages);
    var from = (state.page - 1) * PER_PAGE, visible = hits.slice(from, from + PER_PAGE), first = !words.length && !state.topic && state.page === 1;
    cards.forEach(function (c) { c.el.hidden = visible.indexOf(c) < 0; c.el.classList.toggle('article-card-featured', first && c === cards[0]); });
    (words.length ? hits.concat(cards.filter(function (c) { return hits.indexOf(c) < 0; })) : cards).forEach(function (c) { grid.append(c.el); });
    clear.hidden = !state.query;
    [].forEach.call(chips.children, function (b) { b.setAttribute('aria-pressed', String(b.dataset.topic === state.topic)); });
    count.textContent = !hits.length ? T.none : hits.length > PER_PAGE ? (from + 1) + '–' + (from + visible.length) + T.of + hits.length + T.many : hits.length + (hits.length === 1 ? T.one : T.many);
    draw(pages);
  }
  function draw(pages) {
    pager.textContent = ''; pager.hidden = pages < 2;
    if (pages < 2) return;
    var go = function (p, text, name, label) {
      var b = button(name, text);
      if (label) b.setAttribute('aria-label', label);
      if (p === state.page && !name) b.setAttribute('aria-current', 'page');
      b.disabled = p < 1 || p > pages;
      b.addEventListener('click', function () { if (p === state.page) return; state.page = p; write(); show(); tools.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); input.blur(); });
      pager.append(b);
    };
    go(state.page - 1, '←', 'blog-step', T.prev);
    var last = 0, most = innerWidth <= 530 ? 5 : 7;
    for (var p = 1; p <= pages; p++) {
      if (pages > most && p !== 1 && p !== pages && Math.abs(p - Math.min(Math.max(state.page, 2), pages - 1)) > 1) continue;
      if (p - last > 1) pager.append(make('span', '', '…'));
      go(p, String(p), '', T.page + p); last = p;
    }
    go(state.page + 1, '→', 'blog-step', T.next);
  }
  var wait;
  input.addEventListener('input', function () { clearTimeout(wait); wait = setTimeout(function () { state.query = input.value.trim(); state.page = 1; write(true); show(); }, 150); });
  clear.addEventListener('click', function () { input.value = ''; state.query = ''; state.page = 1; write(true); show(); input.focus(); });
  chips.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b || b.dataset.topic === state.topic) return; state.topic = b.dataset.topic; state.page = 1; write(); show(); });
  addEventListener('popstate', function () { read(); show(); });
  read(); show();
  document.documentElement.classList.remove('blog-wait');
})();
