/* Süti-hozzájárulás + Google Analytics 4 (csak elfogadás után töltődik be) */
(function () {
  'use strict';
  var GA_ID = 'G-GZKJ1M90HK';
  var KEY = 'thse-consent'; // 'granted' | 'denied'

  function getChoice() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function setChoice(v) {
    try { localStorage.setItem(KEY, v); } catch (e) {}
  }

  var gaLoaded = false;
  function loadGA() {
    if (gaLoaded) return;
    gaLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID);
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
  }

  function removeGACookies() {
    var host = location.hostname.replace(/^www\./, '');
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim();
      if (name.indexOf('_ga') === 0) {
        ['', '; domain=' + host, '; domain=.' + host].forEach(function (d) {
          document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + d;
        });
      }
    });
  }

  var css =
    '.cc-bar{position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;max-width:760px;margin:0 auto;' +
    'background:#14171a;color:#f3eee6;border:1px solid rgba(214,176,106,.45);border-radius:14px;' +
    'box-shadow:0 18px 50px rgba(0,0,0,.35);padding:20px 22px;font:15px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}' +
    '.cc-bar h2{margin:0 0 6px;font-size:17px;font-weight:800;color:#fff;letter-spacing:0}' +
    '.cc-bar p{margin:0 0 14px;color:#d9d2c4}' +
    '.cc-bar a{color:#E3C58A}' +
    '.cc-actions{display:flex;flex-wrap:wrap;gap:10px}' +
    '.cc-btn{min-height:46px;padding:10px 20px;border-radius:8px;font:inherit;font-weight:800;cursor:pointer;border:1px solid #D6B06A}' +
    '.cc-yes{background:#D6B06A;color:#14171a}.cc-yes:hover{background:#E8CC92}' +
    '.cc-no{background:transparent;color:#f3eee6}.cc-no:hover{background:rgba(214,176,106,.12)}' +
    '.cc-btn:focus-visible{outline:3px solid #6aa7e8;outline-offset:3px}' +
    '.linkbtn{background:none;border:0;padding:0;color:inherit;font:inherit;text-decoration:underline;text-underline-offset:4px;cursor:pointer;min-height:44px}' +
    '@media(max-width:560px){.cc-bar{left:10px;right:10px;bottom:10px;padding:16px}.cc-btn{flex:1}}';

  function injectCSS() {
    if (document.getElementById('cc-style')) return;
    var st = document.createElement('style');
    st.id = 'cc-style';
    st.textContent = css;
    document.head.appendChild(st);
  }

  var bar = null;
  function closeBar() { if (bar) { bar.remove(); bar = null; } }

  function showBar() {
    injectCSS();
    if (bar) return;
    bar = document.createElement('section');
    bar.className = 'cc-bar';
    bar.setAttribute('role', 'dialog');
    bar.setAttribute('aria-live', 'polite');
    bar.setAttribute('aria-labelledby', 'cc-title');
    bar.innerHTML =
      '<h2 id="cc-title">Sütik és látogatottság-mérés</h2>' +
      '<p>A Google Analytics segítségével szeretnénk mérni, hányan látogatják az oldalt, hogy jobbá tehessük. ' +
      'Ehhez sütiket használunk, de csak akkor, ha hozzájárulsz. ' +
      '<a href="adatvedelem.html">Részletek az adatvédelmi oldalon</a>.</p>' +
      '<div class="cc-actions">' +
      '<button type="button" class="cc-btn cc-yes">Elfogadom</button>' +
      '<button type="button" class="cc-btn cc-no">Elutasítom</button>' +
      '</div>';
    bar.querySelector('.cc-yes').addEventListener('click', function () {
      setChoice('granted'); closeBar(); loadGA();
    });
    bar.querySelector('.cc-no').addEventListener('click', function () {
      var wasGranted = getChoice() === 'granted';
      setChoice('denied'); closeBar(); removeGACookies();
      if (wasGranted && gaLoaded) location.reload();
    });
    document.body.appendChild(bar);
  }

  function init() {
    injectCSS();
    var choice = getChoice();
    if (choice === 'granted') loadGA();
    else if (choice !== 'denied') showBar();
    document.querySelectorAll('[data-consent-open]').forEach(function (b) {
      b.addEventListener('click', showBar);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
