// Counts clicks on the buttons that matter. Metricool's own tracker only records page views, so each click
// is sent to it as a visit to a made-up address: https://arquistudio.co/click/<name>.
// In Metricool these show up in the list of pages. No cookies, and nothing the visitor types is sent.
(function () {
  if (!/^(www\.)?arquistudio\.co$/.test(location.hostname)) return; // never count previews
  var HASH = '77f8cbabac844762ebf3df37e5a7eb20';
  function send(name) {
    var q = { hash: HASH, u: 'https://arquistudio.co/click/' + name, bw: innerWidth, bh: innerHeight, ref: location.origin + location.pathname };
    var url = 'https://tracker.metricool.com/c3po.jpg?' + Object.keys(q).map(function (k) { return k + '=' + encodeURIComponent(q[k]); }).join('&');
    // keepalive: the request survives when the click leaves the page
    try { fetch(url, { mode: 'no-cors', credentials: 'omit', keepalive: true }).catch(function () {}); } catch (e) {}
  }
  function nameOf(el) {
    var h = el.getAttribute('href') || '';
    if (el.hasAttribute('data-book')) return 'audit-checkout';
    if (el.hasAttribute('data-package')) return 'package-' + el.getAttribute('data-package').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (el.hasAttribute('data-copy')) return 'copy-prompt';
    if (/calendly\.com/.test(h)) return 'book-a-call';
    if (/wa\.me/.test(h)) return 'whatsapp';
    if (/instagram\.com/.test(h)) return 'instagram';
    if (/^mailto:/.test(h)) return 'email';
    return '';
  }
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('a, button');
    var name = el && nameOf(el);
    if (name) send(name);
  }, true);
  document.addEventListener('submit', function (e) {
    if (e.target.matches('[data-brief]') && e.target.checkValidity()) send('send-brief');
  }, true);
})();
