/* Élő jelző a weboldal többi oldalán: a [data-elo-hely] helyén kártya, máshol lebegő eredményjelző */
(function () {
  'use strict';
  var E = window.ThseElo; if (!E || !E.api) return;
  var esc = E.esc, hely = document.querySelector('[data-elo-hely]'), el = null, m = null, zarva = null;
  try { zarva = sessionStorage.getItem('elo-zarva'); } catch (e) {}
  var ford = +(new URLSearchParams(location.search).get('fordulo') || 0);
  /* a merkozesek.js is ezt használja: a lefújt meccs adatai a hivatalos eredményig */
  var elso = E.api.most();
  window.ThseEloElso = elso.catch(function () { return []; });

  function valaszt(l) {
    var t = E.most();
    if (ford && document.querySelector('[data-match-single]')) l = l.filter(function (x) { return x.fordulo === ford; });
    return l.filter(E.elo)[0] || l.filter(function (x) { return x.fazis === 'elott' && Date.parse(x.kezdes) - t < 6 * 36e5; })[0] ||
      l.filter(function (x) { return x.fazis === 'vege' && t - Date.parse(x.vege_ido) < 20 * 36e5; })[0] || null;
  }
  function rajzol(l) {
    m = valaszt(l);
    // bajnoki lefújása után a Mérkőzések oldalon már a „Legfrissebb eredményünk” sáv mutatja
    if (m && m.fazis === 'vege' && m.fordulo && document.querySelector('[data-overview]')) m = null;
    if (!m) { if (el) { el.remove(); el = null; document.body.classList.remove('elo-most'); } return; }
    var a = E.allas(m), hz = E.thseHazai(m), elott = m.fazis === 'elott';
    var ido = elott ? (m.kezdes ? new Date(m.kezdes).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' }) : '') : E.elo(m) ? E.oraSzoveg(m) : '';
    var jel = '<span class="ej-jel' + (E.elo(m) ? ' elo' : '') + '">' + (E.elo(m) ? 'Élő' : elott ? 'Hamarosan' : 'Végeredmény') + '</span>';
    var gol = E.rendez(m.esemenyek).filter(function (e) { return e.tipus === 'gol'; }).pop();
    var html;
    if (!hely && !E.elo(m)) { if (el) { el.remove(); el = null; } return; } // a lebegő jelző csak játék közben látszik
    if (hely) {
      html = '<div class="ej-fel">' + jel + '<b class="ej-ido">' + ido + '</b></div><div class="ej-sor"><span class="' + (hz ? 'us' : '') + '">' + esc(m.hazai) + '</span><strong>' + (elott ? 'vs' : a.h + '–' + a.v) + '</strong><span class="' + (hz ? '' : 'us') + '">' + esc(m.vendeg) + '</span></div>' +
        '<div class="ej-al"><span>' + (gol ? 'Utolsó gól: ' + (gol.jatekos ? esc(gol.jatekos) + ', ' : '') + E.percSzoveg(gol) : elott && m.kezdo.length ? 'Itt a kezdőcsapat' : '') + '</span><em>' + (E.elo(m) ? 'Követem élőben' : elott ? 'Élő közvetítés' : 'Percről percre') + '</em></div>';
    } else {
      if (zarva === m.id) return;
      html = jel + '<span class="ej-r">' + esc(rovid(m.hazai)) + '</span><strong>' + a.h + '–' + a.v + '</strong><span class="ej-r">' + esc(rovid(m.vendeg)) + '</span><b class="ej-ido">' + ido + '</b>';
    }
    if (!el) {
      el = document.createElement('div'); el.className = hely ? 'elo-kartya' : 'elo-lebeg';
      el.innerHTML = '<a></a>' + (hely ? '' : '<button type="button" aria-label="Élő jelző bezárása">×</button>');
      if (hely) hely.appendChild(el); else {
        document.body.appendChild(el);
        el.querySelector('button').onclick = function () { zarva = m.id; try { sessionStorage.setItem('elo-zarva', zarva); } catch (e) {} el.remove(); el = null; };
      }
    }
    document.body.classList.toggle('elo-most', m.fazis !== 'vege'); // a „Következő mérkőzés” doboz helyett ez látszik
    var link = el.firstChild; link.href = E.link('elo.html');
    if (link.dataset.h !== html) {
      if (link.dataset.g !== undefined && +link.dataset.g < a.h + a.v) { el.classList.remove('gol'); void el.offsetWidth; el.classList.add('gol'); }
      link.innerHTML = html; link.dataset.h = html; link.dataset.g = a.h + a.v;
    }
  }
  function rovid(n) { return n === E.MI ? 'THSE' : n.replace(/\s+(SE|FC|KSE|KSIE|SC|TK|LSE|LSC|ISE)$/i, ''); }
  var lista = [];
  E.figyel(function () { var p = elso || E.api.most(); elso = null; return p.then(function (l) { lista = l; rajzol(l); }); },
    function () { return document.hidden ? 0 : E.mod === 'demo' ? 2000 : !m ? (lista.length ? 60000 : 300000) : E.elo(m) ? 10000 : 60000; });
  setInterval(function () { if (m && E.elo(m)) rajzol(lista); }, 5000);
})();
