/* ARQUI Brand & Growth Audit page (/growth-audit).
   1. fills prices and terms from growth-audit/config.js (unconfirmed terms stay hidden)
   2. scroll reveals and the "how it works" line
   3. attribution (UTMs, referrer, landing page) and funnel tracking (dataLayer, plus gtag / fbq if the site ever adds them)
   4. the four step application: validation, saved progress, sending to the Apps Script endpoint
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
  if (C.creditConfirmed) {
    const txt = `Move forward with ARQUI on an implementation project of ${money(C.creditMinProject)} or more within ${C.creditWindowDays} days of your audit, and your full ${money(C.price)} audit investment is credited towards it.`;
    const credit = $('[data-credit]');
    if (credit) { credit.innerHTML = `<b>Audit fee credit.</b> ${txt}`; credit.hidden = false; }
    const q = $('[data-faq-credit]');
    if (q) { $('[data-faq-credit-a]').textContent = txt; q.hidden = false; }
  }
  if (C.deliveryConfirmed) {
    const t = $('[data-faq-time]');
    if (t) t.textContent = `Your report is delivered within ${C.deliveryDays} business days of receiving all the information we need from you.`;
  }
  if (C.refundTermsUrl) $$('[data-refund-link]').forEach((el) => { el.innerHTML = ` <a href="${C.refundTermsUrl}">Cancellation and refund terms</a>.`; });

  /* ---------- 2. motion ---------- */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' }) : null;
  $$('[data-rise]').forEach((el) => (io ? io.observe(el) : el.classList.add('is-in')));
  const steps = $('[data-steps]');
  if (steps) {
    const fill = () => {
      const r = steps.getBoundingClientRect(), vh = innerHeight;
      const p = Math.min(1, Math.max(0, (vh * .85 - r.top) / (r.height + vh * .35)));
      steps.style.setProperty('--p', p.toFixed(3));
    };
    addEventListener('scroll', fill, { passive: true }); fill();
  }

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
