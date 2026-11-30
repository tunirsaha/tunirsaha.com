/* agents.js - "agents are building this page" effect, whole site, top to bottom.
   Every text block starts empty and is written once, the first time it scrolls into view:
   Sonnet 5.5 draws a box around it, Haiku 5.5 types into it. Two pipelined cursors, capped
   per-block time, and the backlog speeds up so nobody waits. Work-history bullets are
   written on a role's first open only. Text is always restored in full when cancelled. */
(function () {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var main = document.querySelector('main'); if (!main) return;

  var SONNET = ['Sonnet 5.5', '#5b4bd6'], HAIKU = ['Haiku 5.5', '#b04a28'];
  // live data, counters, hidden panels and decoration are never touched
  var SKIP = '.crawl-links,.hero__sys,.acc__body,.exp__back,[data-count],[aria-hidden="true"],[id]:not(section):not(main),title,script,style,noscript';

  /* ---------- units: one per visual text block ---------- */
  function unitOf(n) {
    var p = n.parentElement;
    if (p.closest('svg')) return p.closest('text');
    while (p && p !== main) {
      var d = getComputedStyle(p).display;
      if (d !== 'inline' && d !== 'contents') return p;
      p = p.parentElement;
    }
    return null;
  }
  // skip rules apply to ancestors inside the root only, so a hidden panel can be collected by passing the panel itself
  function skipped(p, root) { var m = p.closest(SKIP); return !!m && !m.contains(root); }
  function collect(root) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), map = new Map(), out = [], n, u;
    while ((n = w.nextNode())) {
      if (!n.nodeValue.trim() || skipped(n.parentElement, root) || !(u = unitOf(n))) continue;
      if (!map.has(u)) { map.set(u, []); out.push(u); }
      map.get(u).push(n);
    }
    return out.map(function (el) { var nodes = map.get(el); return prep(el, nodes); }).filter(Boolean);
  }
  var seq = 0;
  function prep(el, nodes) {
    if (!el.getClientRects().length) return null; // display:none (e.g. the other schematic) stays as is
    el._n = nodes; el._t = nodes.map(function (x) { return x.nodeValue; });
    el._len = el._t.reduce(function (a, s) { return a + s.length; }, 0);
    el._run = 0; el._i = seq++; el._st = 0;
    return el;
  }
  function lock(el) { // keep layout from jumping while empty
    if (el.closest('svg')) return;
    var cs = getComputedStyle(el), pd = getComputedStyle(el.parentElement).display;
    el._h = el.offsetHeight; el._w = el.offsetWidth;
    el.style.minHeight = el._h + 'px';
    if (cs.display.indexOf('inline') === 0 || /flex|grid/.test(pd)) el.style.minWidth = el._w + 'px';
  }
  function blank(el) { el._n.forEach(function (n) { n.nodeValue = ''; }); }
  function write(el, k) { // first k chars across all nodes; returns {node,len} of the caret
    var last = null, left = k;
    for (var i = 0; i < el._n.length; i++) {
      var s = el._t[i], take = Math.min(left, s.length);
      el._n[i].nodeValue = s.slice(0, take); left -= take;
      if (take) last = el._n[i];
      if (left <= 0) { for (var j = i + 1; j < el._n.length; j++) el._n[j].nodeValue = ''; break; }
    }
    return last;
  }
  function box(el, on) {
    if (el.closest('svg')) return;
    el.style.transition = 'outline-color .25s,background-color .25s';
    el.style.outline = on ? '1.5px solid ' + SONNET[1] : '';
    el.style.outlineOffset = on ? '5px' : '';
    el.style.backgroundColor = on ? SONNET[1] + '14' : '';
  }
  // a link/button whose text is momentarily empty keeps its accessible name via aria-label until all its text is written
  function track(us) {
    us.forEach(function (u) {
      var a = u.closest('a,button');
      if (!a) return;
      u._a = a;
      if (!a._pend) {
        a._pend = 0;
        if (!a.hasAttribute('aria-label')) { a._lbl = 1; a.setAttribute('aria-label', a.textContent.replace(/\s+/g, ' ').trim() || a.getAttribute('href') || ''); }
      }
      a._pend++;
    });
  }
  function finish(el) {
    if (el._st !== 2 && el._a && --el._a._pend <= 0 && el._a._lbl) { el._a.removeAttribute('aria-label'); el._a._lbl = 0; }
    el._n.forEach(function (n, k) { n.nodeValue = el._t[k]; });
    box(el, false);
    el.style.minHeight = el.style.minWidth = '';
    el._st = 2;
  }

  /* ---------- the two cursors ---------- */
  var cur = {};
  function show(a) {
    var c = cur[a[0]];
    if (!c) {
      c = cur[a[0]] = document.createElement('div');
      c.setAttribute('aria-hidden', 'true');
      c.style.cssText = 'position:fixed;left:0;top:0;z-index:9998;pointer-events:none;will-change:transform;transition:transform .2s cubic-bezier(.2,.8,.2,1)';
      c.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" style="display:block"><path d="M1 1l5 14 2-6 6-2z" fill="' + a[1] + '" stroke="#fff"/></svg>' +
        '<span style="position:absolute;left:14px;top:14px;padding:1px 6px;font:600 11px/1.4 JetBrains Mono,monospace;color:#fff;background:' + a[1] + ';white-space:nowrap">' + a[0] + '</span>';
      var s = Math.floor(Math.random() * 4), W = innerWidth, H = innerHeight;
      c.style.transform = 'translate(' + (s === 0 ? -60 : s === 1 ? W + 60 : Math.random() * W) + 'px,' + (s === 2 ? -60 : s === 3 ? H + 60 : Math.random() * H) + 'px)';
      document.body.appendChild(c); c.offsetWidth; // flush so the fly-in animates
    }
    clearTimeout(c._t); c.style.opacity = 1; c._ping = Date.now();
    return c;
  }
  function moveTo(a, x, y) { var c = show(a); c.style.transform = 'translate(' + x + 'px,' + y + 'px)'; }
  function idle(a) { // fade out, then remove
    var c = cur[a[0]]; if (!c) return;
    clearTimeout(c._t);
    c._t = setTimeout(function () { c.remove(); if (cur[a[0]] === c) delete cur[a[0]]; }, 600);
  }
  function startOf(el) { var r = el.getBoundingClientRect(); return [r.left + 4, r.top + Math.min(12, r.height / 2)]; }
  function caret(el, node) {
    if (!node) { var s = startOf(el); return moveTo(HAIKU, s[0], s[1]); }
    try {
      var r = document.createRange(), L = node.nodeValue.length;
      r.setStart(node, L - 1); r.setEnd(node, L);
      var b = r.getBoundingClientRect(); moveTo(HAIKU, b.right, b.top + b.height / 2);
    } catch (e) { /* cursor position is cosmetic; never let it stall the writer */ }
  }
  // safety net: any cursor idle >3s (cancelled run, hidden tab) is removed
  setInterval(function () {
    Object.keys(cur).forEach(function (k) { var c = cur[k]; if (Date.now() - c._ping > 3000) { c.remove(); delete cur[k]; } });
  }, 1000);

  /* ---------- pipeline: sonnet boxes ahead, haiku types behind ---------- */
  var q = [], tq = [], boxing = false, typing = false, boxAt = 0, typeAt = 0, cur_ = null;
  function inView(el) { var r = el.getBoundingClientRect(); return r.bottom > -20 && r.top < innerHeight + 20; }
  function enqueue(el) {
    if (el._st) return; el._st = 1;
    var i = q.length; while (i && q[i - 1]._i > el._i) i--;
    q.splice(i, 0, el); pumpBox();
  }
  // not on screen when its turn came: stay blank and wait to be scrolled to again
  function defer(el) { box(el, false); write(el, 0); el._st = 0; io.observe(el); }
  function cancel(el) {
    el._run++; q = q.filter(function (x) { return x !== el; }); tq = tq.filter(function (x) { return x !== el; });
    finish(el);
  }
  function pumpBox() {
    if (boxing || tq.length >= 3) return;
    var el = q.shift();
    if (!el) return idle(SONNET);
    if (!inView(el)) { defer(el); return pumpBox(); }
    boxing = true; boxAt = Date.now(); var run = el._run, s = startOf(el);
    moveTo(SONNET, s[0], s[1]);
    setTimeout(function () {
      try { if (el._run === run) { box(el, true); tq.push(el); pumpType(); } } finally { boxing = false; pumpBox(); }
    }, Math.max(20, 100 / Math.max(1, (q.length + tq.length) / 3)));
  }
  function pumpType() {
    if (typing) return;
    var el = tq.shift();
    while (el && !inView(el)) { defer(el); el = tq.shift(); }
    if (!el) { idle(HAIKU); return pumpBox(); }
    typing = true; typeAt = Date.now(); cur_ = el; var run = el._run, s = startOf(el);
    moveTo(HAIKU, s[0], s[1]);
    var speed = Math.max(1, (q.length + tq.length) / 2); // backlog -> faster
    var dur = Math.max(30, Math.min(325, el._len * 4.5) / speed);
    function done() { if (cur_ !== el) return; finish(el); typing = false; cur_ = null; pumpType(); pumpBox(); }
    setTimeout(function () {
      if (el._run !== run) return done();
      var t0 = performance.now();
      (function f(now) {
        if (el._run !== run || !inView(el)) return done(); // scrolled away mid-write: finish it instantly
        var k = Math.min(el._len, Math.floor((now - t0) / dur * el._len));
        caret(el, write(el, k));
        if (k >= el._len) return done();
        requestAnimationFrame(f);
      })(t0);
    }, Math.max(10, 90 / speed));
  }

  // watchdog: if a stage ever hangs, unstick the pipeline so the page keeps building
  setInterval(function () {
    if (typing && Date.now() - typeAt > 2500 && cur_) { var e = cur_; cur_ = null; finish(e); typing = false; pumpType(); }
    if (boxing && Date.now() - boxAt > 1000) { boxing = false; pumpBox(); }
  }, 700);

  /* ---------- wiring ---------- */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); enqueue(e.target); } });
  }, { threshold: 0 });

  function init() {
    var us = collect(main);
    track(us);                      // before any text is blanked
    us.forEach(lock);               // read all sizes first, then write (no layout thrash)
    us.forEach(function (u) { blank(u); io.observe(u); });
    document.querySelectorAll('[data-acc]').forEach(watchAcc);
    document.querySelectorAll('[data-card]').forEach(watchCard);
  }

  // lab cards: the detail side is written the first time the card is opened
  function watchCard(card) {
    var back = card.querySelector('.exp__back'), seen = false, us = [];
    if (!back) return;
    new MutationObserver(function () {
      if (!card.classList.contains('is-flipped')) { us.forEach(function (u) { if (u._st !== 2) cancel(u); }); return; }
      if (seen) return; seen = true;
      us = collect(back); track(us); us.forEach(lock);
      us.forEach(function (u) { blank(u); enqueue(u); });
    }).observe(card, { attributes: true, attributeFilter: ['class'] });
  }

  // work history: bullets are written on a role's first open only; closing mid-write restores them
  function watchAcc(acc) {
    var hd = acc.querySelector('.acc__hd'), body = acc.querySelector('.acc__body'), seen = false, us = [];
    new MutationObserver(function () {
      if (hd.getAttribute('aria-expanded') !== 'true') { us.forEach(function (u) { if (u._st !== 2) cancel(u); }); return; }
      if (seen) return; seen = true;
      us = collect(body); track(us); us.forEach(lock);
      us.forEach(function (u) { blank(u); enqueue(u); });
    }).observe(hd, { attributes: true, attributeFilter: ['aria-expanded'] });
  }

  function go() { if (document.body.classList.contains('is-loading')) return setTimeout(go, 150); init(); }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go();
})();
