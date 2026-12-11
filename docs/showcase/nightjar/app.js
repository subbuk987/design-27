/* Nightjar dashboard. Sample data only. No dependencies. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => n.toLocaleString('en-US');
  const narrow = matchMedia('(max-width: 1000px)');

  /* ---------- sample data ---------- */
  const DAYS = Array.from({ length: 14 }, (_, i) => { const d = new Date(2026, 10, 28 + i); return d; });
  const dayLabel = (i) => DAYS[i].toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const RELEASES = [
    { v: '2.13.2', day: 5, at: 'Dec 3, 11:20', fresh: 1, cf: '99.02%', ad: 5 },
    { v: '2.14.0', day: 9, at: 'Dec 7, 09:42', fresh: 2, cf: '98.89%', ad: 24 },
    { v: '2.14.1', day: 12, at: 'Dec 10, 14:05', fresh: 0, cf: '99.31%', ad: 71 },
  ];
  const ctxLines = (start, lines, hit) => ({ start, lines, hit });
  const ISSUES = [
    { id: 'SHOP-WEB-4F2', type: 'TimeoutError', level: 'error', status: 'unresolved', rel: '2.14.0', users: 612, seen: 4, seenT: '4 min ago', assignee: 'payments team',
      msg: 'POST /api/checkout exceeded 8000ms waiting for the orders query',
      culprit: 'src/checkout/submitOrder.ts in submitOrder',
      ev: [0, 0, 0, 0, 0, 0, 0, 0, 0, 212, 438, 310, 160, 88],
      tags: { environment: 'production', release: '2.14.0', browser: 'Chrome 131', os: 'Windows 11', url: '/checkout/payment', transaction: 'POST /api/checkout' },
      frames: [
        { fn: 'withTimeout', path: 'src/lib/http.ts', line: 57, app: true, ctx: ctxLines(53, ['  const ctl = new AbortController();', '  const timer = setTimeout(() => ctl.abort(), ms);', '  try { return await fetch(url, { ...init, signal: ctl.signal }); }', "  catch (err) { throw new TimeoutError(`${init.method} ${url} exceeded ${ms}ms`); }", '  finally { clearTimeout(timer); }'], 3) },
        { fn: 'submitOrder', path: 'src/checkout/submitOrder.ts', line: 31, app: true, ctx: ctxLines(28, ['export async function submitOrder(cart: Cart) {', '  const body = serialize(cart);', '  const res = await withTimeout("/api/checkout", { method: "POST", body }, 8000);', '  return res.json();'], 2) },
        { fn: 'onPay', path: 'src/checkout/PayButton.tsx', line: 22, app: true },
        { fn: 'callCallback', path: 'node_modules/react-dom/cjs/react-dom.production.min.js', line: 192, app: false },
        { fn: 'dispatchEvent', path: 'node_modules/react-dom/cjs/react-dom.production.min.js', line: 355, app: false },
      ],
      crumbs: [['09:43:02', 'click', 'button "Pay now"'], ['09:43:02', 'xhr', 'POST /api/checkout'], ['09:43:06', 'ui', 'spinner visible 4s'], ['09:43:10', 'net', 'request timed out at 8000ms'], ['09:43:10', 'error', 'TimeoutError']] },
    { id: 'SHOP-WEB-3C9', type: 'TypeError', level: 'fatal', status: 'unresolved', rel: '2.13.1', users: 189, seen: 9, seenT: '9 min ago', assignee: 'web team',
      msg: "Cannot read properties of undefined (reading 'items')",
      culprit: 'src/cart/CartSummary.tsx in CartSummary',
      ev: [2, 3, 1, 4, 2, 3, 2, 3, 2, 28, 61, 48, 44, 30],
      tags: { environment: 'production', release: '2.14.0', browser: 'Safari 18', os: 'iOS 18.1', url: '/cart', transaction: 'GET /cart' },
      frames: [
        { fn: 'CartSummary', path: 'src/cart/CartSummary.tsx', line: 48, app: true, ctx: ctxLines(45, ['export function CartSummary({ cart }: Props) {', '  // cart is undefined while the session is refreshing', '  const lines = cart.items.map(toLine);', '  return <ul>{lines}</ul>;'], 2) },
        { fn: 'renderWithHooks', path: 'node_modules/react-dom/cjs/react-dom.production.min.js', line: 112, app: false },
        { fn: 'beginWork', path: 'node_modules/react-dom/cjs/react-dom.production.min.js', line: 168, app: false },
      ],
      crumbs: [['09:41:55', 'nav', '/products/linen-shirt → /cart'], ['09:41:56', 'xhr', 'GET /api/session 401'], ['09:41:56', 'ui', 'session refresh started'], ['09:41:57', 'error', 'TypeError']] },
    { id: 'SHOP-WEB-2B7', type: 'ChunkLoadError', level: 'warning', status: 'unresolved', rel: '2.13.1', users: 55, seen: 22, seenT: '22 min ago', assignee: 'unassigned',
      msg: 'Loading chunk 31 failed. (error: /static/js/31.7a2c91.chunk.js)',
      culprit: 'src/routes/lazy.ts in loadRoute',
      ev: [4, 5, 3, 6, 4, 5, 4, 6, 5, 4, 3, 4, 4, 4],
      tags: { environment: 'production', release: '2.13.2', browser: 'Chrome 129', os: 'Android 14', url: '/account/orders', transaction: 'GET /account/orders' },
      frames: [
        { fn: 'loadRoute', path: 'src/routes/lazy.ts', line: 14, app: true, ctx: ctxLines(12, ['export const loadRoute = (name: string) =>', '  import(`./pages/${name}`).catch((e) => {', '    throw e; // old tabs keep a stale chunk manifest', '  });'], 2) },
        { fn: 'webpackJsonpCallback', path: 'static/js/runtime.chunk.js', line: 1, app: false },
      ],
      crumbs: [['08:12:40', 'nav', '/ → /account/orders'], ['08:12:41', 'net', 'GET 31.7a2c91.chunk.js 404'], ['08:12:41', 'error', 'ChunkLoadError']] },
    { id: 'SHOP-WEB-5D1', type: 'RangeError', level: 'error', status: 'unresolved', rel: '2.14.0', users: 36, seen: 41, seenT: '41 min ago', assignee: 'payments team',
      msg: 'toFixed() digits argument must be between 0 and 100',
      culprit: 'src/lib/priceFormat.ts in formatPrice',
      ev: [0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 9, 11, 8, 7],
      tags: { environment: 'production', release: '2.14.0', browser: 'Firefox 133', os: 'macOS 15', url: '/product/ceramic-mug', transaction: 'GET /product/:id' },
      frames: [
        { fn: 'formatPrice', path: 'src/lib/priceFormat.ts', line: 12, app: true, ctx: ctxLines(10, ['export function formatPrice(v: number, digits: number) {', '  // digits comes from the currency table; JPY returns -1 in 2.14.0', '  return v.toFixed(digits);', '}'], 2) },
        { fn: 'PriceTag', path: 'src/product/PriceTag.tsx', line: 19, app: true },
      ],
      crumbs: [['07:50:11', 'nav', '/search → /product/ceramic-mug'], ['07:50:11', 'ui', 'currency set to JPY'], ['07:50:12', 'error', 'RangeError']] },
    { id: 'SHOP-WEB-1A8', type: 'ReferenceError', level: 'error', status: 'unresolved', rel: '2.13.1', users: 71, seen: 180, seenT: '3 h ago', assignee: 'web team',
      msg: 'coupon is not defined',
      culprit: 'src/checkout/applyCoupon.ts in applyCoupon',
      ev: [6, 7, 5, 8, 6, 7, 6, 7, 6, 6, 5, 5, 5, 9],
      tags: { environment: 'production', release: '2.14.1', browser: 'Chrome 131', os: 'Windows 10', url: '/checkout', transaction: 'GET /checkout' },
      frames: [
        { fn: 'applyCoupon', path: 'src/checkout/applyCoupon.ts', line: 8, app: true, ctx: ctxLines(6, ['export function applyCoupon(total: number) {', '  if (!enabled) return total;', '  return total - coupon.value; // coupon was renamed to code', '}'], 2) },
      ],
      crumbs: [['05:02:30', 'click', 'link "Have a code?"'], ['05:02:34', 'ui', 'input code=WELCOME'], ['05:02:35', 'error', 'ReferenceError']] },
    { id: 'SHOP-WEB-0E4', type: 'SecurityError', level: 'warning', status: 'ignored', rel: '2.13.1', users: 142, seen: 12, seenT: '12 min ago', assignee: 'unassigned',
      msg: "Failed to read the 'localStorage' property from 'Window': Access is denied for this document.",
      culprit: 'src/lib/storage.ts in readPref',
      ev: [10, 11, 9, 12, 10, 11, 10, 12, 11, 10, 11, 9, 8, 8],
      tags: { environment: 'production', release: '2.14.1', browser: 'Safari 17 (private)', os: 'macOS 14', url: '/', transaction: 'GET /' },
      frames: [
        { fn: 'readPref', path: 'src/lib/storage.ts', line: 6, app: true, ctx: ctxLines(4, ['export function readPref(key: string) {', '  // throws in some private-browsing modes', '  return window.localStorage.getItem(key);', '}'], 2) },
      ],
      crumbs: [['10:01:03', 'nav', '/'], ['10:01:03', 'error', 'SecurityError']] },
    { id: 'SHOP-WEB-6B3', type: 'UnhandledRejection', level: 'warning', status: 'resolved', rel: '2.13.1', users: 40, seen: 4320, seenT: '3 days ago', assignee: 'web team',
      msg: 'Non-Error promise rejection captured with value: Object Not Found Matching Id:4',
      culprit: 'src/wishlist/sync.ts in syncWishlist',
      ev: [5, 6, 4, 7, 5, 6, 5, 7, 6, 3, 0, 0, 0, 0],
      tags: { environment: 'production', release: '2.13.2', browser: 'Chrome 130', os: 'Windows 11', url: '/wishlist', transaction: 'GET /wishlist' },
      frames: [{ fn: 'syncWishlist', path: 'src/wishlist/sync.ts', line: 27, app: true, ctx: ctxLines(25, ['async function syncWishlist(id: number) {', '  const item = await api.get(id);', '  if (!item) return Promise.reject({ code: 4 });', '}'], 2) }],
      crumbs: [['Dec 8', 'nav', '/wishlist'], ['Dec 8', 'error', 'UnhandledRejection']] },
    { id: 'SHOP-WEB-7C0', type: 'ResizeObserver', level: 'warning', status: 'ignored', rel: '2.13.1', users: 301, seen: 5, seenT: '5 min ago', assignee: 'unassigned',
      msg: 'ResizeObserver loop completed with undelivered notifications.',
      culprit: '<anonymous>',
      ev: [22, 24, 21, 23, 22, 25, 21, 23, 22, 24, 22, 21, 22, 22],
      tags: { environment: 'production', release: '2.14.1', browser: 'Chrome 131', os: 'Windows 11', url: '/product/ceramic-mug', transaction: 'GET /product/:id' },
      frames: [{ fn: '?', path: '<anonymous>', line: 0, app: false }],
      crumbs: [['10:12:20', 'ui', 'gallery resized'], ['10:12:20', 'error', 'ResizeObserver']] },
    { id: 'SHOP-WEB-8A6', type: 'HTTPError', level: 'error', status: 'unresolved', rel: '2.13.2', users: 17, seen: 1440, seenT: '1 day ago', assignee: 'platform team',
      msg: '502 Bad Gateway from GET /api/recommendations',
      culprit: 'src/lib/http.ts in request',
      ev: [0, 0, 0, 0, 0, 0, 0, 0, 4, 0, 0, 0, 6, 9],
      tags: { environment: 'staging', release: '2.14.1', browser: 'Chrome 131', os: 'Ubuntu 24.04', url: '/product/ceramic-mug', transaction: 'GET /product/:id' },
      frames: [{ fn: 'request', path: 'src/lib/http.ts', line: 88, app: true, ctx: ctxLines(86, ['const res = await fetch(url, init);', 'if (!res.ok) throw new HTTPError(res.status, url);', 'return res;'], 1) }],
      crumbs: [['Dec 10', 'xhr', 'GET /api/recommendations 502'], ['Dec 10', 'error', 'HTTPError']] },
  ];
  const SEV_OF = { fatal: 'f', error: 'e', warning: 'w' };
  const PERF = [
    { n: 'POST /api/checkout', p50: 1210, p95: 8020, ap: 0.61, tr: [2100, 2200, 2000, 2100, 2300, 2200, 2100, 2200, 2100, 7400, 8900, 8200, 3400, 2300] },
    { n: 'GET /checkout', p50: 412, p95: 1840, ap: 0.86, tr: [1700, 1800, 1650, 1750, 1800, 1700, 1750, 1800, 1700, 1900, 2100, 1950, 1800, 1840] },
    { n: 'GET /product/:id', p50: 180, p95: 620, ap: 0.96, tr: [610, 600, 640, 620, 630, 610, 600, 620, 630, 640, 620, 610, 600, 620] },
    { n: 'POST /api/cart', p50: 140, p95: 530, ap: 0.95, tr: [520, 540, 530, 510, 520, 530, 540, 520, 510, 530, 540, 520, 530, 530] },
    { n: 'GET /search', p50: 95, p95: 410, ap: 0.97, tr: [400, 410, 420, 400, 410, 400, 390, 410, 400, 410, 420, 400, 410, 410] },
  ];
  const SPANS = [
    { n: 'http.server POST /api/checkout', s: 0, d: 8020 }, { n: 'auth.verify', s: 20, d: 60 },
    { n: 'db.query SELECT orders', s: 90, d: 7510, slow: true }, { n: 'cache.get cart:8131', s: 7620, d: 40 }, { n: 'render.json', s: 7700, d: 320 },
  ];

  /* ---------- state + URL ---------- */
  const P = new URLSearchParams(location.search);
  const state = { q: P.get('q') || '', status: P.get('status') || '', level: P.get('level') || '', rel: P.get('rel') || '', sort: P.get('sort') || 'events', sel: P.get('issue') || ISSUES[0].id, showClosed: P.get('closed') === '1' };
  const owners = ['payments team', 'web team', 'platform team', 'unassigned'];
  const byId = (id) => ISSUES.find((i) => i.id === id);
  const total = (i) => i.ev.reduce((a, b) => a + b, 0);
  let lastRow = null;
  let dayCursor = null;

  function filtered() {
    const q = state.q.trim().toLowerCase();
    const list = ISSUES.filter((i) =>
      (!state.status || i.status === state.status) && (state.status || state.showClosed || i.status === 'unresolved') &&
      (!state.level || i.level === state.level) &&
      (!state.rel || i.rel === state.rel) &&
      (!q || (i.type + ' ' + i.msg + ' ' + i.culprit).toLowerCase().includes(q)));
    const key = { events: (i) => -total(i), users: (i) => -i.users, seen: (i) => i.seen }[state.sort];
    return list.sort((a, b) => key(a) - key(b));
  }
  function syncUrl() {
    const p = new URLSearchParams();
    for (const k of ['q', 'status', 'level', 'rel']) if (state[k]) p.set(k, state[k]);
    if (state.sort !== 'events') p.set('sort', state.sort);
    p.set('issue', state.sel); if (state.showClosed) p.set('closed', '1');
    history.replaceState(null, '', '?' + p.toString());
  }

  /* ---------- KPIs ---------- */
  function kpis() {
    const all = ISSUES.reduce((a, i) => a + total(i), 0);
    const open = ISSUES.filter((i) => i.status === 'unresolved');
    $('#k-events').textContent = fmt(all);
    $('#k-events-d').textContent = 'across ' + ISSUES.length + ' grouped issues';
    $('#k-open').textContent = open.length;
    $('#k-open-d').textContent = 'of ' + ISSUES.length + ' issues';
    $('#k-users').textContent = fmt(open.reduce((a, i) => a + i.users, 0));
  }

  /* ---------- list ---------- */
  function spark(arr, w = 92, h = 26) {
    const max = Math.max(...arr, 1);
    const pts = arr.map((v, i) => (i * (w - 2) / (arr.length - 1) + 1).toFixed(1) + ',' + (h - 2 - (v / max) * (h - 4)).toFixed(1)).join(' ');
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true" focusable="false"><polyline class="a" points="' + pts + '"/></svg>';
  }
  function renderList() {
    const list = filtered();
    if (!list.find((i) => i.id === state.sel) && list.length) state.sel = list[0].id;
    const ul = $('#rows');
    const ordered = [...list.filter((i) => i.status === 'unresolved'), ...list.filter((i) => i.status !== 'unresolved')];
    const nOpen = list.filter((i) => i.status === 'unresolved').length;
    ul.innerHTML = ordered.map((i, idx) => {
      const cur = i.id === state.sel;
      const div = idx === 0 && nOpen > 0 ? '<li class="grp" role="presentation">Open · ' + nOpen + '</li>' : (idx === nOpen && nOpen < ordered.length ? '<li class="grp" role="presentation">Resolved and ignored · ' + (ordered.length - nOpen) + '</li>' : '');
      return div + '<li><button type="button" class="row" data-id="' + i.id + '" aria-current="' + cur + '">' +
        '<span class="ty-c"><span class="ty"><b>' + esc(i.type) + '</b><span class="lv" data-l="' + i.level + '">' + i.level[0].toUpperCase() + i.level.slice(1) + '</span>' + (i.status !== 'unresolved' ? '<span class="st">' + (i.status === 'resolved' ? 'Resolved' : 'Ignored') + '</span>' : '') + '</span>' +
        '<span class="msg" title="' + esc(i.msg) + '">' + esc(i.msg) + '</span><span class="cul" title="' + esc(i.culprit) + '">' + esc(i.culprit) + '</span></span>' +
        '<span class="sp">' + spark(i.ev) + '</span>' +
        '<span class="m-c"><span class="num"><strong>' + fmt(total(i)) + '</strong><small>events</small></span><span class="num">' + fmt(i.users) + '<small>users</small></span><span class="num">' + esc(i.seenT.replace(' ago', '')) + '<small>ago</small></span></span>' +
        '</button></li>';
    }).join('');
    const nClosed = ISSUES.filter((i) => i.status !== 'unresolved').length;
    if (!state.status && nClosed) ul.insertAdjacentHTML('beforeend', '<li class="grp" role="presentation"><button type="button" class="link-btn" id="tog-closed" aria-pressed="' + state.showClosed + '">' + (state.showClosed ? 'Hide' : 'Show') + ' ' + nClosed + ' resolved and ignored</button></li>');
    $('#empty').hidden = list.length > 0;
    $('#count').textContent = list.length + ' of ' + ISSUES.length + ' issues' + (list.length ? '' : '. Nothing matches.');
    const chips = [];
    if (state.q) chips.push(['q', 'Search: ' + state.q]);
    if (state.status) chips.push(['status', 'Status: ' + state.status]);
    if (state.level) chips.push(['level', 'Level: ' + state.level]);
    if (state.rel) chips.push(['rel', 'Release: ' + state.rel]);
    $('#chips').innerHTML = chips.map(([k, t]) => '<li><button type="button" data-chip="' + k + '" aria-label="Remove filter ' + esc(t) + '">' + esc(t) + ' <span aria-hidden="true">×</span></button></li>').join('');
    $('#clear').hidden = !chips.length;
    $$('.sort button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sort === state.sort)));
    renderDetail(); renderChart(); syncUrl();
  }

  /* ---------- detail ---------- */
  function renderDetail() {
    const i = byId(state.sel);
    const d = $('#detail');
    if (!i) { d.innerHTML = '<div class="dc"><p>Select an issue to read its stack trace.</p></div>'; return; }
    const first = i.frames.findIndex((f) => f.app && f.ctx);
    const frames = i.frames.map((f, n) => {
      const ctx = f.ctx ? '<ol class="ctx" id="ctx' + n + '"' + (n === first ? '' : ' hidden') + '>' + f.ctx.lines.map((l, k) => '<li' + (k === f.ctx.hit ? ' class="hit-l"' : '') + '><span class="ln">' + (f.ctx.start + k) + '</span><span>' + esc(l) + '</span></li>').join('') + '</ol>' : '';
      const head = '<span class="fn">' + esc(f.fn) + '</span><span class="fp">' + esc(f.path) + (f.line ? ':' + f.line : '') + '</span>' + (f.app ? '<span class="app-t">in app</span>' : '');
      return '<li class="frame' + (f.app ? '' : ' lib') + '">' + (f.ctx ? '<button type="button" aria-expanded="' + (n === first) + '" aria-controls="ctx' + n + '">' + head + '</button>' : '<div class="fh">' + head + '</div>') + ctx + '</li>';
    }).join('');
    const tags = Object.entries(i.tags).map(([k, v]) => '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>').join('');
    const crumbs = i.crumbs.map(([t, k, x]) => '<li class="' + (k === 'error' ? 'err' : '') + '"><time>' + esc(t) + '</time><span class="k">' + esc(k) + '</span><span>' + esc(x) + '</span></li>').join('');
    const max = Math.max(...i.ev, 1);
    const mini = i.ev.map((v, n) => '<i style="block-size:' + Math.max(2, (v / max) * 100) + '%"' + (RELEASES.some((r) => r.day === n) ? ' class="hot"' : '') + ' title="' + dayLabel(n) + ': ' + v + '"></i>').join('');
    d.innerHTML =
      '<div class="dh"><button class="back" type="button" id="back"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m9 18 6-6-6-6"/></svg>Back to issues</button><span class="id">' + i.id + '</span><button class="icon-btn" type="button" id="dclose" aria-label="Close issue detail" hidden></button></div>' +
      '<div class="dc"><span class="lv" data-l="' + i.level + '">' + i.level[0].toUpperCase() + i.level.slice(1) + '</span> <span class="st">' + (i.status === 'unresolved' ? 'Unresolved' : i.status === 'resolved' ? 'Resolved' : 'Ignored') + '</span>' +
      '<h2 id="dh-t" tabindex="-1">' + esc(i.type) + '</h2><p class="full">' + esc(i.msg) + '</p>' +
      '<div class="dmeta"><span>' + fmt(total(i)) + ' events</span><span>' + fmt(i.users) + ' users</span><span>First seen in ' + i.rel + '</span><span>Last seen ' + esc(i.seenT) + '</span><span>Owner: ' + esc(i.assignee) + '</span></div>' +
      '<div class="acts"><button type="button" class="pri" id="a-res">' + (i.status === 'resolved' ? 'Reopen' : 'Resolve') + '</button><button type="button" id="a-ign">' + (i.status === 'ignored' ? 'Stop ignoring' : 'Ignore') + '</button><button type="button" id="a-own">Assign: ' + esc(i.assignee) + '</button></div>' +
      '<section class="dsec" aria-labelledby="s1"><h3 id="s1">Sightings, 14 days <span>release days marked</span></h3><div class="mini" role="img" aria-label="Events per day for this issue, ' + i.ev.join(', ') + '">' + mini + '</div></section>' +
      '<section class="dsec" aria-labelledby="s2"><h3 id="s2">Field log: stack trace <span>most recent call first</span></h3><ol class="frames">' + frames + '</ol></section>' +
      '<section class="dsec" aria-labelledby="s3"><h3 id="s3">Field log: session context <span>sample session</span></h3><ol class="crumbs-l">' + crumbs + '</ol></section>' +
      '<section class="dsec" aria-labelledby="s4"><h3 id="s4">Tags</h3><dl class="tags">' + tags + '</dl></section></div>';
  }
  function openSheet(open) {
    const d = $('#detail');
    if (!narrow.matches) return;
    d.classList.toggle('open', open);
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) { d.focus({ preventScroll: true }); const h = $('#dh-t'); h && h.focus(); }
    else if (lastRow) { const b = $('.row[data-id="' + lastRow + '"]'); b && b.focus(); }
  }
  function select(id, open) {
    state.sel = id; lastRow = id;
    renderList();
    if (open) openSheet(true);
  }

  /* ---------- chart ---------- */
  function series() {
    return DAYS.map((_, n) => {
      const o = { f: 0, e: 0, w: 0 };
      ISSUES.forEach((i) => { o[SEV_OF[i.level]] += i.ev[n]; });
      return o;
    });
  }
  function el(tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; }
  function renderChart() {
    const host = $('#chart');
    const w = Math.max(280, host.clientWidth || 700);
    const h = w < 560 ? 190 : 214;
    const m = { l: 36, r: 10, t: 24, b: 22 };
    const data = series();
    const sel = byId(state.sel);
    const tot = data.map((d) => d.f + d.e + d.w);
    const rawMax = Math.max(...tot);
    const step = rawMax > 400 ? 200 : 100;
    const yMax = Math.ceil(rawMax / step) * step;
    const iw = w - m.l - m.r, ih = h - m.t - m.b;
    const bw = iw / 14;
    const X = (n) => m.l + bw * n + bw / 2;
    const Y = (v) => m.t + ih - (v / yMax) * ih;
    const svg = el('svg', { viewBox: '0 0 ' + w + ' ' + h, width: w, height: h, 'aria-hidden': 'true', focusable: 'false' });
    for (let v = 0; v <= yMax; v += step) {
      svg.append(el('line', { class: 'grid', x1: m.l, x2: w - m.r, y1: Y(v) + .5, y2: Y(v) + .5 }));
      svg.append(el('text', { x: m.l - 6, y: Y(v) + 4, 'text-anchor': 'end' }, v));
    }
    data.forEach((d, n) => {
      let y = Y(0);
      [['f', 'bar-f'], ['e', 'bar-e'], ['w', 'bar-w']].forEach(([k, c]) => {
        const hh = (d[k] / yMax) * ih;
        if (hh <= 0) return;
        y -= hh;
        svg.append(el('rect', { class: c, x: X(n) - bw * .34, y: y, width: bw * .68, height: Math.max(hh, 0) }));
      });
      if (n % 2 === 0 || w > 640) svg.append(el('text', { x: X(n), y: h - 6, 'text-anchor': 'middle' }, dayLabel(n).replace(' ', w < 560 ? '' : ' ')));
    });
    RELEASES.forEach((r) => {
      const x = X(r.day) - bw / 2;
      svg.append(el('line', { class: 'rel', x1: x, x2: x, y1: m.t - 10, y2: Y(0) }));
      svg.append(el('text', { class: 'rel-t', x: x + 4, y: m.t - 12 + 9 }, r.v));
    });
    if (sel) {
      const pts = sel.ev.map((v, n) => X(n).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ');
      svg.append(el('polyline', { class: 'sel', points: pts, fill: 'none' }));
      const lastN = 13;
      svg.append(el('circle', { class: 'sel-dot', cx: X(lastN), cy: Y(sel.ev[lastN]), r: 4 }));
      const peak = sel.ev.indexOf(Math.max(...sel.ev));
      svg.append(el('text', { class: 'sel-t', x: Math.min(X(peak) + 8, w - m.r - 4), y: Y(sel.ev[peak]) - 6, 'text-anchor': X(peak) > w - 150 ? 'end' : 'start' }, sel.type + ' (selected)'));
    }
    const cur = el('line', { class: 'cur', y1: m.t - 10, y2: Y(0), visibility: 'hidden' });
    svg.append(cur);
    const hit = el('rect', { class: 'hit', x: m.l, y: 0, width: iw, height: h });
    svg.append(hit);
    host.replaceChildren(svg);
    host._geo = { X, bw, cur, data, tot };
    $('#legend').innerHTML = '<span><i style="background:var(--sev-fatal)"></i>Fatal</span><span><i style="background:var(--sev-error)"></i>Error</span><span><i style="background:var(--sev-warn)"></i>Warning</span><span><i style="background:var(--d27-accent);border-color:var(--d27-accent)"></i>Selected issue</span><span>Dashed: releases</span>';
    const rows = data.map((d, n) => '<tr><th scope="row">' + dayLabel(n) + '</th><td class="num">' + d.f + '</td><td class="num">' + d.e + '</td><td class="num">' + d.w + '</td><td class="num">' + tot[n] + '</td><td class="num">' + (sel ? sel.ev[n] : 0) + '</td></tr>').join('');
    $('#chart-tbl').innerHTML = '<table class="data"><caption class="vh">Events per day by severity</caption><thead><tr><th scope="col">Day</th><th scope="col" class="num">Fatal</th><th scope="col" class="num">Error</th><th scope="col" class="num">Warning</th><th scope="col" class="num">Total</th><th scope="col" class="num">' + esc(sel ? sel.type : 'Selected') + '</th></tr></thead><tbody>' + rows + '</tbody></table>';
    const peakAll = tot.indexOf(rawMax);
    $('#chart').setAttribute('aria-label', 'Events per day, ' + dayLabel(0) + ' to ' + dayLabel(13) + '. Peak ' + rawMax + ' on ' + dayLabel(peakAll) + '. Releases 2.13.2, 2.14.0 and 2.14.1 marked. Use the left and right arrow keys to read each day.');
    if (dayCursor != null) showDay(dayCursor, false);
    else $('#readout').textContent = 'Hover, tap or use the arrow keys to read a day.';
  }
  function showDay(n, announce) {
    const g = $('#chart')._geo; if (!g) return;
    n = Math.max(0, Math.min(13, n)); dayCursor = n;
    const x = g.X(n) - g.bw / 2 + g.bw / 2;
    g.cur.setAttribute('x1', x); g.cur.setAttribute('x2', x); g.cur.setAttribute('visibility', 'visible');
    const d = g.data[n]; const sel = byId(state.sel);
    const rel = RELEASES.find((r) => r.day === n);
    $('#readout').textContent = dayLabel(n) + (rel ? ' · release ' + rel.v + ' shipped' : '') + ' · total ' + g.tot[n] + ' (fatal ' + d.f + ', error ' + d.e + ', warning ' + d.w + ')' + (sel ? ' · ' + sel.type + ' ' + sel.ev[n] : '');
  }
  function chartEvents() {
    const host = $('#chart');
    host.addEventListener('pointermove', (e) => {
      const g = host._geo; if (!g) return;
      const r = host.getBoundingClientRect();
      const sx = (e.clientX - r.left) / r.width * (host.firstChild?.viewBox.baseVal.width || r.width);
      showDay(Math.floor((sx - 36) / g.bw), false);
    });
    host.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { showDay((dayCursor ?? -1) + 1); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { showDay((dayCursor ?? 14) - 1); e.preventDefault(); }
      if (e.key === 'Home') { showDay(0); e.preventDefault(); }
      if (e.key === 'End') { showDay(13); e.preventDefault(); }
    });
    host.addEventListener('focus', () => { if (dayCursor == null) showDay(9); });
    new ResizeObserver(() => { if (host._w !== host.clientWidth) { host._w = host.clientWidth; renderChart(); } }).observe(host);
    $('#tbl-btn').addEventListener('click', (e) => {
      const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
      e.currentTarget.setAttribute('aria-pressed', String(on));
      e.currentTarget.textContent = on ? 'Show as chart' : 'Show as table';
      $('#chart-tbl').hidden = !on; host.hidden = on; $('#legend').hidden = on;
    });
  }

  /* ---------- releases and performance ---------- */
  function panels() {
    $('#rel-body').innerHTML = [...RELEASES].reverse().map((r) => '<tr><th scope="row">' + r.v + '</th><td>' + r.at + '</td><td class="num">' + r.fresh + '</td><td class="num">' + r.cf + '</td><td><span class="bar-h"><i style="inline-size:' + r.ad + '%"></i></span>' + r.ad + '%</td></tr>').join('') +
      '<tr><th scope="row">2.13.1</th><td>Nov 24, 10:00</td><td class="num">5</td><td class="num">99.02%</td><td><span class="bar-h"><i style="inline-size:0%"></i></span>0%</td></tr>';
    $('#perf-body').innerHTML = PERF.map((p) => '<tr><th scope="row">' + esc(p.n) + '</th><td class="num">' + fmt(p.p50) + ' ms</td><td class="num">' + fmt(p.p95) + ' ms</td><td class="num">' + p.ap.toFixed(2) + '</td><td>' + spark(p.tr, 110, 24) + '</td></tr>').join('');
    const T = SPANS[0].d;
    $('#trace').innerHTML = '<h3>Slowest trace: POST /api/checkout, 8,020 ms (sample)</h3>' + SPANS.map((s) => '<div class="span' + (s.slow ? ' slow' : '') + '"><span>' + esc(s.n) + '</span><span class="tk"><i style="inset-inline-start:' + (s.s / T * 100).toFixed(2) + '%;inline-size:' + Math.max(.6, s.d / T * 100).toFixed(2) + '%"></i></span><time>' + fmt(s.d) + ' ms</time></div>').join('');
    const tabs = $$('[role="tab"]');
    const show = (name) => {
      tabs.forEach((t) => { const on = t.id === 'tab-' + name; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
      $('#pane-releases').hidden = name !== 'releases'; $('#pane-performance').hidden = name !== 'performance';
    };
    tabs.forEach((t) => {
      t.addEventListener('click', () => show(t.id.slice(4)));
      t.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const o = tabs[1 - tabs.indexOf(t)]; o.focus(); show(o.id.slice(4)); e.preventDefault();
      });
    });
    $$('[data-tab]').forEach((a) => a.addEventListener('click', () => { show(a.dataset.tab); closeRail(); }));
  }

  /* ---------- wiring ---------- */
  const IC = {
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    code: '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>',
    chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  };
  $$('[data-ic]').forEach((a) => a.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + IC[a.dataset.ic] + '</svg>'));
  $$('.rail nav a').forEach((a) => { a.title = $('.lbl', a).textContent; });

  const rail = $('#rail'), scrim = $('#scrim'), menuBtn = $('#menu-btn');
  function openRail() { rail.classList.add('open'); scrim.hidden = false; menuBtn.setAttribute('aria-expanded', 'true'); $('#rail-close').focus(); }
  function closeRail() { if (!rail.classList.contains('open')) return; rail.classList.remove('open'); scrim.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.focus(); }
  menuBtn.addEventListener('click', openRail);
  $('#rail-close').addEventListener('click', closeRail);
  scrim.addEventListener('click', () => { closeRail(); openSheet(false); });

  $('#rows').addEventListener('click', (e) => {
    if (e.target.closest('#tog-closed')) { state.showClosed = !state.showClosed; renderList(); const t = $('#tog-closed'); t && t.focus(); return; } const b = e.target.closest('.row'); if (b) select(b.dataset.id, true); });
  $('#detail').addEventListener('click', (e) => {
    const i = byId(state.sel);
    if (e.target.closest('#back')) { openSheet(false); return; }
    const fb = e.target.closest('.frame > button');
    if (fb) { const open = fb.getAttribute('aria-expanded') !== 'true'; fb.setAttribute('aria-expanded', String(open)); document.getElementById(fb.getAttribute('aria-controls')).hidden = !open; return; }
    const act = e.target.closest('#a-res, #a-ign, #a-own');
    if (!act) return;
    if (act.id === 'a-res') i.status = i.status === 'resolved' ? 'unresolved' : 'resolved';
    if (act.id === 'a-ign') i.status = i.status === 'ignored' ? 'unresolved' : 'ignored';
    if (act.id === 'a-own') i.assignee = owners[(owners.indexOf(i.assignee) + 1) % owners.length];
    const keep = act.id; kpis(); renderList();
    const nb = document.getElementById(keep); if (nb) { nb.focus(); nb.classList.add('flash'); }
  });
  const q = $('#q');
  q.value = state.q; $('#f-status').value = state.status; $('#f-level').value = state.level; $('#f-rel').value = state.rel;
  q.addEventListener('input', () => { state.q = q.value; renderList(); });
  [['#f-status', 'status'], ['#f-level', 'level'], ['#f-rel', 'rel']].forEach(([s, k]) => $(s).addEventListener('change', (e) => { state[k] = e.target.value; renderList(); }));
  function clearAll() { Object.assign(state, { q: '', status: '', level: '', rel: '' }); q.value = ''; ['#f-status', '#f-level', '#f-rel'].forEach((s) => { $(s).value = ''; }); renderList(); }
  $('#clear').addEventListener('click', clearAll); $('#empty-clear').addEventListener('click', clearAll);
  $('#chips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-chip]'); if (!b) return;
    const k = b.dataset.chip; state[k] = ''; if (k === 'q') q.value = ''; else $('#f-' + k).value = '';
    renderList();
  });
  $$('.sort button').forEach((b) => b.addEventListener('click', () => { state.sort = b.dataset.sort; renderList(); }));

  const themeBtn = $('#theme');
  function paintTheme() {
    const dark = document.documentElement.dataset.theme === 'dark';
    themeBtn.setAttribute('aria-pressed', String(dark));
    themeBtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    $('#theme-ic').innerHTML = dark ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>' : '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>';
  }
  themeBtn.addEventListener('click', () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('nj-theme', t); } catch (e) { /* storage blocked */ }
    paintTheme();
  });
  const help = $('#help');
  $('#help-btn').addEventListener('click', () => help.showModal());

  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') { if (rail.classList.contains('open')) closeRail(); else if ($('#detail').classList.contains('open')) openSheet(false); return; }
    const t = e.target;
    if (t.closest && t.closest('input, select, textarea, dialog')) return;
    if (help.open) return;
    const list = filtered(); const idx = list.findIndex((i) => i.id === state.sel);
    if (e.key === 'j' || e.key === 'k') {
      const n = list[Math.max(0, Math.min(list.length - 1, idx + (e.key === 'j' ? 1 : -1)))];
      if (n) { select(n.id, false); const b = $('.row[data-id="' + n.id + '"]'); b && b.focus({ preventScroll: false }); }
    } else if (e.key === 'Enter' && t.classList && t.classList.contains('row')) { /* native click opens */ }
    else if (e.key === 'e') { const i = byId(state.sel); if (i) { i.status = i.status === 'resolved' ? 'unresolved' : 'resolved'; kpis(); renderList(); const b = $('.row[data-id="' + i.id + '"]'); b && b.focus(); } }
    else if (e.key === '/') { e.preventDefault(); q.focus(); }
    else if (e.key === '?') { help.showModal(); }
  });
  narrow.addEventListener('change', () => { $('#detail').classList.remove('open'); document.body.style.overflow = ''; });

  paintTheme(); kpis(); panels(); chartEvents(); renderList();
})();
