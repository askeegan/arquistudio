/**
 * ARQUI Brand & Growth Audit: application backend (Google Apps Script, bound to a Google Sheet).
 *
 * What it does
 *   - Receives applications from arquistudio.co/growth-audit and onboarding answers from
 *     arquistudio.co/growth-audit/onboarding. Validates them, filters spam, rate limits.
 *   - Keeps the pipeline in the "Applications" tab. Changing the Status dropdown there is how
 *     an application is approved, marked paid, delivered and so on. Only people with edit
 *     access to the Sheet can do that, so there is no public admin endpoint.
 *   - Sends each stage to Klaviyo as a server side event (private key never leaves this script)
 *     and keeps the Klaviyo profile properties up to date. Klaviyo flows send the emails.
 *   - Emails NOTIFY_EMAIL for new applications and completed onboarding.
 *   - Optional: mirrors every application into a Notion database.
 *
 * Secrets and settings live in Project Settings → Script Properties (never in this file):
 *   KLAVIYO_PRIVATE_KEY   pk_... private API key with Events, Profiles, Lists and Subscriptions write access
 *   KLAVIYO_LIST_ID       list for people who ticked the marketing box (optional)
 *   PAYMENT_URL           the Airwallex payment link. Only ever sent inside the approval event,
 *                         so the approval email can use {{ event.payment_url }}
 *   ONBOARDING_URL        https://arquistudio.co/growth-audit/onboarding/
 *   NOTIFY_EMAIL          who gets internal notifications (defaults to the Sheet owner)
 *   NOTION_TOKEN          optional, internal integration token
 *   NOTION_DATABASE_ID    optional, the pipeline database the integration is connected to
 *
 * Setup: see README.md next to this file.
 */

var TAB_APPS = 'Applications';
var TAB_ONBOARD = 'Onboarding';
var TAB_LOG = 'Log';
var PRICE = 495;
var CURRENCY = 'USD';
var KLAVIYO_REVISION = '2024-10-15';

var STAGES = ['New Application', 'Under Review', 'Approved', 'Payment Pending', 'Paid', 'Onboarding Pending',
  'Audit In Progress', 'Audit Delivered', 'Strategy Session Completed', 'Proposal Sent', 'Converted to Client', 'Closed'];

var COLS = ['App ID', 'Received', 'Status', 'Payment Status', 'Payment Reference', 'First Name', 'Last Name', 'Email',
  'Brand', 'Website', 'Annual Revenue', 'Monthly Marketing Budget', 'Growth Challenges', 'Marketing Activities',
  'Business Goals', 'Anything Else', 'Marketing Consent', 'UTM Source', 'UTM Medium', 'UTM Campaign', 'UTM Content',
  'UTM Term', 'Referrer', 'Landing Page', 'Approved At', 'Paid At', 'Onboarding At', 'Delivered At', 'Report URL',
  'Strategy Session', 'Internal Notes', 'Notion Page', 'Last Event'];

var REVENUE = ['Under $100k', '$100k to $250k', '$250k to $500k', '$500k to $1M', '$1M to $5M', '$5M+'];
var BUDGET = ['Under $2k', '$2k to $5k', '$5k to $10k', '$10k to $25k', '$25k+'];
var CHALLENGES = ['Brand positioning and differentiation', 'Website conversion', 'Customer acquisition',
  'Advertising performance', 'Creative production', 'Email marketing and retention', 'Repeat purchases',
  'Profitability', 'Overall growth strategy', 'Other'];
var ACTIVITIES = ['Meta advertising', 'Google advertising', 'Email marketing', 'Organic social media',
  'Influencer marketing', 'SEO', 'Other'];

/* ------------------------------------------------------------------ web endpoints */

function doPost(e) {
  var p = (e && e.parameter) || {};
  try {
    // spam: hidden field filled, or the whole form done faster than a person can type
    if (p.company_site) return reply_({ ok: true });
    if (p.action === 'submit' && Number(p.elapsed_ms || 0) > 0 && Number(p.elapsed_ms) < 4000) return reply_({ ok: true });
    if (!rateOk_(p.email || p.app_id)) return reply_({ ok: false, error: 'Too many attempts. Please try again later.' });

    if (p.action === 'start') return reply_(start_(p));
    if (p.action === 'submit') return reply_(submit_(p));
    if (p.action === 'onboarding') return reply_(onboarding_(p));
    if (p.action === 'check') return reply_(check_(p));
    return reply_({ ok: false, error: 'unknown action' });
  } catch (err) {
    log_('error', String(err && err.stack || err));
    return reply_({ ok: false, error: 'server error' });
  }
}

function doGet() {
  return ContentService.createTextOutput('ARQUI growth audit endpoint is running.');
}

/* ------------------------------------------------------------------ actions */

// Step one of the form is done. Only people who ticked the marketing box get the abandonment emails,
// so the Started event only goes to Klaviyo for them.
function start_(p) {
  var email = cleanEmail_(p.email);
  if (!email) return { ok: false, error: 'invalid email' };
  if (p.marketing_consent === 'yes') {
    klaviyoEvent_('Audit Application Started', email, {
      first_name: clean_(p.first_name, 80), last_name: clean_(p.last_name, 80),
      properties: { 'Brand Name': clean_(p.brand, 120), 'Website URL': cleanUrl_(p.website), 'Audit Application Status': 'Started' }
    }, { app_id: clean_(p.app_id, 64) }, clean_(p.app_id, 64) + ':started');
    subscribe_(email);
  }
  return { ok: true };
}

function submit_(p) {
  var errors = [];
  var appId = clean_(p.app_id, 64);
  var d = {
    first: clean_(p.first_name, 80), last: clean_(p.last_name, 80), email: cleanEmail_(p.email),
    brand: clean_(p.brand, 120), website: cleanUrl_(p.website),
    revenue: oneOf_(p.revenue, REVENUE), budget: oneOf_(p.budget, BUDGET),
    challenges: manyOf_(p.challenges, CHALLENGES), activities: manyOf_(p.activities, ACTIVITIES),
    goals: clean_(p.goals, 2000), notes: clean_(p.notes, 2000), consent: p.marketing_consent === 'yes'
  };
  if (!/^[\w-]{8,64}$/.test(appId)) errors.push('app id');
  if (!d.first) errors.push('first name');
  if (!d.last) errors.push('last name');
  if (!d.email) errors.push('email');
  if (!d.brand) errors.push('brand');
  if (!d.website) errors.push('website');
  if (!d.revenue) errors.push('revenue');
  if (!d.budget) errors.push('budget');
  if (!d.challenges.length) errors.push('challenges');
  if (!d.activities.length) errors.push('activities');
  if (!d.goals) errors.push('goals');
  if (errors.length) return { ok: false, error: 'missing or invalid: ' + errors.join(', ') };

  var utm = {
    source: clean_(p.utm_source, 120), medium: clean_(p.utm_medium, 120), campaign: clean_(p.utm_campaign, 120),
    content: clean_(p.utm_content, 120), term: clean_(p.utm_term, 120),
    referrer: clean_(p.referrer, 300), landing: clean_(p.landing_page, 300)
  };

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  var now = new Date();
  try {
    if (findRow_(appId)) return { ok: true, duplicate: true }; // double click or retry
    var row = {};
    row['App ID'] = appId; row['Received'] = now; row['Status'] = 'New Application'; row['Payment Status'] = 'Not requested';
    row['First Name'] = d.first; row['Last Name'] = d.last; row['Email'] = d.email; row['Brand'] = d.brand;
    row['Website'] = d.website; row['Annual Revenue'] = d.revenue; row['Monthly Marketing Budget'] = d.budget;
    row['Growth Challenges'] = d.challenges.join(', '); row['Marketing Activities'] = d.activities.join(', ');
    row['Business Goals'] = d.goals; row['Anything Else'] = d.notes; row['Marketing Consent'] = d.consent ? 'Yes' : 'No';
    row['UTM Source'] = utm.source; row['UTM Medium'] = utm.medium; row['UTM Campaign'] = utm.campaign;
    row['UTM Content'] = utm.content; row['UTM Term'] = utm.term; row['Referrer'] = utm.referrer; row['Landing Page'] = utm.landing;
    row['Last Event'] = 'Audit Application Submitted';
    appendRow_(row);
  } finally {
    lock.releaseLock();
  }

  klaviyoEvent_('Audit Application Submitted', d.email, {
    first_name: d.first, last_name: d.last,
    properties: {
      'Brand Name': d.brand, 'Website URL': d.website, 'Annual Revenue Range': d.revenue,
      'Monthly Marketing Budget': d.budget, 'Growth Challenges': d.challenges, 'Current Marketing Activities': d.activities,
      'Business Goals': d.goals, 'Audit Application Status': 'Submitted', 'Audit Payment Status': 'Not requested',
      'Audit Application Date': iso_(now), 'Audit App ID': appId,
      'UTM Source': utm.source, 'UTM Medium': utm.medium, 'UTM Campaign': utm.campaign,
      'UTM Content': utm.content, 'UTM Term': utm.term, 'Audit Referrer': utm.referrer, 'Audit Landing Page': utm.landing
    }
  }, { app_id: appId, brand: d.brand, revenue: d.revenue }, appId + ':submitted');
  if (d.consent) subscribe_(d.email);

  var r = findRow_(appId);
  if (r) notionSync_(r.row, r.data);
  notify_('New growth audit application: ' + d.brand + ' (' + d.revenue + ')',
    [d.first + ' ' + d.last + ' <' + d.email + '>', d.brand + ', ' + d.website, 'Revenue: ' + d.revenue,
     'Marketing budget: ' + d.budget, 'Challenges: ' + d.challenges.join(', '), 'Activities: ' + d.activities.join(', '),
     '', 'Ambitions: ' + d.goals, d.notes ? 'Notes: ' + d.notes : '', '',
     'Source: ' + [utm.source, utm.medium, utm.campaign].filter(String).join(' / ') + (utm.referrer ? ' (referrer ' + utm.referrer + ')' : ''),
     '', 'Review and set the Status in the Sheet: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl()].join('\n'), d.email);
  return { ok: true };
}

// The onboarding page asks whether its link is valid before showing the questions.
function check_(p) {
  var r = findRow_(clean_(p.app_id, 64));
  if (!r) return { ok: false, error: 'not found' };
  var s = r.data['Status'];
  var open = s === 'Paid' || s === 'Onboarding Pending';
  return { ok: true, open: open, done: !open && STAGES.indexOf(s) > STAGES.indexOf('Onboarding Pending'), first_name: r.data['First Name'], brand: r.data['Brand'] };
}

function onboarding_(p) {
  var appId = clean_(p.app_id, 64);
  var r = findRow_(appId);
  if (!r) return { ok: false, error: 'not found' };
  var s = r.data['Status'];
  if (s !== 'Paid' && s !== 'Onboarding Pending') return { ok: false, error: 'This onboarding link is not open. Please reply to our email.' };

  var fields = ONBOARDING_FIELDS.map(function (f) { return [f[1], clean_(p[f[0]], f[2] || 2000)]; });
  if (!fields[0][1]) return { ok: false, error: 'missing answers' };
  var sh = tab_(TAB_ONBOARD, ['App ID', 'Received', 'Brand', 'Email'].concat(ONBOARDING_FIELDS.map(function (f) { return f[1]; })));
  sh.appendRow([appId, new Date(), r.data['Brand'], r.data['Email']].concat(fields.map(function (f) { return cell_(f[1]); })));

  setStatus_(r.row, 'Audit In Progress', true); // fires the Onboarding Completed event below via handleStage_
  notify_('Onboarding completed: ' + r.data['Brand'],
    fields.map(function (f) { return f[0] + ': ' + f[1]; }).join('\n\n') + '\n\nSheet: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl(), r.data['Email']);
  return { ok: true };
}

// [form field name, column title, max length]
var ONBOARDING_FIELDS = [
  ['brand_story', 'Brand in a few sentences'], ['hero_products', 'Hero products and price points'],
  ['customer', 'Ideal customer'], ['competitors', 'Main competitors'], ['admire', 'Brands admired'],
  ['platform', 'Website platform', 200], ['email_platform', 'Email platform', 200], ['ad_channels', 'Paid channels and rough monthly spend'],
  ['aov', 'Average order value', 120], ['conversion', 'Conversion rate', 120], ['repeat', 'Repeat purchase rate', 120],
  ['cac', 'Customer acquisition cost', 120], ['tried', 'What has been tried'], ['success', 'What would make this audit a success'],
  ['access', 'Read only access arranged', 600], ['files', 'Shared folder link', 400], ['session_times', 'Strategy session availability', 600],
  ['other', 'Anything else']
];

/* ------------------------------------------------------------------ the pipeline: Status changes in the Sheet */

// Installed by setup() as an "on edit" trigger, so it runs as you, with access to the Klaviyo key.
function onSheetEdit(e) {
  if (!e || !e.range) return;
  var sh = e.range.getSheet();
  if (sh.getName() !== TAB_APPS || e.range.getRow() < 2) return;
  var statusCol = COLS.indexOf('Status') + 1;
  if (e.range.getColumn() > statusCol || e.range.getLastColumn() < statusCol) return;
  for (var r = e.range.getRow(); r <= e.range.getLastRow(); r++) handleStage_(r, e.oldValue);
}

function handleStage_(rowNum, oldValue) {
  var sh = tab_(TAB_APPS, COLS);
  var data = rowData_(sh, rowNum);
  var stage = data['Status'];
  var email = data['Email'];
  if (!email || STAGES.indexOf(stage) < 0) return;
  var id = data['App ID'];
  var now = new Date();
  var props = { 'Audit Application Status': stage };
  var ev = null, evProps = { app_id: id, brand: data['Brand'] }, value = null;

  if (stage === 'Under Review') { ev = null; }
  else if (stage === 'Approved') {
    var pay = prop_('PAYMENT_URL');
    if (!pay) { revert_(sh, rowNum, oldValue, 'Add PAYMENT_URL in Script Properties first.'); return; }
    set_(sh, rowNum, 'Approved At', now);
    set_(sh, rowNum, 'Payment Status', 'Pending');
    props['Audit Payment Status'] = 'Pending';
    klaviyoEvent_('Audit Application Approved', email, profile_(data, props), mergeObj_(evProps, { payment_url: pay, price: PRICE, currency: CURRENCY }), id + ':approved');
    klaviyoEvent_('Audit Payment Pending', email, profile_(data, props), mergeObj_(evProps, { payment_url: pay, price: PRICE, currency: CURRENCY }), id + ':payment_pending');
    set_(sh, rowNum, 'Status', 'Payment Pending'); // approval always moves straight on to waiting for payment
    set_(sh, rowNum, 'Last Event', 'Audit Payment Pending');
    notionSync_(rowNum, rowData_(sh, rowNum));
    return;
  }
  else if (stage === 'Paid') {
    // payment is confirmed by hand: check Airwallex, then paste its payment reference before choosing Paid
    if (!data['Payment Reference']) { revert_(sh, rowNum, oldValue, 'Paste the Airwallex payment reference first, then set Paid.'); return; }
    set_(sh, rowNum, 'Paid At', now);
    set_(sh, rowNum, 'Payment Status', 'Paid');
    props['Audit Payment Status'] = 'Paid';
    props['Audit Payment Date'] = iso_(now);
    var onboardingUrl = (prop_('ONBOARDING_URL') || 'https://arquistudio.co/growth-audit/onboarding/') + '?id=' + encodeURIComponent(id);
    klaviyoEvent_('Audit Payment Confirmed', email, profile_(data, props),
      mergeObj_(evProps, { onboarding_url: onboardingUrl, payment_reference: data['Payment Reference'], currency: CURRENCY }), id + ':paid', PRICE);
    set_(sh, rowNum, 'Status', 'Onboarding Pending');
    set_(sh, rowNum, 'Last Event', 'Audit Payment Confirmed');
    notionSync_(rowNum, rowData_(sh, rowNum));
    return;
  }
  else if (stage === 'Audit In Progress') {
    set_(sh, rowNum, 'Onboarding At', now);
    ev = 'Audit Onboarding Completed';
  }
  else if (stage === 'Audit Delivered') {
    if (!data['Report URL']) { revert_(sh, rowNum, oldValue, 'Add the Report URL first, then set Audit Delivered.'); return; }
    set_(sh, rowNum, 'Delivered At', now);
    props['Audit Delivery Date'] = iso_(now);
    ev = 'Audit Delivered';
    evProps.report_url = data['Report URL'];
    evProps.session_link = data['Strategy Session'] || '';
  }
  else if (stage === 'Converted to Client') { ev = 'Audit Converted to Project'; }

  if (ev) {
    klaviyoEvent_(ev, email, profile_(data, props), evProps, id + ':' + ev.toLowerCase().replace(/\s+/g, '_'), value);
    set_(sh, rowNum, 'Last Event', ev);
  } else {
    klaviyoProfile_(email, profile_(data, props)); // keep the status property current for stages without an event
  }
  notionSync_(rowNum, rowData_(sh, rowNum));
}

function setStatus_(rowNum, stage, runHandler) {
  var sh = tab_(TAB_APPS, COLS);
  var old = rowData_(sh, rowNum)['Status'];
  set_(sh, rowNum, 'Status', stage);
  if (runHandler) handleStage_(rowNum, old);
}

function revert_(sh, rowNum, oldValue, msg) {
  set_(sh, rowNum, 'Status', oldValue || 'Under Review');
  SpreadsheetApp.getActiveSpreadsheet().toast(msg, 'Status not changed', 8);
}

function profile_(data, props) {
  return { first_name: data['First Name'], last_name: data['Last Name'], properties: props };
}

/* ------------------------------------------------------------------ Klaviyo */

function klaviyoEvent_(metric, email, profile, properties, uniqueId, value) {
  var key = prop_('KLAVIYO_PRIVATE_KEY');
  if (!key) { log_('klaviyo skipped (no key)', metric + ' ' + email); return; }
  var attrs = { email: email };
  if (profile.first_name) attrs.first_name = profile.first_name;
  if (profile.last_name) attrs.last_name = profile.last_name;
  if (profile.properties) attrs.properties = profile.properties;
  var body = { data: { type: 'event', attributes: {
    properties: properties || {},
    time: new Date().toISOString(),
    unique_id: uniqueId,
    metric: { data: { type: 'metric', attributes: { name: metric } } },
    profile: { data: { type: 'profile', attributes: attrs } }
  } } };
  if (value != null) { body.data.attributes.value = value; body.data.attributes.value_currency = CURRENCY; }
  klaviyo_('post', '/api/events', body, metric);
}

function klaviyoProfile_(email, profile) {
  var key = prop_('KLAVIYO_PRIVATE_KEY');
  if (!key) return;
  var attrs = { email: email, properties: profile.properties || {} };
  if (profile.first_name) attrs.first_name = profile.first_name;
  if (profile.last_name) attrs.last_name = profile.last_name;
  klaviyo_('post', '/api/profile-import', { data: { type: 'profile', attributes: attrs } }, 'profile');
}

function subscribe_(email) {
  var list = prop_('KLAVIYO_LIST_ID');
  if (!list || !prop_('KLAVIYO_PRIVATE_KEY')) return;
  klaviyo_('post', '/api/profile-subscription-bulk-create-jobs', { data: {
    type: 'profile-subscription-bulk-create-job',
    attributes: { custom_source: 'Growth audit application', profiles: { data: [{ type: 'profile', attributes: {
      email: email, subscriptions: { email: { marketing: { consent: 'SUBSCRIBED' } } } } }] } },
    relationships: { list: { data: { type: 'list', id: list } } }
  } }, 'subscribe');
}

function klaviyo_(method, path, body, label) {
  var res = UrlFetchApp.fetch('https://a.klaviyo.com' + path, {
    method: method, muteHttpExceptions: true, contentType: 'application/vnd.api+json',
    headers: { Authorization: 'Klaviyo-API-Key ' + prop_('KLAVIYO_PRIVATE_KEY'), revision: KLAVIYO_REVISION, accept: 'application/vnd.api+json' },
    payload: JSON.stringify(body)
  });
  var code = res.getResponseCode();
  if (code >= 300) log_('klaviyo ' + label + ' failed ' + code, res.getContentText().slice(0, 800));
  return code < 300;
}

/* ------------------------------------------------------------------ Notion (optional) */

// Database properties expected (create them with exactly these names and types):
//   Name (title), Status (select), Email (email), Brand (rich text), Website (url), Revenue (select),
//   Budget (select), Challenges (multi select), Applied (date), App ID (rich text)
function notionSync_(rowNum, data) {
  var token = prop_('NOTION_TOKEN'), db = prop_('NOTION_DATABASE_ID');
  if (!token || !db) return;
  var props = {
    'Name': { title: [{ text: { content: (data['Brand'] || '') + ' (' + data['First Name'] + ' ' + data['Last Name'] + ')' } }] },
    'Status': { select: { name: data['Status'] } },
    'Email': { email: data['Email'] },
    'Brand': { rich_text: [{ text: { content: data['Brand'] || '' } }] },
    'Website': { url: data['Website'] || null },
    'Revenue': { select: data['Annual Revenue'] ? { name: data['Annual Revenue'] } : null },
    'Budget': { select: data['Monthly Marketing Budget'] ? { name: data['Monthly Marketing Budget'] } : null },
    'Challenges': { multi_select: String(data['Growth Challenges'] || '').split(', ').filter(String).map(function (n) { return { name: n }; }) },
    'Applied': { date: data['Received'] ? { start: iso_(new Date(data['Received'])) } : null },
    'App ID': { rich_text: [{ text: { content: data['App ID'] } }] }
  };
  var pageId = data['Notion Page'];
  var res = UrlFetchApp.fetch('https://api.notion.com/v1/pages' + (pageId ? '/' + pageId : ''), {
    method: pageId ? 'patch' : 'post', muteHttpExceptions: true, contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token, 'Notion-Version': '2022-06-28' },
    payload: JSON.stringify(pageId ? { properties: props } : { parent: { database_id: db }, properties: props })
  });
  if (res.getResponseCode() >= 300) { log_('notion failed ' + res.getResponseCode(), res.getContentText().slice(0, 800)); return; }
  if (!pageId) set_(tab_(TAB_APPS, COLS), rowNum, 'Notion Page', JSON.parse(res.getContentText()).id);
}

/* ------------------------------------------------------------------ setup, run once from the editor */

function setup() {
  var sh = tab_(TAB_APPS, COLS);
  var statusCol = COLS.indexOf('Status') + 1;
  sh.getRange(2, statusCol, sh.getMaxRows() - 1, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(STAGES, true).setAllowInvalid(false).build());
  sh.getRange(2, COLS.indexOf('Payment Status') + 1, sh.getMaxRows() - 1, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['Not requested', 'Pending', 'Paid', 'Refunded'], true).build());
  sh.setFrozenRows(1); sh.setFrozenColumns(3);
  tab_(TAB_ONBOARD, ['App ID', 'Received', 'Brand', 'Email'].concat(ONBOARDING_FIELDS.map(function (f) { return f[1]; })));
  tab_(TAB_LOG, ['When', 'What', 'Detail']);
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'onSheetEdit') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('onSheetEdit').forSpreadsheet(SpreadsheetApp.getActive()).onEdit().create();
  SpreadsheetApp.getActiveSpreadsheet().toast('Tabs, status dropdown and trigger are ready.', 'ARQUI growth audit', 6);
}

// Sends one fake application through the whole submit path (Sheet row, Klaviyo event, email).
// Delete the row afterwards, and the test profile in Klaviyo.
function testSubmit() {
  Logger.log(JSON.stringify(submit_({
    app_id: 'test-' + Date.now(), first_name: 'Test', last_name: 'Applicant', email: Session.getEffectiveUser().getEmail(),
    brand: 'Test Brand', website: 'example.com', revenue: '$1M to $5M', budget: '$10k to $25k',
    challenges: 'Website conversion | Repeat purchases', activities: 'Meta advertising | Email marketing',
    goals: 'Testing the pipeline.', marketing_consent: 'no', utm_source: 'test'
  })));
}

/* ------------------------------------------------------------------ helpers */

function tab_(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(headers); sh.getRange(1, 1, 1, headers.length).setFontWeight('bold'); }
  return sh;
}

function appendRow_(obj) {
  var sh = tab_(TAB_APPS, COLS);
  sh.appendRow(COLS.map(function (c) { return obj[c] == null ? '' : cell_(obj[c]); }));
}

function findRow_(appId) {
  if (!appId) return null;
  var sh = tab_(TAB_APPS, COLS);
  var last = sh.getLastRow();
  if (last < 2) return null;
  var ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === appId) return { row: i + 2, data: rowData_(sh, i + 2) };
  return null;
}

function rowData_(sh, rowNum) {
  var vals = sh.getRange(rowNum, 1, 1, COLS.length).getValues()[0];
  var o = {};
  COLS.forEach(function (c, i) { o[c] = vals[i]; });
  return o;
}

function set_(sh, rowNum, col, value) { sh.getRange(rowNum, COLS.indexOf(col) + 1).setValue(value); }

function notify_(subject, body, replyTo) {
  var to = prop_('NOTIFY_EMAIL') || Session.getEffectiveUser().getEmail();
  var opts = { name: 'ARQUI growth audit' };
  if (replyTo) opts.replyTo = replyTo;
  MailApp.sendEmail(to, subject, body, opts);
}

function rateOk_(key) {
  if (!key) return true;
  var cache = CacheService.getScriptCache();
  var k = 'rl_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(key).toLowerCase())).slice(0, 40);
  var n = Number(cache.get(k) || 0);
  if (n >= 8) return false;
  cache.put(k, String(n + 1), 3600);
  var g = Number(cache.get('rl_all') || 0);   // whole endpoint: at most 60 requests a minute
  if (g >= 60) return false;
  cache.put('rl_all', String(g + 1), 60);
  return true;
}

function log_(what, detail) {
  try { tab_(TAB_LOG, ['When', 'What', 'Detail']).appendRow([new Date(), what, cell_(clean_(detail, 2000))]); } catch (e) {}
}

function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k) || ''; }
function iso_(d) { return Utilities.formatDate(d, 'UTC', "yyyy-MM-dd'T'HH:mm:ss'Z'"); }
function mergeObj_(a, b) { var o = {}; Object.keys(a).forEach(function (k) { o[k] = a[k]; }); Object.keys(b).forEach(function (k) { o[k] = b[k]; }); return o; }
function oneOf_(v, list) { v = String(v || '').trim(); return list.indexOf(v) >= 0 ? v : ''; }
function manyOf_(v, list) { return String(v || '').split(' | ').map(function (s) { return s.trim(); }).filter(function (s) { return list.indexOf(s) >= 0; }); }
function cleanEmail_(v) { v = clean_(v, 200).toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? v : ''; }
function cleanUrl_(v) {
  v = clean_(v, 200);
  if (!v) return '';
  if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
  return /^https?:\/\/([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(v) ? v : '';
}
// trims, caps length, drops control characters
function clean_(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max || 500);
}
// stops a typed value from being read as a formula when it lands in the Sheet
function cell_(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }
function reply_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
