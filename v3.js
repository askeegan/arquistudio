// =======================================================================
// ARQUI STUDIO — v3 behaviour (plain JS, no framework)
// Transitions modelled on wearebulletproof.com:
//   loader split → hero film + words → intro slides over the hero (inset photo flicks)
//   → outlined "a" draws in, becomes an image window, grows to fill the screen
//   → auto-playing featured slides with split letter blocks
//   → pinned work list, image follows the active name → sideways word rows over Bali
//   → footer slides out from under the page, logo and STUDIO split apart.
// Scroll effects write one CSS variable per section (--p, 0 to 1); CSS does the rest.
// Everything respects prefers-reduced-motion.
// =======================================================================
(function () {
  'use strict';
  var root = document.documentElement;
  var motionOn = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(pointer: fine)').matches;
  // On iPhone, Safari scrolls at 120 Hz on its own thread but scroll-tied effects only update at ~60 Hz,
  // so anything moved on every scroll step visibly lags the page. Phones get timed versions instead (is-touch).
  if (!finePointer) document.documentElement.classList.add('is-touch');
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v) { return Math.min(1, Math.max(0, v)); };

  // services scroll sideways as you scroll down (with motion on); set up first so the drag code below skips it
  var svc = $('.svc'), svcPin = svc && $('.svc-pin', svc), svcRow = svc && $('.svc-row', svc);
  var svcFrom = 0, svcTravel = 0;
  if (svc && svcPin && svcRow && motionOn) svc.classList.add('is-h');
  // Where the browser can tie an animation to the scroll itself (CSS scroll-driven animations), the row is
  // moved by CSS: it then moves in the same frame as the page, with no lag behind fast touch scrolling.
  var svcCSS = !!(window.CSS && CSS.supports && CSS.supports('animation-timeline: view()') && CSS.supports('animation-range: contain 0% contain 100%'));
  if (svc && svc.classList.contains('is-h') && svcCSS) svc.classList.add('is-sd');
  function sizeSvc() {
    if (!svc || !svc.classList.contains('is-h')) return;
    // measure the row in its pinned layout (cards sized to fit the screen's height, side by side)
    svc.classList.add('is-pin');
    var W = window.innerWidth, rowW = svcRow.scrollWidth;
    // the row starts in its normal place (first card at the page margin) and slides left just far enough to
    // bring the last card in; if all the cards already fit on screen there's nothing to slide, so no pin and
    // the cards go back to filling the width as normal
    svcFrom = 0;
    var to = Math.min(0, W - rowW);
    svcTravel = svcFrom - to;
    svc.classList.toggle('is-pin', svcTravel > 1);
    svc.style.height = svcTravel > 1 ? 'calc(100svh + ' + svcTravel.toFixed(0) + 'px)' : '';   // svh: phones' toolbars sliding in/out must not change the page height   // one screen pinned + 1px of scroll per px of travel
    svcRow.style.setProperty('--svc-from', svcFrom.toFixed(1) + 'px');
    svcRow.style.setProperty('--svc-to', to.toFixed(1) + 'px');
  }
  function svcFrame() {
    if (!svcTravel || svcCSS) return;
    var p = clamp(-svc.getBoundingClientRect().top / svcTravel);
    svcRow.style.transform = 'translate3d(' + (svcFrom - p * svcTravel).toFixed(1) + 'px,0,0)';
  }

  // prices: the same idea, but only when the three cards don't fit side by side (small windows, iPad, phones).
  // If a card is taller than the screen it can't be held still, so the row stays swipeable instead.
  var prSlide = $('.pr-slide'), prPin = prSlide && $('.pr-pin', prSlide), prRow = prSlide && $('.pr-grid', prSlide);
  var prTravel = 0, prTop = 0;
  if (prSlide && svcCSS) prSlide.classList.add('is-sd');
  function sizePr() {
    if (!prSlide || !motionOn) return;
    prSlide.classList.add('is-pin');
    var room = document.documentElement.clientHeight, h = prPin.offsetHeight, head = 64;
    prTravel = Math.max(0, prRow.scrollWidth - document.documentElement.clientWidth);
    var ok = window.matchMedia('(max-width: 1023px)').matches && prTravel > 1 && h + head + 8 <= room;
    prSlide.classList.toggle('is-pin', ok);
    if (!ok) { prTravel = 0; prSlide.style.height = ''; prRow.style.transform = ''; return; }
    prRow.scrollLeft = 0;
    prTop = Math.max(head, (room - h) / 2);
    prSlide.style.height = (h + prTravel).toFixed(0) + 'px';
    prSlide.style.setProperty('--pr-top', prTop.toFixed(0) + 'px');
    prSlide.style.setProperty('--pr-end', (room - prTop - h).toFixed(0) + 'px');
    prSlide.style.setProperty('--pr-to', (-prTravel).toFixed(1) + 'px');
    prFrame();
  }
  function prFrame() {
    if (!prTravel || svcCSS) return;
    var p = clamp((prTop - prSlide.getBoundingClientRect().top) / prTravel);
    prRow.style.transform = 'translate3d(' + (-p * prTravel).toFixed(1) + 'px,0,0)';
  }
  // tabbing to a button on a card that is still off to the side scrolls the page to where that card shows
  if (prRow) prRow.addEventListener('focusin', function (e) {
    var card = e.target.closest('.pr-col');
    if (!prTravel || !card || !e.target.matches(':focus-visible')) return;
    var y = window.scrollY + prSlide.getBoundingClientRect().top - prTop + Math.min(prTravel, card.offsetLeft);
    if (window.arquiLenis) window.arquiLenis.scrollTo(y); else window.scrollTo(0, y);
  });

  // ---------- booking ----------
  // Paste the booking page address here (for example a Cal.com or Calendly link).
  // Every link marked data-book then goes straight to it; offer buttons also pass the offer name.
  // While it's empty, those links scroll to the contact footer instead.
  var BOOKING_URL = '';
  if (BOOKING_URL) {
    $$('[data-book]').forEach(function (a) {
      var offer = a.getAttribute('data-book');
      a.href = offer ? BOOKING_URL + (BOOKING_URL.indexOf('?') < 0 ? '?' : '&') + 'offer=' + encodeURIComponent(offer) : BOOKING_URL;
      a.removeAttribute('data-todo');
    });
  }

  // ---------- section progress: 0 when its top reaches the viewport top, 1 when its bottom does ----------
  function progress(el) {
    var r = el.getBoundingClientRect(), span = r.height - window.innerHeight;
    return span > 0 ? clamp(-r.top / span) : clamp(1 - r.bottom / (r.height + window.innerHeight));
  }
  // progress while an element passes through the viewport (0 entering at the bottom, 1 leaving at the top)
  function passage(el) {
    var r = el.getBoundingClientRect();
    return clamp((window.innerHeight - r.top) / (window.innerHeight + r.height));
  }

  // ---------- 1. loader → open ----------
  var opened = false;
  function open() {
    if (opened) return; opened = true;
    root.classList.remove('is-loading');
    // a short timeout, not a frame callback, so a tab opened in the background doesn't stay black
    setTimeout(function () { root.classList.add('is-open'); }, 30);
  }
  var vid = $('.hero-vid');
  if (!motionOn) open();
  else {
    var ready = [new Promise(function (r) { setTimeout(r, 2200); })];
    var waits = [];
    if (document.fonts && document.fonts.load) waits.push(document.fonts.load('500 100px "Open Sauce Sans"'));
    if (vid) waits.push(new Promise(function (r) { if (vid.readyState >= 2) r(); else vid.addEventListener('loadeddata', r, { once: true }); }));
    waits.push(new Promise(function (r) { setTimeout(r, 600); }));   // let the loader be seen
    ready.push(Promise.all(waits));
    Promise.race(ready).then(open, open);
  }

  // ---------- hero: 3D safety net ----------
  var heroEl = $('.hero');
  // if the 3D "a" hasn't started within 4s (no WebGL, CDN blocked, opened as a file), show the flat fallback
  setTimeout(function () { if (heroEl && !heroEl.classList.contains('has-3d')) heroEl.classList.add('no-3d'); }, 4000);

  // ---------- intro blast: the exit transition from the intro into the letter section ----------
  // The intro's content is pinned while you scroll through it. Then, scroll-scrubbed:
  //   · the headline breaks into letters that fly out towards the viewer in 3D, spinning,
  //     centre letters first, each on its own fixed random path (so scrolling back reassembles it);
  //   · the photo rushes at the screen and twists away;
  //   · the copy and button blur and drop away;
  //   · a lime shockwave ring blasts out from the middle, leaving a clean white page for the "a".
  var blast = $('[data-blast]'), chars = [];
  var blastImg = blast ? $('.it-img', blast) : null;
  var blastSoft = blast ? $$('.intro-copy, .in-stick > .pill', blast) : [];
  var blastWave = blast ? $('.in-wave', blast) : null;
  if (blast && motionOn) {
    $$('.it-line', blast).forEach(function (line) {
      var txt = line.textContent;
      line.setAttribute('aria-label', txt);
      line.textContent = '';
      txt.split('').forEach(function (c) {
        var s = document.createElement('span');
        s.className = 'ch'; s.setAttribute('aria-hidden', 'true'); s.textContent = c;
        line.appendChild(s);
        chars.push({ el: s, r: [Math.random(), Math.random(), Math.random(), Math.random(), Math.random()] });
      });
    });
  }
  function measureBlast() {
    if (!chars.length) return;
    chars.forEach(function (c) { c.el.style.transform = ''; c.el.style.opacity = ''; });
    var box = $('.in-stick', blast).getBoundingClientRect();
    var cx = box.left + box.width / 2, cy = box.top + box.height / 2;
    var reach = Math.max(window.innerWidth, window.innerHeight), far = 0;
    chars.forEach(function (c) {
      var b = c.el.getBoundingClientRect();
      var dx = b.left + b.width / 2 - cx, dy = b.top + b.height / 2 - cy, len = Math.hypot(dx, dy) || 1;
      c.d = len; far = Math.max(far, len);
      var dist = reach * (0.8 + c.r[0] * 0.9);
      // outward from the centre, bent a little at random so it doesn't look like a perfect star
      var ang = Math.atan2(dy, dx) + (c.r[1] - 0.5) * 0.9;
      c.x = Math.cos(ang) * dist; c.y = Math.sin(ang) * dist - reach * 0.15 * c.r[2];
      c.z = 250 + c.r[2] * 900;
      c.rx = (c.r[3] - 0.5) * 720; c.ry = (c.r[4] - 0.5) * 720; c.rz = (c.r[1] - 0.5) * 540;
    });
    chars.forEach(function (c) { c.delay = (c.d / far) * 0.35; });
  }
  function blastFrame() {
    if (!chars.length) return;
    // nothing moves for the first 35% of the pinned scroll, so the intro can be read; then the blast plays
    var e = clamp((progress(blast) - 0.35) / 0.6);
    chars.forEach(function (c) {
      var t = clamp((e - c.delay) / 0.65), k = t * t;
      if (t <= 0) { c.el.style.transform = ''; c.el.style.opacity = ''; return; }
      c.el.style.transform = 'translate3d(' + (c.x * k).toFixed(1) + 'px,' + (c.y * k).toFixed(1) + 'px,' + (c.z * k).toFixed(1) + 'px) rotateX(' + (c.rx * t).toFixed(1) + 'deg) rotateY(' + (c.ry * t).toFixed(1) + 'deg) rotateZ(' + (c.rz * t).toFixed(1) + 'deg)';
      c.el.style.opacity = (1 - clamp((t - 0.55) / 0.45)).toFixed(3);
    });
    if (blastImg) {
      var ti = clamp(e / 0.8);
      blastImg.style.transform = ti > 0 ? 'translateZ(' + (ti * ti * 900).toFixed(1) + 'px) rotate(' + (ti * -32).toFixed(1) + 'deg)' : '';
      blastImg.style.opacity = ti > 0 ? (1 - clamp((ti - 0.5) / 0.5)).toFixed(3) : '';
    }
    // the copy and button stay sharp until the headline is already flying apart
    var ts = clamp((e - 0.25) / 0.45);
    blastSoft.forEach(function (el) {
      el.style.filter = ts > 0 && finePointer ? 'blur(' + (ts * 14).toFixed(1) + 'px)' : '';   // blur is too heavy for phones
      el.style.transform = ts > 0 ? 'translateY(' + (ts * 90).toFixed(1) + 'px)' : '';
      el.style.opacity = ts > 0 ? (1 - ts).toFixed(3) : '';
    });
    if (blastWave) {
      var w = clamp((e - 0.15) / 0.6);
      blastWave.style.setProperty('--w', (w * 5).toFixed(3));
      blastWave.style.setProperty('--wo', (w > 0 && w < 1 ? Math.min(1, w * 6) * (1 - w) : 0).toFixed(3));
    }
  }

  // ---------- 2. rise-in as things enter ----------
  var risers = $$('[data-rise]');
  if ('IntersectionObserver' in window && motionOn) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var sibs = $$('[data-rise]', e.target.parentNode);
        e.target.style.transitionDelay = Math.max(0, sibs.indexOf(e.target)) * 0.08 + 's';
        e.target.classList.add('is-in');
        io.unobserve(e.target);
        // in a sideways slider the cards off to the right never scroll into view vertically, so reveal the whole row together
        if (e.target.parentNode.hasAttribute('data-drag')) sibs.forEach(function (el, i) {
          if (el.classList.contains('is-in')) return;
          el.style.transitionDelay = i * 0.08 + 's'; el.classList.add('is-in'); io.unobserve(el);
        });
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    risers.forEach(function (el) { io.observe(el); });
  } else risers.forEach(function (el) { el.classList.add('is-in'); });

  // ---------- 3. image changes (intro inset, letter window): a slow, clean cross-fade every few seconds while on screen.
  // The next image fades in on top while the current one stays fully visible underneath, so there's no dip or flash. ----------
  function flicker(box, ms) {
    var imgs = $$('img', box), i = 0, t = null;
    if (imgs.length < 2 || !motionOn) return { start: function () {}, stop: function () {} };
    return {
      show: show, count: imgs.length,
      start: function () { if (t || !ms) return; t = setInterval(function () { show((i + 1) % imgs.length); }, ms); },
      stop: function () { clearInterval(t); t = null; }
    };
    function show(n) {
      if (n === i) return;
      var prev = imgs[i];
      imgs.forEach(function (im) { im.classList.remove('is-prev'); });
      prev.classList.remove('is-on'); prev.classList.add('is-prev');
      i = n; imgs[i].classList.add('is-on');
    }
  }
  // data-flick="scroll": the images follow the scroll instead of a timer, so none are missed (intro photo)
  var flicks = $$('[data-flick]').map(function (box) { return { box: box, f: flicker(box, box.getAttribute('data-flick') === 'scroll' ? 0 : 2400) }; });
  var introFlick = flicks.filter(function (x) { return x.box.getAttribute('data-flick') === 'scroll'; })[0];
  function introImages() {
    if (!introFlick || !introFlick.f.show) return;
    // equal turns on screen: from when the photo is fully in view (as the intro rises) until the words
    // blast apart (35% of its pinned scroll), each photo gets the same amount of scrolling
    // (layout positions, not on-screen boxes: the section's tilt-in and the photo's rise would skew the first turn)
    var vh = window.innerHeight, span = Math.max(1, blast.offsetHeight - vh);
    var top = -window.scrollY;
    for (var el = blast; el; el = el.offsetParent) top += el.offsetTop;
    var box = introFlick.box, pin = box.closest('.in-stick'), off = box.offsetHeight;   // photo's bottom within the pinned screen
    for (el = box; el && el !== pin; el = el.offsetParent) off += el.offsetTop;
    var from = vh - off, to = -0.35 * span;                                  // section-top positions: start, end
    var t = clamp((from - top) / (from - to));
    introFlick.f.show(Math.min(introFlick.f.count - 1, Math.floor(t * introFlick.f.count)));
  }
  if ('IntersectionObserver' in window) {
    var fio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var f = flicks.filter(function (x) { return x.box === e.target; })[0];
        if (f) { if (e.isIntersecting) f.f.start(); else f.f.stop(); }
      });
    });
    flicks.forEach(function (x) { fio.observe(x.box); });
  }

  // ---------- 4. experiments: autoplay every 7s while visible; names split into letter blocks ----------
  var feat = $('[data-feat]');
  var slides = feat ? $$('.fs', feat) : [];
  var dots = feat ? $$('.fs-dots button', feat) : [];
  var cur = 0, timer = null, DUR = 7000;   // long enough to take in four images
  slides.forEach(function (s) {
    // the name on one line, each letter its own block so they rise in a stagger
    if ($('.fs-logo', s)) return;   // slides with a brand logo show that instead of letter blocks
    var name = s.getAttribute('data-name') || '', h = $('.fs-name', s), rows = [name];
    rows.forEach(function (row, r) {
      var div = document.createElement('div'); div.className = 'fs-row'; div.setAttribute('aria-hidden', 'true');
      row.split('').forEach(function (ch, c) {
        var b = document.createElement('b'); b.textContent = ch;
        b.style.transitionDelay = (0.25 + r * 0.08 + c * 0.05) + 's';
        div.appendChild(b);
      });
      h.appendChild(div);
    });
  });
  function go(n) {
    if (!slides.length || n === cur) return;
    var prev = slides[cur];
    prev.classList.remove('is-on'); prev.classList.add('is-out'); prev.setAttribute('aria-hidden', 'true');
    setTimeout(function () { prev.classList.remove('is-out'); }, 1200);
    dots[cur].classList.remove('is-on'); dots[cur].setAttribute('aria-selected', 'false');
    cur = n;
    slides[cur].classList.add('is-on'); slides[cur].removeAttribute('aria-hidden');
    dots[cur].classList.add('is-on'); dots[cur].setAttribute('aria-selected', 'true');
    restartDot();
  }
  function restartDot() { var i = $('i', dots[cur]); if (!i) return; i.style.animation = 'none'; void i.offsetWidth; i.style.animation = ''; }
  function play() { if (!motionOn || timer) return; feat.classList.remove('is-paused'); restartDot(); timer = setInterval(function () { go((cur + 1) % slides.length); }, DUR); }
  function pause() { clearInterval(timer); timer = null; if (feat) feat.classList.add('is-paused'); }
  dots.forEach(function (d, i) { d.addEventListener('click', function () { pause(); go(i); play(); }); });
  if (feat) {
    feat.style.setProperty('--dur', DUR / 1000 + 's');
    pause();
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { if (e[0].isIntersecting) play(); else pause(); }, { threshold: .4 }).observe(feat);
  }

  // ---------- 5. work list (modelled on the reference) ----------
  // The list scrolls normally. The row crossing the middle of the screen is active: its poster
  // (fixed in the centre) shows, its name turns black and sits above the poster, and a white
  // difference-blended copy of the name is clipped to the poster so it reads inverted over the image.
  // Rows also drift sideways as the section passes: alternate rows in opposite directions, by up to 5% of their width.
  var work = $('.work');
  var rows = $$('.wk-row');
  var active = -1;
  function setWork(i) {
    if (i === active) return;
    if (active >= 0) rows[active].classList.remove('is-on');
    active = i;
    if (i >= 0) rows[i].classList.add('is-on');
  }
  function clipInk() {
    if (active < 0) return;
    var row = rows[active], poster = $('.wk-poster', row), b = poster.getBoundingClientRect();
    $$('.wk-ink', row).forEach(function (ink) {
      var a = ink.getBoundingClientRect();
      ink.style.setProperty('--clip', 'inset(' +
        Math.max(0, b.top - a.top) + 'px ' + Math.max(0, a.right - b.right) + 'px ' +
        Math.max(0, a.bottom - b.bottom) + 'px ' + Math.max(0, b.left - a.left) + 'px)');
    });
  }
  var linkW = [], workOut = false;
  var workBar = $('.wk-bar'), posterH = 0;
  function sizePoster() { var p = $('.wk-poster'); posterH = p ? p.offsetHeight : 0; }
  function sizeWork() { linkW = rows.map(function (row) { return $('.wk-link', row).offsetWidth; }); }
  function workScroll() {
    if (!work || !rows.length) return;
    // skip all of this while the section is off screen (it used to measure 15 rows on every frame of the page)
    var wb = work.getBoundingClientRect(), vh = window.innerHeight;
    if (wb.bottom < -vh * 0.2 || wb.top > vh * 1.2) {
      if (!workOut) { workOut = true; setWork(-1); }
      return;
    }
    workOut = false;
    if (linkW.length !== rows.length) { sizeWork(); sizePoster(); }
    // read every position first, then write: mixing the two forced a fresh layout for each row, every frame
    var mid = vh / 2, best = -1, bestD = Infinity;
    var tops = rows.map(function (row) { return row.getBoundingClientRect(); });
    tops.forEach(function (r, i) {
      var d = Math.abs(r.top + r.height / 2 - mid);
      if (d < bestD) { bestD = d; best = i; }
    });
    // while the middle of the screen is within the list, the nearest name is on (rows have gaps between them,
    // so this keeps a poster up the whole way through instead of blinking off between names)
    var first = tops[0], last = tops[tops.length - 1];
    // ...but the image switches off before the bar under the list ("ARQUI Experiments | Send brief") reaches it,
    // so they never overlap (with room for the image's fade-out)
    var bar = workBar && workBar.getBoundingClientRect(), posterBottom = mid + (posterH || 0) / 2;
    var clear = !bar || bar.top > posterBottom + 60;
    setWork(mid >= first.top - 40 && mid <= last.bottom + 40 && clear ? best : -1);
    if (motionOn && finePointer) {
      // Each row drifts on its own clock: 0 when the row's top enters at the bottom of the screen,
      // 5% of its width once its top is 7% of a screen above the top, eased out. Even rows go left, odd rows right.
      rows.forEach(function (row, i) {
        var t = clamp((vh - tops[i].top) / (vh * 1.07));
        var e = 1 - (1 - t) * (1 - t);
        row.style.setProperty('--d', ((i % 2 ? 1 : -1) * 0.05 * linkW[i] * e).toFixed(1) + 'px');
      });
    }
    if (finePointer) clipInk();
  }

  // ---------- 6. sideways card rows (services, prices): drag with the mouse, dots show where you are ----------
  // On iPad and phone these rows slide (CSS); the dots appear only when a row is wider than the screen.
  $$('[data-drag]').forEach(function (row) {
    if (row.closest('.is-h')) return;   // services: moved by the page scroll instead (svcFrame)
    var cards = Array.prototype.filter.call(row.children, function (c) { return c.nodeType === 1; });
    var dots = document.createElement('div');
    dots.className = 'sl-dots';
    dots.setAttribute('aria-hidden', 'true');
    cards.forEach(function (card) {
      var d = document.createElement('button');
      d.type = 'button'; d.tabIndex = -1;
      d.addEventListener('click', function () {
        row.scrollTo({ left: card.offsetLeft - row.firstElementChild.offsetLeft, behavior: 'smooth' });
      });
      dots.appendChild(d);
    });
    row.after(dots);
    function syncDots() {
      var over = row.scrollWidth > row.clientWidth + 4;
      dots.hidden = !over;
      if (!over) return;
      var max = row.scrollWidth - row.clientWidth;
      var at = max > 0 ? Math.round(row.scrollLeft / max * (cards.length - 1)) : 0;
      Array.prototype.forEach.call(dots.children, function (d, i) { d.classList.toggle('is-on', i === at); });
    }
    row.addEventListener('scroll', syncDots, { passive: true });
    window.addEventListener('resize', syncDots);
    syncDots();

    if (!finePointer) return;
    var down = false, startX = 0, startL = 0, moved = false;
    row.addEventListener('pointerdown', function (e) { down = true; moved = false; startX = e.clientX; startL = row.scrollLeft; });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > 10) { moved = true; row.classList.add("is-drag"); }   // only a real drag (10px+) cancels the click on a button
      row.scrollLeft = startL - dx;
    });
    window.addEventListener('pointerup', function () { down = false; row.classList.remove('is-drag'); });
    row.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
  });

  // ---------- 7. footer: slides out from under the page; logo and STUDIO split apart ----------
  // Timings measured from the reference: reveal is linear over the footer's own height,
  // the split eases out (power2.out), the middle line fades/rises between 10% and 50%.
  var ftWrap = $('.ft-wrap'), ft = $('.ft');
  var ftLeft = $('.ft-left'), ftRight = $('.ft-right'), ftGiant = $('.ft-giant');
  var ftParallax = true;
  function sizeFooter() {
    if (!ft) return;
    // how far each half travels: from the centre line out to the edge of the content area
    var half = ftGiant.clientWidth / 2;
    ft.style.setProperty('--sl', Math.max(0, half - ftLeft.offsetWidth) + 'px');
    ft.style.setProperty('--sr', Math.max(0, half - ftRight.offsetWidth) + 'px');
    // a footer taller than the screen would have its top cut off, so it just scrolls normally then
    ftParallax = motionOn && finePointer && ft.offsetHeight < window.innerHeight;
  }
  function footerScroll() {
    if (!ft) return;
    var t = 1;
    if (ftParallax) {
      var r = ftWrap.getBoundingClientRect();
      t = clamp((window.innerHeight - r.top) / r.height);
    } else if (motionOn && !finePointer) {
      // phones: the logo halves slide in as one timed move (CSS transition) once the footer is well in view
      t = ftWrap.getBoundingClientRect().top < window.innerHeight * 0.6 ? 1 : 0;
    }
    var split = motionOn ? 1 - Math.pow(1 - t, 2) : 1;
    var mid = motionOn ? clamp((t - .1) / .4) : 1;
    ft.style.setProperty('--ft', ftParallax ? t.toFixed(4) : 1);
    ft.style.setProperty('--fe', split.toFixed(4));
    ft.style.setProperty('--fm', mid.toFixed(4));
  }

  // ---------- Bali clock + year ----------
  var clock = $('[data-clock]');
  function tick() { try { clock.textContent = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Makassar', hour: '2-digit', minute: '2-digit' }).format(new Date()); } catch (e) {} }
  if (clock) { tick(); setInterval(tick, 20000); }
  // ---------- Instagram row ----------
  // Leave IG_FEED_URL empty to show the six fixed posts in the HTML. To show the real latest posts, connect
  // @arquistudio.co to a feed service that gives a public JSON URL (e.g. Behold.so) and paste that URL here.
  var IG_FEED_URL = '';
  var igGrid = $('[data-ig]');
  if (IG_FEED_URL && igGrid && window.fetch) {
    fetch(IG_FEED_URL).then(function (r) { return r.json(); }).then(function (data) {
      var posts = (Array.isArray(data) ? data : data.posts || []).slice(0, 6);
      if (!posts.length) return;
      igGrid.innerHTML = '';
      posts.forEach(function (p) {
        var img = (p.sizes && (p.sizes.medium || p.sizes.small) && (p.sizes.medium || p.sizes.small).mediaUrl) || p.thumbnailUrl || p.mediaUrl;
        if (!img) return;
        var li = document.createElement('li'), a = document.createElement('a'), im = document.createElement('img');
        a.href = p.permalink || 'https://www.instagram.com/arquistudio.co/'; a.target = '_blank'; a.rel = 'noopener';
        im.src = img; im.alt = (p.caption || 'Instagram post').slice(0, 120); im.loading = 'lazy';
        a.appendChild(im); li.appendChild(a); igGrid.appendChild(li);
      });
    }).catch(function () {});   // on any error the fixed posts stay
  }

  // hero: the viewer's own local time (their device's time zone), e.g. "Your time 14:32"
  var localClock = $('[data-local-clock]');
  function tickLocal() {
    var now = new Date();
    localClock.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    localClock.setAttribute('datetime', now.toISOString());
  }
  if (localClock) { tickLocal(); setInterval(tickLocal, 20000); }
  var yr = $('[data-year]'); if (yr) yr.textContent = new Date().getFullYear();

  // ---------- header: white over dark sections and the film, black over the white ones (data-light) ----------
  var hdSecs = null;
  function headerTheme() {
    var hd = $('.hd');
    if (!hd) return;
    // the hero is sticky and stays under everything, so use the last (topmost) section under the header;
    // data-light is looked up each time because the letter section switches it as it turns black
    var y = hd.offsetHeight / 2, light = false;
    (hdSecs || (hdSecs = $$('main > section'))).forEach(function (sec) { var r = sec.getBoundingClientRect(); if (r.top <= y && r.bottom > y) light = sec.hasAttribute('data-light'); });
    hd.classList.toggle('is-light', light);
  }

  // ---------- brief form: answers go to a Google Sheet + an email to Anna ----------
  // BRIEF_URL is the web app URL of the Google Apps Script in integrations/brief-to-sheet.gs
  // (it ends in /exec). Leave it empty and "Send brief" opens an email to Anna with the answers instead.
  var BRIEF_URL = '';
  var BRIEF_EMAIL = 'anna@arquistudio.co';
  var brief = $('[data-brief]');
  if (brief) {
    var bfStatus = $('.bf-status', brief), bfSend = $('.bf-send', brief), bfDone = $('.bf-done');
    var bfCheck = function (field) {
      var el = $('input, select', field);
      if (!el || !el.required) return true;
      var ok = el.checkValidity() && el.value.trim() !== '';
      field.classList.toggle('is-bad', !ok);
      return ok;
    };
    $$('.bf-field', brief).forEach(function (f) {
      var el = $('input, select', f);
      if (el) el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'blur', function () { if (f.classList.contains('is-bad') || el.value) bfCheck(f); });
    });
    // buttons elsewhere ("Get this package", "Book a Sprint", ...) carry data-package: pick that package
    // in the form as they jump to it (matched on the start of the option text, e.g. "Sprint" -> "Sprint · $1,500")
    var bfPkg = $('select[name="package"]', brief);
    $$('[data-package]').forEach(function (a) {
      a.addEventListener('click', function () {
        var want = a.getAttribute('data-package').toLowerCase();
        var opt = Array.prototype.filter.call(bfPkg.options, function (o) { return o.value && o.text.toLowerCase().indexOf(want) === 0; })[0];
        if (opt) { bfPkg.value = opt.value; bfPkg.closest('.bf-field').classList.remove('is-bad'); }
      });
    });
    brief.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = $$('.bf-field', brief).filter(function (f) { return !bfCheck(f); });
      if (bad.length) { $('input, select', bad[0]).focus(); bfStatus.textContent = ''; return; }
      var data = new URLSearchParams(new FormData(brief));
      data.append('page', location.href);
      if (!BRIEF_URL) {
        // no Sheet connected yet: hand the answers to the visitor's email app
        var lines = ['Name: ' + data.get('name'), 'Email: ' + data.get('email'), 'Package: ' + data.get('package'),
                     'Phone / WhatsApp: ' + (data.get('phone') || '-'), 'Brand: ' + (data.get('brand') || '-'),
                     'Website: ' + (data.get('website') || '-')];
        location.href = 'mailto:' + BRIEF_EMAIL + '?subject=' + encodeURIComponent('Brief for ARQUI: ' + data.get('package')) +
                        '&body=' + encodeURIComponent(lines.join('\n'));
        return;
      }
      bfSend.disabled = true; bfStatus.textContent = 'Sending\u2026';
      // a plain form post (no custom headers), so Google accepts it from this site; the reply can't be read
      // in this mode, so a finished request counts as sent and only a network failure shows an error
      fetch(BRIEF_URL, { method: 'POST', mode: 'no-cors', body: data }).then(function () {
        brief.hidden = true; bfDone.hidden = false;
        bfDone.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }).catch(function () {
        bfSend.disabled = false;
        bfStatus.innerHTML = 'Something went wrong. Email us at <a href="mailto:' + BRIEF_EMAIL + '">' + BRIEF_EMAIL + '</a>';
      });
    });
  }

  // ---------- burger menu (iPad and phone): opens a full-screen list of links ----------
  var burger = $('.hd-burger'), mnav = $('#mnav');
  function setMenu(open) {
    if (!burger || !mnav) return;
    if (open) mnav.hidden = false;
    // one frame later so the fade-in transition runs after display: none is lifted
    requestAnimationFrame(function () { document.documentElement.classList.toggle('menu-open', open); });
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (window.arquiLenis) { if (open) window.arquiLenis.stop(); else window.arquiLenis.start(); }
    if (!open) setTimeout(function () { if (burger.getAttribute('aria-expanded') === 'false') mnav.hidden = true; }, 460);
    else { var first = $('a', mnav); if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 60); }
  }
  if (burger && mnav) {
    burger.addEventListener('click', function () { setMenu(burger.getAttribute('aria-expanded') !== 'true'); });
    $$('a', mnav).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') { setMenu(false); burger.focus(); } });
    // going back to a wide screen with the menu open: close it so the page can scroll again
    window.matchMedia('(min-width: 1024px)').addEventListener('change', function (m) { if (m.matches) setMenu(false); });
  }

  // ---------- ring drawing (end of the letter section): the process in four stages ----------
  // Stages: branding → AI systems → website → scaling. Each stage gets its own share of the scroll;
  // inside a stage, its strokes are drawn one after another like a pen that doesn't lift (lengths added up).
  // A dot sits on the pen tip; the step labels under the drawing show which stage is being drawn.
  var ring = $('[data-ring]'), ringTip = ring ? $('.rg-tip', ring) : null;
  var STAGE_SHARE = { branding: 0.3, ai: 0.22, website: 0.26, scaling: 0.22 };
  var ringStages = [], ringSteps = $$('.rg-steps li');
  if (ring) {
    var from = 0;
    $$('[data-stage]', ring).forEach(function (g) {
      var name = g.getAttribute('data-stage'), total = 0;
      var paths = $$('path', g).map(function (p) {
        var len = p.getTotalLength();
        p.style.strokeDasharray = len + ' ' + len;
        p.style.strokeDashoffset = len;
        total += len;
        return { el: p, len: len };
      });
      ringStages.push({ name: name, paths: paths, total: total, from: from, to: from + STAGE_SHARE[name] });
      from += STAGE_SHARE[name];
    });
  }
  function drawRing(t) {
    if (!ringStages.length) return;
    var tip = null, current = null;
    ringStages.forEach(function (st) {
      var local = clamp((t - st.from) / (st.to - st.from)), left = st.total * local;
      if (local > 0 && local < 1) current = st.name;
      st.paths.forEach(function (p) {
        var d = Math.max(0, Math.min(p.len, left));
        p.el.style.strokeDashoffset = (p.len - d).toFixed(2);
        if (d > 0 && d < p.len) tip = p.el.getPointAtLength(d);
        left -= p.len;
      });
    });
    if (tip) { ringTip.setAttribute('cx', tip.x.toFixed(1)); ringTip.setAttribute('cy', tip.y.toFixed(1)); }
    ringTip.style.opacity = t > 0 && t < 1 ? 1 : 0;
    // each step's word fills with white from left to right, exactly as far as its part of the drawing has got
    ringSteps.forEach(function (li) {
      var st = ringStages.filter(function (s) { return s.name === li.getAttribute('data-step'); })[0];
      var f = st ? clamp((t - st.from) / (st.to - st.from)) : 0;
      li.style.setProperty('--f', (f * 100).toFixed(1) + '%');
      li.classList.toggle('is-on', !!st && st.name === current);
      li.classList.toggle('is-done', !!st && t >= st.to);
    });
  }

  // ---------- one scroll pass per frame ----------
  var hero = $('.hero'), letter = $('.letter'), place = $('.place');
  var prIntro = $('[data-pr-intro]');
  var plRows = $$('.pl-row');
  var queued = false;
  // depth: each of these starts far back in the screen, small, tipped back and with rounded corners,
  // and comes forward to sit flat as its top edge travels from the bottom of the screen to the top.
  // (The work list isn't moved itself: its posters are position: fixed and a transform would break them.)
  // (The "a" section is left out: it follows the white intro, so rising out of the depth there
  // opened a dark gap between two white sections. It now carries straight on from the intro.)
  // (desktop only: on phones these big tilted, rounded-clipped layers were too heavy and stuttered)
  var depthEls = finePointer ? ['.intro', '.wk-head', '.svc', '.place'].map(function (s) { return $(s); }).filter(Boolean) : [];
  depthEls.forEach(function (el) { el.setAttribute('data-depth', ''); });
  // letter zoom: the "a"-shaped mask grows 1 → 61× (eased) from --p .42 to .68, around a point in its thick
  // right stroke. Only the mask grows; the photos behind go from "fits the letter" to their real
  // full-screen size and stop there, so they never get blown up past their resolution (no blur).
  var ltOutline = $('.lt-outline'), ltWindow = $('.lt-window');
  function letterZoom(lp) {
    if (!ltOutline || !ltWindow) return;
    var stick = ltWindow.parentNode.getBoundingClientRect(), r = ltOutline.getBoundingClientRect();
    var w = r.width, h = r.height, W = stick.width, H = stick.height;
    var t = clamp((lp - 0.42) / 0.26), z = 1 + t * t * t * 60;
    var ox = r.left - stick.left + 0.62 * w, oy = r.top - stick.top + 0.5 * h;   // zoom centre, fixed on screen
    var k = Math.min(1, Math.max(w / W, h / H) * 1.4 * z);                       // photo scale: fits the letter → real size
    var st = ltWindow.style;
    st.setProperty('--mw', (w * z).toFixed(1) + 'px'); st.setProperty('--mh', (h * z).toFixed(1) + 'px');
    st.setProperty('--mx', (ox - 0.62 * w * z).toFixed(1) + 'px'); st.setProperty('--my', (oy - 0.5 * h * z).toFixed(1) + 'px');
    st.setProperty('--ox', ox.toFixed(1) + 'px'); st.setProperty('--oy', oy.toFixed(1) + 'px'); st.setProperty('--k', k.toFixed(4));
  }
  function depthFrame() {
    var vh = window.innerHeight;
    depthEls.forEach(function (el) {
      if (!on(el)) return;
      var top = el.getBoundingClientRect().top;
      var t = clamp(top / vh);                    // 1 at the bottom edge of the screen, 0 at the top
      t = t * t * (3 - 2 * t);
      if (t < 0.001) { if (el.style.transform) { el.style.transform = ''; el.style.borderRadius = ''; } return; }
      el.style.transform = 'perspective(1200px) translate3d(0,' + (t * 6).toFixed(1) + 'vh,' + (-t * 700).toFixed(0) + 'px) rotateX(' + (t * 10).toFixed(2) + 'deg)';
      el.style.borderRadius = (t * 40).toFixed(0) + 'px ' + (t * 40).toFixed(0) + 'px 0 0';
    });
  }
  // Only effects near the screen do any work (same approach as the portfolio): off-screen ones
  // don't measure the page or touch styles. When one leaves, it gets one last update so it settles.
  var near = new Map();
  function on(el) { return !!el && near.get(el) !== false; }
  if ('IntersectionObserver' in window) {
    var nearIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { near.set(en.target, true); });
      frame();
      entries.forEach(function (en) { near.set(en.target, en.isIntersecting); });
    }, { rootMargin: '160px 0px' });
    [blast, letter, place, prIntro, svc, ft].concat(depthEls).forEach(function (el) { if (el) nearIO.observe(el); });
  }
  function frame() {
    queued = false;
    headerTheme();
    if (!motionOn) { workScroll(); footerScroll(); return; }
    // hero: how far the intro has covered it; pause the film once it's hidden
    var hp = clamp(window.scrollY / window.innerHeight);
    hero.style.setProperty('--hp', hp.toFixed(3));
    if (vid) { var hidden = window.scrollY > window.innerHeight * 1.2; if (hidden && !vid.paused) vid.pause(); else if (!hidden && vid.paused && opened) vid.play().catch(function () {}); }
    if (on(blast)) { blastFrame(); introImages(); }
    depthFrame();
    // letter: draw → window → zoom → cross-fade to the first featured slide
    if (on(letter)) {
      // the "a" part (--p 0 → .68) runs through the first 53% of the scroll, so it's quicker;
      // the ring drawing keeps its own pace over the remaining 47%
      var lr = progress(letter), A = 0.53;
      var lp = lr < A ? lr / A * 0.68 : 0.68 + (lr - A) / (1 - A) * 0.32;
      letter.style.setProperty('--p', lp.toFixed(4));
      letterZoom(lp);
      // the drawing part is black, so the header turns white over it (headerTheme reads data-light)
      var wasLight = letter.hasAttribute('data-light');
      if (lp < 0.66 !== wasLight) { if (wasLight) letter.removeAttribute('data-light'); else letter.setAttribute('data-light', ''); headerTheme(); }
      // the ring draws from 68% to 95% of the section, finishing just before it scrolls away
      drawRing(clamp((lp - 0.68) / 0.27));
    }
    workScroll();
    if (on(svc)) svcFrame();
    prFrame();
    if (on(ft)) footerScroll();
    // prices intro: 0 when its top is at the bottom of the screen, 1 once it is 45% of the way up
    if (on(prIntro)) {
      var pt = clamp((window.innerHeight - prIntro.getBoundingClientRect().top) / (window.innerHeight * 0.55));
      if (!finePointer) pt = pt > 0.4 ? 1 : 0;   // phones: one timed reveal (CSS transition), not tied to the scroll
      prIntro.style.setProperty('--sp', (pt * pt * (3 - 2 * pt)).toFixed(4));
    }
    // place: rows slide sideways in alternating directions, photo drifts
    if (on(place) && finePointer) {
      var pp = passage(place);
      place.style.setProperty('--p', pp.toFixed(4));
      plRows.forEach(function (r) {
        var dir = +r.getAttribute('data-dir') || 1;
        var span = r.scrollWidth - window.innerWidth;
        r.style.transform = 'translateX(' + (-span * (dir > 0 ? pp : 1 - pp)) + 'px)';
      });
    }
  }
  // Update straight from the scroll event (browsers already fire it at most once per frame).
  // Waiting for an animation frame instead froze every scroll effect whenever the page
  // wasn't being given frames, e.g. a background tab or a hidden preview pane.
  function onScroll() { frame(); }
  window.addEventListener('scroll', onScroll, { passive: true });
  // On phones the browser bar sliding away on scroll fires 'resize' with only the height changed;
  // re-measuring then made sections jump, so only a width change counts there.
  var lastW = window.innerWidth;
  window.addEventListener('resize', function () {
    if (!finePointer && window.innerWidth === lastW) { onScroll(); return; }
    lastW = window.innerWidth;
    sizeSvc(); sizePr(); linkW = []; sizeFooter(); measureBlast(); onScroll();
  });
  window.addEventListener('load', function () { sizeSvc(); sizePr(); linkW = []; sizeFooter(); measureBlast(); onScroll(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { sizeSvc(); sizePr(); linkW = []; sizeFooter(); measureBlast(); onScroll(); });
  sizeSvc(); sizePr(); sizeFooter(); measureBlast(); onScroll();

  // ---------- smooth scroll on desktop ----------
  // Lenis drives scrolling from animation frames, so it only starts once a frame has actually run;
  // otherwise the page would keep normal scrolling instead of getting stuck.
  window.addEventListener('load', function () { requestAnimationFrame(startLenis); });
  function startLenis() {
    if (!motionOn || !finePointer || typeof window.Lenis !== 'function') return;
    var lenis = new window.Lenis({ lerp: 0.1, wheelMultiplier: 1, smoothWheel: true });
    window.arquiLenis = lenis;   // the burger menu pauses it while open
    // Lenis reports every scroll step itself; keeping the window listener too ran every effect twice a frame
    window.removeEventListener('scroll', onScroll);
    lenis.on('scroll', onScroll);
    var lf = 0;
    function tick(t) { lf = 0; if (document.hidden) return; lenis.raf(t); var h = window.arquiHeroTick; if (h) { window.arquiHeroTick = null; h(t); } lf = requestAnimationFrame(tick); }
    document.addEventListener('visibilitychange', function () { if (!document.hidden && !lf) lf = requestAnimationFrame(tick); });
    lf = requestAnimationFrame(tick);
    $$('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href');
        var target = id === '#top' ? 0 : $(id);
        if (target === null) return;
        e.preventDefault();
        // the footer only settles into place at the very bottom, so "contact" means the end of the page
        lenis.scrollTo(id === '#contact' ? document.documentElement.scrollHeight : target);
      });
    });
  }
  // ---------- pointer: dot + trailing ring + quiet label (computers only) ----------
  // The dot sits right on the mouse; the thin ring glides after it and stretches a little in the
  // direction of travel, like something with weight. Over anything clickable a small mono word appears
  // (the dot and ring keep their size). Easing is time-based, so it feels the same on 60 and 120 Hz screens.
  // All parts are white with "difference" blending: black on white sections, white on black ones.
  // Text fields keep the normal text cursor. Phones, tablets and reduced motion keep the normal pointer.
  (function () {
    if (!finePointer || !motionOn) return;
    function make(cls) { var d = document.createElement('div'); d.className = cls; d.setAttribute('aria-hidden', 'true'); document.body.appendChild(d); return d; }
    var dot = make('cur-dot'), ring = make('cur-ring'), tag = make('cur-tag');
    var ringIn = document.createElement('i'); ring.appendChild(ringIn);
    document.documentElement.classList.add('has-cur');
    function label(el) {
      if (!el || !el.closest) return '';
      if (el.closest('input, textarea, select, [contenteditable]')) return null;   // native text cursor
      var own = el.closest('[data-cursor]');
      if (own) return own.getAttribute('data-cursor');
      var a = el.closest('a, button, [role="tab"]');
      if (a) {
        var h = a.getAttribute('href') || '';
        if (a.classList.contains('wk-link')) return '';   // project names: just the pointer
        if (/calendly\.com/.test(h)) return 'Book a call';
        if (/wa\.me/.test(h)) return 'WhatsApp';
        if (/instagram\.com/.test(h)) return 'Instagram';
        if (a.hasAttribute('data-package')) return 'Book';
        if (h === '#brief' || a.type === 'submit') return 'Send brief';
        if (a.classList.contains('hd-burger')) return 'Menu';
        if (/^mailto:/.test(h)) return 'Email';
        if (/^https?:/.test(h) && a.target === '_blank') return 'Open';
        return 'View';
      }
      // "Drag" only where there really is something to drag sideways
      var row = el.closest('.svc-row:not(.is-h *), .pr-grid:not(.is-pin *)');
      if (row && row.scrollWidth > row.clientWidth + 2) return 'Drag';
      return '';
    }
    var tx = 0, ty = 0, dx = 0, dy = 0, rx = 0, ry = 0, lx = 0, ly = 0;
    var running = false, shown = false, last = 0, stretch = 0, angle = 0;
    function ease(k, dt) { return 1 - Math.pow(1 - k, dt / 16.67); }   // same feel at any frame rate
    function step(now) {
      var dt = Math.min(64, now - (last || now - 16.67)); last = now;
      var kd = ease(0.55, dt), kr = ease(0.16, dt), kl = ease(0.2, dt);
      dx += (tx - dx) * kd; dy += (ty - dy) * kd;
      var vx = (tx - rx) * kr, vy = (ty - ry) * kr;
      rx += vx; ry += vy;
      lx += (tx - lx) * kl; ly += (ty - ly) * kl;
      // the ring leans into its motion: up to 22% longer along the direction it's travelling
      var speed = Math.hypot(vx, vy) / dt * 16.67;
      stretch += (Math.min(0.22, speed / 90) - stretch) * ease(0.2, dt);
      if (speed > 0.5) angle = Math.atan2(vy, vx) * 57.2958;
      dot.style.transform = 'translate3d(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px,0)';
      ring.style.transform = 'translate3d(' + rx.toFixed(2) + 'px,' + ry.toFixed(2) + 'px,0) rotate(' + angle.toFixed(1) + 'deg) scale(' + (1 + stretch).toFixed(3) + ',' + (1 - stretch * 0.6).toFixed(3) + ')';
      tag.style.transform = 'translate3d(' + lx.toFixed(2) + 'px,' + ly.toFixed(2) + 'px,0)';
      // sleep once everything has settled, so a still mouse costs nothing
      if (Math.abs(tx - rx) + Math.abs(ty - ry) + Math.abs(tx - lx) + Math.abs(ty - ly) + stretch > 0.15) requestAnimationFrame(step);
      else { running = false; last = 0; }
    }
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      tx = e.clientX; ty = e.clientY;
      if (!shown) { dx = rx = lx = tx; dy = ry = ly = ty; shown = true; }
      var l = label(e.target);
      document.documentElement.classList.toggle('cur-off', l === null);
      var hot = !!l;
      if (hot && l.trim()) tag.textContent = l;
      tag.classList.toggle('is-on', hot && !!l.trim());
      dot.classList.toggle('is-hot', hot); ring.classList.toggle('is-hot', hot);
      dot.classList.add('is-on'); ring.classList.add('is-on');
      if (!running) { running = true; requestAnimationFrame(step); }
    }, { passive: true });
    document.addEventListener('mouseleave', function () { [dot, ring, tag].forEach(function (n) { n.classList.remove('is-on'); }); });
    window.addEventListener('pointerdown', function () { dot.classList.add('is-down'); ring.classList.add('is-down'); }, { passive: true });
    window.addEventListener('pointerup', function () { dot.classList.remove('is-down'); ring.classList.remove('is-down'); }, { passive: true });
  })();
})();
