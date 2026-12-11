/* Nightjar landing: demo states, hero beat, pointer planes, nightfall grouping, eye. No dependencies. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---- demo state switch + read-out ---- */
  for (const demo of $$('[data-d27-demo]')) {
    const say = $('[data-d27-demo-say]', demo);
    demo.addEventListener('change', (e) => {
      if (e.target.name !== 'd27-demo-state') return;
      demo.dataset.state = e.target.value;
      const pane = $('[data-d27-state="' + CSS.escape(e.target.value) + '"]', demo);
      if (say && pane) say.textContent = pane.innerText.replace(/\s+/g, ' ').trim().slice(0, 140);
    });
  }

  /* ---- hero: pause, pointer planes ---- */
  const art = $('#hero-art');
  const pause = $('[data-d27-pause]');
  let paused = false;
  pause.addEventListener('click', () => {
    paused = !paused;
    art.classList.toggle('is-paused', paused);
    pause.setAttribute('aria-pressed', String(paused));
    $('span', pause).textContent = paused ? 'Resume scene' : 'Pause scene';
  });
  if (matchMedia('(pointer: fine)').matches && !reduce.matches) {
    const stage = art.parentElement;
    stage.addEventListener('pointermove', (e) => {
      if (paused) return;
      const r = art.getBoundingClientRect();
      art.style.setProperty('--px', (((e.clientX - r.left) / r.width) - 0.5).toFixed(3) * -1);
      art.style.setProperty('--py', (((e.clientY - r.top) / r.height) - 0.5).toFixed(3) * -1);
    });
    stage.addEventListener('pointerleave', () => { art.style.setProperty('--px', 0); art.style.setProperty('--py', 0); });
  }

  /* ---- the beat: release a bug, the bird logs it ---- */
  const bugs = [
    ['ReferenceError', 'coupon is not defined'],
    ['RangeError', 'Invalid array length in cart'],
    ['SyntaxError', 'Unexpected token < in JSON'],
    ['TypeError', 'undefined is not iterable'],
    ['NetworkError', 'fetch failed: /api/price'],
  ];
  let caught = 0;
  const moth = $('#catchMoth');
  const snap = $('#snap');
  const bird = $('#bird');
  const logged = $('#logged');
  const demo = $('[data-d27-demo]');
  const say = $('[data-d27-demo-say]');
  let busy = false;

  function logSighting() {
    const [t, m] = bugs[caught % bugs.length];
    caught += 1;
    const ul = $('[data-d27-state="' + demo.dataset.state + '"] .d27-demo-rows', demo);
    const li = document.createElement('li');
    li.className = 'new';
    li.innerHTML = '<span class="t"></span><span class="m"></span><span class="n">1</span>';
    $('.t', li).textContent = t; $('.m', li).textContent = m;
    ul.prepend(li);
    if (ul.children.length > 3) ul.lastElementChild.remove();
    logged.textContent = '· ' + caught + ' logged by you';
    say.textContent = 'Sighting logged: ' + t + ', ' + m;
  }

  function quad(p0, p1, p2, t) {
    const u = 1 - t;
    return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
  }

  $('#catch').addEventListener('click', () => {
    if (busy) return;
    if (reduce.matches) { logSighting(); return; }
    busy = true;
    const start = [720, 50], ctrl = [360, -10 + (caught % 3) * 40], end = [80, 196];
    moth.setAttribute('opacity', '1');
    const dur = 1100, t0 = performance.now();
    (function frame(now) {
      const k = Math.min(1, (now - t0) / dur);
      const e = k * k * (3 - 2 * k);
      const [x, y] = quad(start, ctrl, end, e);
      moth.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') scale(' + (1 - 0.35 * k).toFixed(2) + ')');
      if (k < 1) return requestAnimationFrame(frame);
      moth.setAttribute('opacity', '0');
      bird.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-1.8deg)' }, { transform: 'rotate(0)' }], { duration: 260, easing: 'ease-out' });
      snap.animate([{ opacity: 0.9, r: 4 }, { opacity: 0, r: 46 }], { duration: 520, easing: 'ease-out' });
      logSighting();
      setTimeout(() => { moth.setAttribute('transform', 'translate(720 50)'); busy = false; }, 520);
    })(t0);
  });

  /* ---- nightfall: fold events into sightings ---- */
  const groups = {
    a: { t: 'TypeError', loc: 'CartSummary.tsx:48', n: 9, msgs: ["reading 'items' of undefined"] },
    b: { t: 'TimeoutError', loc: 'POST /api/checkout', n: 7, msgs: ['exceeded 8000ms'] },
    c: { t: 'ChunkLoadError', loc: 'chunk 31', n: 5, msgs: ['Loading chunk 31 failed'] },
    d: { t: 'RangeError', loc: 'priceFormat.ts:12', n: 3, msgs: ['toFixed() digits out of range'] },
  };
  const seq = 'abcabadcbaabcabdacbadcba';
  const stream = $('#stream');
  const sw = $('#group-sw');
  const times = [];
  let sec = 7;
  for (let i = 0; i < seq.length; i++) { sec += 3 + ((i * 7) % 11); times.push('02:14:' + String(sec % 60).padStart(2, '0')); }
  const evs = [];
  seq.split('').forEach((g, i) => {
    const d = groups[g];
    const el = document.createElement('div');
    el.className = 'ev g' + g;
    el.dataset.g = g;
    el.innerHTML = '<span></span><span class="m"></span><time></time>';
    el.children[0].textContent = d.t;
    el.children[1].textContent = d.msgs[0];
    el.children[2].textContent = times[i];
    el.style.order = i * 10;
    stream.append(el); evs.push(el);
  });
  const heads = {};
  Object.keys(groups).forEach((g, gi) => {
    const h = document.createElement('div');
    h.className = 'gh g' + g;
    h.innerHTML = '<span></span><small></small>';
    h.children[0].textContent = groups[g].t + ' · ' + groups[g].loc;
    h.children[1].textContent = groups[g].n + ' events, 1 sighting';
    h.style.order = gi * 1000 - 1;
    stream.append(h); heads[g] = h;
  });
  const seen = {};
  evs.forEach((e, i) => {
    e.style.viewTransitionName = 'ev' + i;
    if (!seen[e.dataset.g]) { seen[e.dataset.g] = 1; e.classList.add('lead'); e.dataset.n = groups[e.dataset.g].n; }
  });
  Object.keys(heads).forEach((g) => { heads[g].style.viewTransitionName = 'gh' + g; });
  function flip(fn) {
    if (reduce.matches || !document.startViewTransition) { fn(); return; }
    document.startViewTransition(fn);
  }
  function setGrouped(on) {
    flip(() => {
      stream.classList.toggle('grouped', on);
      evs.forEach((e, i) => { e.style.order = on ? 'abcd'.indexOf(e.dataset.g) * 1000 + i : i * 10; });
    });
    sw.setAttribute('aria-pressed', String(on));
    $('#t-issues').textContent = on ? '4' : '24';
    $('#t-label').textContent = on ? 'sightings, grouped by stack trace' : 'events, ungrouped';
  }
  sw.addEventListener('click', () => setGrouped(sw.getAttribute('aria-pressed') !== 'true'));
  let autoDone = false;
  new IntersectionObserver((en, ob) => {
    if (en[0].isIntersecting && !autoDone) {
      autoDone = true;
      setTimeout(() => { if (sw.getAttribute('aria-pressed') !== 'true') setGrouped(true); }, reduce.matches ? 0 : 1400);
      ob.disconnect();
    }
  }, { threshold: 0.55 }).observe(stream);
  $('a[href="#nightfall"].btn')?.addEventListener('click', () => setTimeout(() => setGrouped(false), 50));

  /* ---- the eye in the call to action ---- */
  const cta = $('#start');
  const pupil = $('#pupil');
  new IntersectionObserver((en) => cta.classList.toggle('is-open', en[0].isIntersecting), { threshold: 0.4 }).observe(cta);
  if (matchMedia('(pointer: fine)').matches && !reduce.matches) {
    addEventListener('pointermove', (e) => {
      const r = pupil.ownerSVGElement.getBoundingClientRect();
      const nx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 500));
      const ny = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / 400));
      pupil.style.transform = 'translate(' + (nx * 26).toFixed(1) + 'px,' + (ny * 9).toFixed(1) + 'px)';
    }, { passive: true });
  }
  if (reduce.matches) cta.classList.add('is-open');
})();
