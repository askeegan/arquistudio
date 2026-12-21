/* ARQUI Brand & Growth Audit page (/growth-audit).
   1. fills prices and terms from growth-audit/config.js (unconfirmed terms stay hidden)
   2. motion: rise ins, the report tilt, the five pillars, the pinned report and the phone action bar
   3. attribution (UTMs, referrer, landing page) and funnel tracking (dataLayer, plus gtag / fbq if the site ever adds them)
   4. booking buttons go straight to the checkout in config.js; the old four step application code below only runs if its form is on the page
   No keys or payment links live here. */
(() => {
  const C = window.AUDIT_CONFIG || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const money = (n) => '$' + Number(n).toLocaleString('en-US');

  /* ---------- 1. commercial terms from config ---------- */
  $$('[data-price]').forEach((el) => { el.textContent = `${money(C.price || 495)} ${C.currency || 'USD'}`; });
  $$('[data-price-num]').forEach((el) => { el.textContent = money(C.price || 495); });
  $$('[data-currency]').forEach((el) => { el.textContent = C.currency || 'USD'; });
  if (C.sessionConfirmed) $$('[data-session-note]').forEach((el) => { el.textContent = ` (${C.sessionMinutes} minutes)`; });
  if (C.creditTeaser !== false) $$('[data-credit-teaser]').forEach((el) => { el.hidden = false; });
  if (C.creditConfirmed) {
    const txt = `Move forward with ARQUI on an implementation project of ${money(C.creditMinProject)} or more within ${C.creditWindowDays} days of your audit, and your full ${money(C.price)} audit investment is credited towards it.`;
    const credit = $('[data-credit]');
    if (credit) { credit.innerHTML = `<b>Audit fee credit.</b> ${txt}`; credit.hidden = false; }
    const q = $('[data-faq-credit]');
    if (q) { $('[data-faq-credit-a]').textContent = txt; q.hidden = false; }
  }
  if (C.deliveryConfirmed) {
    const t = $('[data-faq-time]');
    if (t) t.textContent = `Usually ${C.deliveryDays} business days from when we have all the information we need about your brand.`;
  }
  // testimonials: real client quotes from config.js, named or anonymous; the block stays hidden while the list is empty
  const tm = $('[data-testimonials]'), tmList = $('[data-tm-list]');
  const quotes = (C.testimonials || []).filter((q) => q && q.quote);
  const svg = (d, vb = '0 0 24 24') => `<svg viewBox="${vb}" aria-hidden="true"><path d="${d}"/></svg>`;
  const STAR = 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z';
  const QUOTE = 'M10 6C6.1 6.9 4 9.6 4 13.6V18h6v-6H7.1c.2-2.2 1.3-3.6 3.4-4.2zm10 0c-3.9.9-6 3.6-6 7.6V18h6v-6h-2.9c.2-2.2 1.3-3.6 3.4-4.2z';
  if (tm && tmList && quotes.length) {
    quotes.forEach((q) => {
      const li = document.createElement('li');
      const top = document.createElement('div'); top.className = 'tm-top';
      top.innerHTML = `<span class="tm-ic">${svg(QUOTE)}</span>`;
      const r = Math.round(Number(q.rating) || 0);
      if (r > 0) top.insertAdjacentHTML('beforeend', `<span class="tm-stars" role="img" aria-label="Rated ${r} out of 5">${svg(STAR).repeat(Math.min(r, 5))}</span>`);
      const p = document.createElement('p'); p.className = 'tm-q'; p.textContent = q.quote;
      const by = document.createElement('div'); by.className = 'tm-by';
      const who = document.createElement('p'); who.className = 'tm-who';
      who.textContent = q.name || 'ARQUI client';
      if (q.brand) { const b = document.createElement('b'); b.textContent = q.brand; who.append(b); }
      by.innerHTML = '<span class="tm-av" aria-hidden="true"></span>'; by.append(who);
      li.append(top, p, by); tmList.append(li);
    });
    tm.hidden = false;
  }
  if (C.refundTermsUrl) $$('[data-refund-link]').forEach((el) => { el.innerHTML = ` <a href="${C.refundTermsUrl}">Cancellation and refund terms</a>.`; });

  /* ---------- 2. motion and interaction ---------- */
  const motionOn = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v) => Math.min(1, Math.max(0, v));

  // rise ins, staggered among siblings
  const reveal = $$('[data-rise]');
  if ('IntersectionObserver' in window && motionOn) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      const sibs = [...e.target.parentNode.children];
      e.target.style.transitionDelay = Math.min(6, Math.max(0, sibs.indexOf(e.target))) * 0.08 + 's';
      e.target.classList.add('is-in'); io.unobserve(e.target);
    }), { rootMargin: '0px 0px -8% 0px' });
    reveal.forEach((el) => io.observe(el));
  } else reveal.forEach((el) => el.classList.add('is-in'));

  // hero: the report settles in, then follows the pointer a little
  const hero = $('.hx');
  if (hero) requestAnimationFrame(() => requestAnimationFrame(() => {
    hero.classList.add('is-in');
    $$('[data-rise]', hero).forEach((el, i) => { el.style.transitionDelay = i * 0.08 + 's'; el.classList.add('is-in'); });
  }));
  if (motionOn && finePointer) {
    [[hero, $('.hx-art')], [$('.rx-stage'), $('.rx-stage')]].forEach(([zone, target]) => {
      if (!zone || !target) return;
      zone.addEventListener('pointermove', (e) => {
        const r = zone.getBoundingClientRect();
        target.style.setProperty('--ry', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
        target.style.setProperty('--rx', (-(((e.clientY - r.top) / r.height) * 2 - 1)).toFixed(3));
      });
      zone.addEventListener('pointerleave', () => { target.style.setProperty('--rx', 0); target.style.setProperty('--ry', 0); });
    });
  }

  // five pillars: one open at a time; they take turns on their own until someone picks one
  const pillars = $$('.px-p');
  let pIdx = 0, pTimer = null, pTouched = false;
  const openPillar = (i) => {
    pIdx = i;
    pillars.forEach((b, j) => { b.classList.toggle('is-on', j === i); b.setAttribute('aria-expanded', String(j === i)); });
  };
  const stopPillars = () => { pTouched = true; clearInterval(pTimer); };
  pillars.forEach((b, i) => {
    b.addEventListener('click', () => { stopPillars(); openPillar(i); });
    b.addEventListener('focus', () => { stopPillars(); openPillar(i); });
    if (finePointer) b.addEventListener('pointerenter', () => { stopPillars(); openPillar(i); });
  });
  const pRow = $('[data-pillars]');
  if (pRow && motionOn && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      clearInterval(pTimer);
      if (e.isIntersecting && !pTouched) pTimer = setInterval(() => openPillar((pIdx + 1) % pillars.length), 3200);
    }, { threshold: 0.45 }).observe(pRow);
  }

  // the report: pinned on desktop, it turns page by page as you scroll.
  // Elsewhere it is a swipeable row with page chips above and arrows plus a progress bar below, all kept in step.
  const rx = $("[data-report]"), rxTrack = $("[data-rx-track]"), row = $('[data-rx-pages]');
  const pages = $$('.rx-pg'), navBtns = $$('[data-rx-nav] button'), navList = $('[data-rx-nav]');
  const prevBtn = $('[data-rx-prev]'), nextBtn = $('[data-rx-next]'), bar = $('[data-rx-bar]');
  let rIdx = -1, pinned = false;
  const setPage = (i) => {
    if (i === rIdx) return;
    rIdx = i;
    pages.forEach((pg, j) => {
      pg.classList.toggle('is-on', j === i);
      pg.classList.toggle('is-past', pinned && j < i);
      pg.style.setProperty('--d', Math.max(0, j - i));
      if (pinned) pg.setAttribute('aria-hidden', String(j !== i)); else pg.removeAttribute('aria-hidden');
    });
    navBtns.forEach((b, j) => { b.classList.toggle('is-on', j === i); b.setAttribute('aria-current', j === i ? 'true' : 'false'); });
    if (bar) bar.style.setProperty('--i', i);
    if (prevBtn) prevBtn.disabled = i === 0;
    if (nextBtn) nextBtn.disabled = i === pages.length - 1;
    // keep the active chip in view on phones
    if (!pinned && navList && navBtns[i]) {
      const b = navBtns[i].parentNode.getBoundingClientRect(), l = navList.getBoundingClientRect();
      navList.scrollTo({ left: navList.scrollLeft + (b.left - l.left) - (l.width - b.width) / 2, behavior: motionOn ? 'smooth' : 'auto' });
    }
  };
  const rowIndex = () => {
    if (!row) return 0;
    const mid = row.scrollLeft + row.clientWidth / 2;
    let best = 0, dist = Infinity;
    pages.forEach((pg, j) => { const d = Math.abs(pg.offsetLeft + pg.offsetWidth / 2 - mid); if (d < dist) { dist = d; best = j; } });
    return best;
  };
  const goRow = (i) => {
    const pg = pages[Math.max(0, Math.min(pages.length - 1, i))];
    if (row && pg) row.scrollTo({ left: pg.offsetLeft - (row.clientWidth - pg.offsetWidth) / 2, behavior: motionOn ? 'smooth' : 'auto' });
  };
  const sizeReport = () => {
    if (!rx || !rxTrack) return;
    pinned = motionOn && finePointer && innerWidth > 960;
    rx.classList.toggle('is-pin', pinned);
    rxTrack.style.height = pinned ? (innerHeight * (1 + pages.length * 0.55)) + 'px' : '';
    rIdx = -1;
    setPage(pinned ? 0 : rowIndex());
  };
  navBtns.forEach((b, i) => b.addEventListener('click', () => {
    if (!pinned) return goRow(i);
    const r = rxTrack.getBoundingClientRect(), run = r.height - innerHeight;
    scrollTo({ top: scrollY + r.top + run * ((i + 0.5) / pages.length), behavior: motionOn ? 'smooth' : 'auto' });
  }));
  if (prevBtn) prevBtn.addEventListener('click', () => goRow(rIdx - 1));
  if (nextBtn) nextBtn.addEventListener('click', () => goRow(rIdx + 1));
  let rowQueued = false;
  if (row) row.addEventListener('scroll', () => {
    if (pinned || rowQueued) return;
    rowQueued = true;
    requestAnimationFrame(() => { rowQueued = false; setPage(rowIndex()); });
  }, { passive: true });

  // phones: a compact action bar with the price, once the hero action is out of view (and not over the final one)
  const sb = $('[data-sticky]'), sbLink = sb && $('a', sb);
  const heroCta = $('[data-hero-cta]'), finalCta = $('[data-final-cta]');
  const sbUpdate = () => {
    if (!sb || !heroCta) return;
    const vh = innerHeight;
    const pastHero = heroCta.getBoundingClientRect().bottom < 0;
    const f = finalCta ? finalCta.getBoundingClientRect() : null;
    const atFinal = !!f && f.top < vh && f.bottom > 0;
    const on = pastHero && !atFinal;
    if (on === sb.classList.contains('is-on')) return;
    sb.classList.toggle('is-on', on); sb.setAttribute('aria-hidden', String(!on));
    sbLink.tabIndex = on ? 0 : -1;
  };

  const ftWrap = $('.au-ft-wrap'), ft = $('.au-ft');
  const frame = () => {
    const vh = innerHeight;
    sbUpdate();
    if (pinned) {
      const r = rxTrack.getBoundingClientRect();
      const p = clamp(-r.top / Math.max(1, r.height - vh));
      setPage(Math.min(pages.length - 1, Math.floor(p * pages.length)));
    }
    if (ftWrap && motionOn) {
      const r = ftWrap.getBoundingClientRect();
      ft.style.setProperty('--ft', clamp((vh - r.top) / r.height).toFixed(3));
    }
  };
  let queued = false;
  addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; frame(); });
  }, { passive: true });
  let lastW = innerWidth, lastH = innerHeight;
  addEventListener('resize', () => {
    // phones fire resize when the address bar moves: only re-measure when the size really changed
    if (innerWidth !== lastW || (pinned && Math.abs(innerHeight - lastH) > 80)) { lastW = innerWidth; lastH = innerHeight; sizeReport(); }
    frame();
  });
  sizeReport(); frame();

  /* ---------- 3. attribution + tracking ---------- */
  const store = (k, v, s = localStorage) => { try { if (v === undefined) return JSON.parse(s.getItem(k) || 'null'); s.setItem(k, JSON.stringify(v)); } catch { return null; } };
  const params = new URLSearchParams(location.search);
  const touch = {
    utm_source: params.get('utm_source') || '', utm_medium: params.get('utm_medium') || '',
    utm_campaign: params.get('utm_campaign') || '', utm_content: params.get('utm_content') || '',
    utm_term: params.get('utm_term') || '',
    referrer: document.referrer && !document.referrer.startsWith(location.origin) ? document.referrer : '',
    landing_page: location.href.split('#')[0], at: new Date().toISOString()
  };
  const hasSource = touch.utm_source || touch.referrer;
  if (!store('ga_first')) store('ga_first', touch);                 // first touch, kept
  if (hasSource || !store('ga_last', undefined, sessionStorage)) store('ga_last', touch, sessionStorage); // this visit
  const attribution = () => {
    const f = store('ga_first') || {}, l = store('ga_last', undefined, sessionStorage) || {};
    return {
      utm_source: l.utm_source || f.utm_source || '', utm_medium: l.utm_medium || f.utm_medium || '',
      utm_campaign: l.utm_campaign || f.utm_campaign || '', utm_content: l.utm_content || f.utm_content || '',
      utm_term: l.utm_term || f.utm_term || '', referrer: l.referrer || f.referrer || '',
      landing_page: f.landing_page || l.landing_page || '', first_seen: f.at || ''
    };
  };

  const fired = new Set(store('ga_fired', undefined, sessionStorage) || []);
  const track = (name, props = {}, once = false) => {
    if (once) { if (fired.has(name)) return; fired.add(name); store('ga_fired', [...fired], sessionStorage); }
    const data = { event: name.replace(/\s+/g, '_').toLowerCase(), funnel: 'growth_audit', ...props };
    (window.dataLayer = window.dataLayer || []).push(data);
    if (typeof window.gtag === 'function') window.gtag('event', data.event, props);
    if (typeof window.fbq === 'function') window.fbq('trackCustom', name.replace(/\s+/g, ''), props);
  };
  track('Landing Page Viewed', attribution(), true);

  // booking: every CTA goes straight to the checkout (URL from config). Log the click first so it counts.
  $$('[data-book]').forEach((a) => {
    if (C.paymentUrl) a.href = C.paymentUrl;
    a.addEventListener('click', () => {
      track('Checkout Started', { location: a.dataset.cta || 'page', value: C.price || 495, currency: C.currency || 'USD' });
      if (typeof window.fbq === 'function') window.fbq('track', 'InitiateCheckout', { value: C.price || 495, currency: C.currency || 'USD' });
    });
  });

  /* ---------- 4. application ---------- */
  const ap = $('[data-ap]'), form = $('[data-ap-form]');
  if (!ap || !form) return;
  const stepsEls = $$('.ap-step', form), total = stepsEls.length;
  const status = $('[data-ap-status]'), next = $('[data-ap-next]'), back = $('[data-ap-back]');
  const KEY = 'arqui_audit_app';
  let step = 1, lastFocus = null, sending = false;
  const appId = (store(KEY) || {}).app_id || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
  const openedAt = (store(KEY) || {}).started_at || Date.now();

  // open / close
  const open = (from) => {
    lastFocus = document.activeElement;
    ap.classList.add('is-open'); document.documentElement.classList.add('ap-lock');
    ap.setAttribute('role', 'dialog'); ap.setAttribute('aria-modal', 'true');
    if (from) track('Primary CTA Clicked', { location: from });
    track('Application Started', {}, true);
    if (location.hash !== '#apply') history.pushState({ ap: 1 }, '', '#apply');
    setTimeout(() => { const f = $('input, textarea, button', stepsEls[step - 1]); f && f.focus({ preventScroll: true }); }, 60);
  };
  const close = (fromHistory) => {
    ap.classList.remove('is-open'); document.documentElement.classList.remove('ap-lock');
    ap.removeAttribute('role'); ap.removeAttribute('aria-modal');
    if (!fromHistory && location.hash === '#apply') history.back();
    lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true });
  };
  $$('[data-apply]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); open(a.dataset.cta || 'page'); }));
  $('[data-ap-close]').addEventListener('click', () => close());
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && ap.classList.contains('is-open')) close(); });
  addEventListener('popstate', () => { if (location.hash === '#apply') open(); else if (ap.classList.contains('is-open')) close(true); });
  if (location.hash === '#apply') open('direct link');

  // saved progress (this browser only)
  const save = () => {
    const d = { app_id: appId, step, started_at: openedAt };
    $$('input, textarea', form).forEach((el) => {
      if (!el.name || el.name === 'company_site') return;
      if (el.type === 'checkbox') { if (el.name === 'marketing_consent') d[el.name] = el.checked; else (d[el.name] = d[el.name] || []), el.checked && d[el.name].push(el.value); }
      else if (el.type === 'radio') { if (el.checked) d[el.name] = el.value; }
      else d[el.name] = el.value;
    });
    store(KEY, d);
  };
  const restore = () => {
    const d = store(KEY); if (!d) return;
    $$('input, textarea', form).forEach((el) => {
      const v = d[el.name]; if (v == null) return;
      if (el.type === 'checkbox') el.checked = el.name === 'marketing_consent' ? !!v : v.includes(el.value);
      else if (el.type === 'radio') el.checked = v === el.value;
      else el.value = v;
    });
    if (d.step > 1) show(Math.min(d.step, total));
  };
  form.addEventListener('input', () => { save(); status.textContent = ''; });
  form.addEventListener('change', (e) => { const f = e.target.closest('.ap-f, .ap-q'); f && f.classList.remove('is-bad'); });

  const show = (n) => {
    step = n;
    stepsEls.forEach((s, i) => { s.hidden = i !== n - 1; });
    $('[data-ap-count]').textContent = `Step ${n} of ${total}`;
    $('[data-ap-prog]').style.width = `${(n / total) * 100}%`;
    back.hidden = n === 1;
    next.textContent = n === total ? 'Send application' : 'Continue';
    ap.scrollTo({ top: 0 });
  };

  const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
  const urlOk = (v) => /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(v.trim());
  const validate = (n) => {
    let first = null;
    const bad = (box) => { box.classList.add('is-bad'); first = first || $('input, textarea', box); };
    $$('.ap-f', stepsEls[n - 1]).forEach((box) => {
      box.classList.remove('is-bad');
      const el = $('input, textarea', box); if (!el || !el.required) return;
      const v = el.value.trim();
      if (!v || (el.type === 'email' && !emailOk(v)) || (el.name === 'website' && !urlOk(v))) bad(box);
    });
    $$('.ap-q', stepsEls[n - 1]).forEach((box) => {
      box.classList.remove('is-bad');
      if (!$$('input', box).some((i) => i.checked)) bad(box);
    });
    if (first) first.focus();
    return !first;
  };

  const payload = (action) => {
    const fd = new FormData(form), p = new URLSearchParams();
    p.set('action', action); p.set('app_id', appId);
    ['first_name', 'last_name', 'email', 'brand', 'website', 'revenue', 'budget', 'goals', 'notes', 'company_site']
      .forEach((k) => p.set(k, (fd.get(k) || '').toString().trim()));
    p.set('challenges', fd.getAll('challenges').join(' | '));
    p.set('activities', fd.getAll('activities').join(' | '));
    p.set('marketing_consent', fd.get('marketing_consent') ? 'yes' : 'no');
    p.set('elapsed_ms', String(Date.now() - openedAt));
    Object.entries(attribution()).forEach(([k, v]) => p.set(k, v));
    return p;
  };
  const post = async (action) => {
    const r = await fetch(C.endpoint, { method: 'POST', body: payload(action) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.error || 'send failed');
    return j;
  };

  // once the person is identifiable (step 1 done), tell the backend the application has started.
  // That lets Klaviyo send the abandonment emails, and only to people who opted in to marketing.
  const started = () => {
    if (!C.endpoint || store('ga_started_sent', undefined, sessionStorage)) return;
    store('ga_started_sent', true, sessionStorage);
    post('start').catch(() => store('ga_started_sent', false, sessionStorage));
  };

  back.addEventListener('click', () => { show(step - 1); save(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sending || !validate(step)) return;
    track('Application Step Completed', { step });
    if (step === 1) started();
    if (step < total) { show(step + 1); save(); const f = $('input, textarea', stepsEls[step - 1]); f && f.focus(); return; }

    const mail = C.contactEmail || 'anna@arquistudio.co';
    if (!C.endpoint) {
      status.innerHTML = `Applications aren&rsquo;t open online just yet. Please email <a href="mailto:${mail}?subject=Brand%20%26%20Growth%20Audit">${mail}</a> and we&rsquo;ll take it from there.`;
      return;
    }
    sending = true; next.disabled = true; next.textContent = 'Sending…'; status.textContent = '';
    try {
      await post('submit');
      track('Application Submitted', { revenue: (new FormData(form)).get('revenue') || '' }, true);
      try { localStorage.removeItem(KEY); } catch {}
      form.hidden = true; $('.ap-prog').hidden = true;
      const done = $('[data-ap-done]'); done.hidden = false; done.focus(); ap.scrollTo({ top: 0 });
    } catch (err) {
      status.innerHTML = `Something went wrong and your application didn&rsquo;t send. Your answers are saved, so please try again, or email <a href="mailto:${mail}?subject=Brand%20%26%20Growth%20Audit">${mail}</a>.`;
    } finally {
      sending = false; next.disabled = false; if (!form.hidden) next.textContent = 'Send application';
    }
  });

  restore();
})();
