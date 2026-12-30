/* Élő meccsoldal (elo.html): állás, óra, események, gólanimáció. ?m=azonosító: egy adott meccs; ?tabla: teljes képernyős eredményjelző */
(function () {
  'use strict';
  var E = window.ThseElo, esc = E.esc, doboz = document.getElementById('elo');
  var params = new URLSearchParams(location.search), id = params.get('m'), tabla = params.has('tabla');
  if (tabla) document.body.classList.add('elo-tabla');
  var m = null, ismert = null, szurk = 0, sajat = 0, kuldendo = 0, kapcsolat = true, hang = false, zar = null, audio = null, figyelo = null;
  var HONAP = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];
  function $(s) { return doboz.querySelector(s); }

  /* ---------- Nincs élő meccs: a következő mérkőzés visszaszámlálóval ---------- */
  function ures() {
    m = null; document.title = 'Élő közvetítés – THSE';
    fetch('data/merkozesek.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (d) {
      if (m) return;
      var most = Date.now() - 2 * 36e5;
      var k = (d.merkozesek || []).filter(function (x) { return !x.eredmeny && helyi(x) > most; }).sort(function (a, b) { return helyi(a) - helyi(b); })[0];
      doboz.innerHTML = '<div class="ek-ures"><div class="wrap"><p class="ek-ures-cim">Most nincs élő mérkőzés</p>' + (k ?
        '<p class="ek-ures-meccs"><b>' + esc(k.hazai) + '</b> <i>–</i> <b>' + esc(k.vendeg) + '</b></p><p class="ek-ures-ido">' + datum(new Date(helyi(k))) + (k.helyszin ? ' · ' + esc(k.helyszin) : '') + '</p>' +
        '<div class="ek-vissza" data-ig="' + helyi(k) + '"></div><p>Az itt közvetített mérkőzéseken percről percre követheted az állást, a gólokat, a lapokat és a cseréket.</p>' : '') +
        '<a class="hbtn hbtn-gold" href="merkozesek.html">Mérkőzések és tabella</a></div></div>';
      vissza();
    }).catch(function () { doboz.innerHTML = '<div class="ek-ures"><div class="wrap"><p class="ek-ures-cim">Most nincs élő mérkőzés</p><a class="hbtn hbtn-gold" href="merkozesek.html">Mérkőzések és tabella</a></div></div>'; });
  }
  function helyi(x) { var a = x.datum.split('-'), i = (x.ido || '14:00').split(':'); return new Date(+a[0], a[1] - 1, +a[2], +i[0], +i[1]).getTime(); }
  function datum(d) { return HONAP[d.getMonth()] + ' ' + d.getDate() + '., ' + d.getHours() + ':' + ('0' + d.getMinutes()).slice(-2); }
  function vissza() {
    var b = $('.ek-vissza'); if (!b) return;
    var s = Math.max(0, Math.floor((+b.dataset.ig - E.most()) / 1000));
    if (!s) { b.innerHTML = ''; return; }
    b.innerHTML = [[Math.floor(s / 86400), 'nap'], [Math.floor(s / 3600) % 24, 'óra'], [Math.floor(s / 60) % 60, 'perc'], [s % 60, 'mp']].map(function (x) { return '<span><b>' + x[0] + '</b>' + x[1] + '</span>'; }).join('');
  }

  /* ---------- Váz ---------- */
  function vaz() {
    doboz.innerHTML =
      '<section class="ek-tabla" aria-label="Eredményjelző"><img class="ek-cimer" src="assets/crest-bg.webp" alt="" width="757" height="760"><div class="wrap">' +
        '<div class="ek-felso"><span class="ek-allapot"></span><span class="ek-info"></span></div>' +
        '<div class="ek-allas"><div class="ek-csapat h"><b></b></div><div class="ek-szam"><span class="h">0</span><i>–</i><span class="v">0</span></div><div class="ek-csapat v"><b></b></div></div>' +
        '<div class="ek-ora"></div><div class="ek-csik" aria-hidden="true"><i></i><u></u></div>' +
        '<div class="ek-golok"><ul class="h"></ul><ul class="v"></ul></div>' +
      '</div></section>' +
      '<div class="ek-ragad" aria-hidden="true"><div class="wrap"><span class="r-h"></span><b class="r-a"></b><span class="r-v"></span><em class="r-o"></em></div></div>' +
      '<div class="wrap ek-torzs"><section class="ek-esem"><div class="ek-fej"><h2>Percről percre</h2><div class="ek-gombok"><button type="button" data-hang aria-pressed="false">Gólhang</button><button type="button" data-oszt>Megosztás</button></div></div><p class="ek-hiba" hidden>Megszakadt a kapcsolat, újrapróbáljuk…</p><ol class="ek-lista"></ol></section>' +
      '<aside class="ek-oldal"><div class="ek-szurk"><button type="button" data-szurk><span>Hajrá, Harkány!</span></button><p><b class="ek-szurk-n">0</b> buzdítás a pálya mellől és otthonról</p></div><section class="ek-stat" hidden></section><section class="ek-kezdo" hidden></section></aside></div>';
    $('[data-hang]').onclick = hangValt; $('[data-oszt]').onclick = oszt; $('[data-szurk]').onclick = szurkol;
    // a ragadós állás teljesen takarja az oldal fejlécét
    var fej = document.querySelector('.sitehead'); if (fej) $('.ek-ragad').style.setProperty('--fejlec', fej.offsetHeight + 'px');
    if ('IntersectionObserver' in window) new IntersectionObserver(function (l) { var r = $('.ek-ragad'); if (r) r.classList.toggle('on', !l[0].isIntersecting); }, { rootMargin: '-20px 0px 0px' }).observe($('.ek-allas'));
  }

  /* ---------- Kirajzolás ---------- */
  function nev(n) { return esc(n || ''); }
  function esemeny(e) {
    if (e.tipus === 'fazis') return '<li class="ee fazis" data-id="' + e.id + '"><span>' + esc(e.szoveg) + (e.allas ? ' <b>' + e.allas + '</b>' : '') + '</span></li>';
    var cs = e.csapat ? (e.csapat === 'thse' ? 'mi' : 'ok') : '', csn = e.csapat === 'thse' ? E.MI : e.csapat ? ellenfel() : '';
    var cim = E.CIMKE[e.tipus], fo = '';
    if (e.tipus === 'gol') { cim = 'Gól' + (e.bunteto ? ' tizenegyesből' : '') + (e.ongol ? ' (öngól)' : ''); fo = '<p class="ee-nev">' + (nev(e.jatekos) || esc(csn)) + '</p>' + (e.jatekos2 ? '<p class="ee-al">Gólpassz: ' + nev(e.jatekos2) + '</p>' : ''); }
    else if (e.tipus === 'csere') fo = (e.jatekos2 ? '<p class="ee-nev be">' + nev(e.jatekos2) + '</p>' : '') + (e.jatekos ? '<p class="ee-al ki">' + nev(e.jatekos) + '</p>' : '');
    else if (e.tipus === 'komment') { cim = ''; }
    else fo = e.jatekos ? '<p class="ee-nev">' + nev(e.jatekos) + '</p>' : '';
    return '<li class="ee ' + e.tipus + ' ' + cs + '" data-id="' + esc(e.id) + '"><span class="ee-perc">' + E.percSzoveg(e) + '</span><div class="ee-test">' +
      (cim ? '<p class="ee-cim"><i class="ei ' + e.tipus + '"></i>' + cim + (csn ? '<span>' + esc(csn) + '</span>' : '') + '</p>' : '') + fo + (e.szoveg ? '<p class="ee-szov">' + esc(e.szoveg) + '</p>' : '') + '</div>' +
      (e.allas ? '<b class="ee-allas">' + e.allas + '</b>' : '') + '</li>';
  }
  function ellenfel() { return E.thseHazai(m) ? m.vendeg : m.hazai; }
  function golLista(o) {
    var g = {}, sor = [];
    E.rendez(m.esemenyek).forEach(function (e) {
      if (E.oldal(m, e.csapat) !== o || (e.tipus !== 'gol' && e.tipus !== 'piros')) return;
      var k = e.tipus + (e.jatekos || '') + (e.ongol ? '!' : ''); if (!g[k]) { g[k] = { e: e, p: [] }; sor.push(g[k]); }
      g[k].p.push(E.percSzoveg(e) + (e.bunteto ? ' (11-es)' : ''));
    });
    return sor.map(function (x) { return '<li' + (x.e.tipus === 'piros' ? ' class="piros"' : '') + '>' + (nev(x.e.jatekos) || (x.e.tipus === 'gol' ? 'Gól' : 'Kiállítás')) + (x.e.ongol ? ' (ö.)' : '') + ' <span>' + x.p.join(', ') + '</span></li>'; }).join('');
  }
  function rajzol() {
    if (!$('.ek-tabla')) vaz();
    var a = E.allas(m), l = $('.ek-tabla');
    l.dataset.fazis = m.fazis; $('.ek-torzs').classList.toggle('elott', m.fazis === 'elott');
    $('.ek-csapat.h').classList.toggle('us', E.thseHazai(m)); $('.ek-csapat.v').classList.toggle('us', !E.thseHazai(m));
    $('.ek-csapat.h b').textContent = m.hazai; $('.ek-csapat.v b').textContent = m.vendeg;
    $('.ek-szam .h').textContent = m.fazis === 'elott' ? '' : a.h; $('.ek-szam .v').textContent = m.fazis === 'elott' ? '' : a.v;
    $('.ek-szam i').textContent = m.fazis === 'elott' ? 'vs' : '–';
    $('.ek-allapot').textContent = E.elo(m) ? 'Élő' : m.fazis === 'vege' ? 'Vége' : 'Hamarosan'; $('.ek-allapot').classList.toggle('elo', E.elo(m));
    $('.ek-info').textContent = [m.fordulo ? m.fordulo + '. forduló' : m.cim, m.helyszin].filter(Boolean).join(' · ');
    $('.ek-golok .h').innerHTML = golLista('h'); $('.ek-golok .v').innerHTML = golLista('v');
    $('.r-h').textContent = m.hazai; $('.r-v').textContent = m.vendeg; $('.r-a').textContent = m.fazis === 'elott' ? 'vs' : a.h + '–' + a.v;
    var iv = E.idovonal(m).reverse();
    $('.ek-lista').innerHTML = iv.length ? iv.map(esemeny).join('') : '<li class="ek-nincs">A kezdő sípszó után itt jelennek meg az események.</li>';
    // csak az időközben érkezett sorok úsznak be
    if (ismert) $('.ek-lista').querySelectorAll('[data-id]').forEach(function (li) { if (!ismert[li.dataset.id]) li.classList.add('uj'); });
    ismert = {}; iv.forEach(function (e) { ismert[e.id] = 1; });
    kezdo(); stat(); ora(); szurkRajz();
  }
  function kezdo() {
    var b = $('.ek-kezdo'); b.hidden = !(m.kezdo || []).length; if (b.hidden) return;
    var ki = {}, be = {}, jel = {};
    E.rendez(m.esemenyek).forEach(function (e) {
      if (e.csapat !== 'thse') return;
      if (e.tipus === 'csere') { if (e.jatekos) ki[e.jatekos] = E.percSzoveg(e); if (e.jatekos2) be[e.jatekos2] = E.percSzoveg(e); }
      else if (e.jatekos && /^(gol|sarga|piros)$/.test(e.tipus)) jel[e.jatekos] = (jel[e.jatekos] || '') + '<i class="ei ' + e.tipus + '" title="' + E.CIMKE[e.tipus] + '"></i>';
    });
    var sor = function (n) { return '<li' + (ki[n] ? ' class="le"' : '') + '><span>' + esc(n) + '</span>' + (jel[n] || '') + (be[n] ? '<em class="be">' + be[n] + '</em>' : '') + (ki[n] ? '<em class="ki">' + ki[n] + '</em>' : '') + '</li>'; };
    b.innerHTML = '<h2>Kezdőcsapat</h2><ul>' + m.kezdo.map(sor).join('') + '</ul>' + ((m.cserepad || []).length ? '<h3>Cserepad</h3><ul>' + m.cserepad.map(sor).join('') + '</ul>' : '');
  }
  function stat() {
    var b = $('.ek-stat'), hz = E.thseHazai(m);
    var db = function (cs, t) { return m.esemenyek.filter(function (e) { return e.csapat === cs && t.indexOf(e.tipus) >= 0 && !(e.ongol && t.length > 1); }).length; };
    var s = [['Nagy helyzet', ['gol', 'ziccer', 'kapufa', 'tizenegyes']], ['Kapufa', ['kapufa']], ['Bravúros védés', ['vedes']], ['Sárga lap', ['sarga']], ['Piros lap', ['piros']], ['Csere', ['csere']]]
      .map(function (x) { var mi = db('thse', x[1]), ok = db('ellenfel', x[1]); return { n: x[0], h: hz ? mi : ok, v: hz ? ok : mi }; }).filter(function (x) { return x.h + x.v; });
    b.hidden = !s.length;
    b.innerHTML = '<h2>Számokban</h2>' + s.map(function (x) { return '<div class="es"><b>' + x.h + '</b><span>' + x.n + '</span><b>' + x.v + '</b><i style="--h:' + (x.h / (x.h + x.v) * 100).toFixed(0) + '%"' + (hz ? '' : ' class="f"') + '></i></div>'; }).join('');
  }
  function ora() {
    vissza(); if (!m || !$('.ek-ora')) return;
    var p = E.perc(m), t = E.oraSzoveg(m), f = m.felido_perc || 45;
    if (m.fazis === 'elott') t = m.kezdes ? 'Kezdés: ' + datum(new Date(m.kezdes)) : 'Hamarosan kezdünk';
    if ($('.ek-ora').textContent !== t) { $('.ek-ora').textContent = t; $('.r-o').textContent = E.oraSzoveg(m); }
    $('.ek-csik i').style.width = Math.min(100, p.perc / (2 * f) * 100) + '%';
    var a = E.allas(m), u = a.h + '–' + a.v;
    document.title = golCim > Date.now() ? 'GÓL! ' + u + ' ' + m.hazai + ' – ' + m.vendeg : (m.fazis === 'elott' ? '' : u + ' · ' + E.oraSzoveg(m) + ' · ') + m.hazai + ' – ' + m.vendeg;
  }

  /* ---------- Gól! ---------- */
  var golCim = 0;
  function ujGol(e) {
    var a = E.allas(m), mienk = e.csapat === 'thse';
    golCim = Date.now() + 15000;
    document.getElementById('elo-hang').textContent = 'Gól! ' + m.hazai + ' ' + a.h + '–' + a.v + ' ' + m.vendeg + (e.jatekos ? '. Gólszerző: ' + e.jatekos : '');
    if (hang) { if (mienk) sipok(); if (navigator.vibrate) navigator.vibrate(mienk ? [200, 80, 200, 80, 500] : [250]); }
    var sz = $('.ek-szam .' + E.oldal(m, e.csapat)); if (sz) { sz.classList.remove('valt'); void sz.offsetWidth; sz.classList.add('valt'); }
    if (!mienk) return;
    var d = document.createElement('div'), nyugi = matchMedia('(prefers-reduced-motion: reduce)').matches, konf = '';
    if (!nyugi) for (var i = 0; i < 46; i++) konf += '<s style="left:' + (Math.random() * 100).toFixed(1) + '%;--d:' + (Math.random() * .9).toFixed(2) + 's;--t:' + (2.2 + Math.random() * 1.8).toFixed(2) + 's;--x:' + (Math.random() * 24 - 12).toFixed(0) + 'vw;--r:' + (Math.random() * 1080 - 540).toFixed(0) + 'deg;--c:' + ['#f6c623', '#ffe57a', '#fff', '#e04a55'][i % 4] + '"></s>';
    d.className = 'elo-gol'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = '<div class="eg-hat"></div><div class="eg"><b>GÓL!</b><p>' + (nev(e.jatekos) || esc(E.MI)) + '</p><span>' + a.h + '–' + a.v + '</span></div>' + konf;
    d.onclick = function () { d.remove(); };
    document.body.appendChild(d); setTimeout(function () { d.classList.add('el'); setTimeout(function () { d.remove(); }, 500); }, 4600);
  }
  function sipok() {
    if (!audio) return;
    var t = audio.currentTime + .03;
    [[392, 0, .16], [392, .2, .12], [392, .36, .12], [523, .52, .3], [392, .86, .2], [523, 1.08, .75]].forEach(function (n) {
      [1, 1.26, 1.5].forEach(function (k, i) {
        var o = audio.createOscillator(), g = audio.createGain();
        o.type = i ? 'triangle' : 'sawtooth'; o.frequency.value = n[0] * k;
        g.gain.setValueAtTime(0, t + n[1]); g.gain.linearRampToValueAtTime(i ? .07 : .11, t + n[1] + .02); g.gain.exponentialRampToValueAtTime(.001, t + n[1] + n[2]);
        o.connect(g).connect(audio.destination); o.start(t + n[1]); o.stop(t + n[1] + n[2] + .02);
      });
    });
  }
  function hangValt() {
    hang = !hang; var b = $('[data-hang]'); b.setAttribute('aria-pressed', String(hang)); b.textContent = hang ? 'Gólhang bekapcsolva' : 'Gólhang';
    if (hang) { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) {} sipok(); }
    ebren();
  }
  /* Amíg a gólhang be van kapcsolva (vagy a tábla nézet fut), a képernyő nem alszik el */
  function ebren() {
    if (!navigator.wakeLock) return;
    if ((hang || tabla) && !document.hidden) navigator.wakeLock.request('screen').then(function (z) { zar = z; }).catch(function () {});
    else if (zar) { zar.release().catch(function () {}); zar = null; }
  }
  document.addEventListener('visibilitychange', function () { if (hang || tabla) ebren(); });

  function oszt() {
    var a = E.allas(m), u = new URL(E.link('elo.html' + (id ? '?m=' + id : '')), location.href).href, b = $('[data-oszt]');
    var sz = m.hazai + (m.fazis === 'elott' ? ' – ' : ' ' + a.h + '–' + a.v + ' ') + m.vendeg + (E.elo(m) ? ' (' + E.oraSzoveg(m) + '), kövesd élőben!' : '');
    if (navigator.share) { navigator.share({ title: 'THSE élő', text: sz, url: u }).catch(function () {}); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(sz + ' ' + u) : Promise.reject()).then(function () { b.textContent = 'Link másolva'; setTimeout(function () { b.textContent = 'Megosztás'; }, 2500); }, function () { prompt('Link:', u); });
  }

  /* ---------- Szurkolás ---------- */
  function szurkRajz() {
    var n = Math.max(szurk + sajat + kuldendo, 0); $('.ek-szurk-n').textContent = n.toLocaleString('hu-HU');
    $('.ek-szurk p').hidden = !n;
    $('.ek-szurk').hidden = m.fazis === 'vege' && E.most() - Date.parse(m.vege_ido) > 12 * 36e5;
  }
  function szurkol() {
    if (kuldendo + sajat >= 20) return;
    kuldendo++; szurkRajz();
    var b = $('[data-szurk]'), s = document.createElement('i'); s.textContent = ['Hajrá!', 'Harkány!', 'Gyerünk!', 'THSE!'][Math.floor(Math.random() * 4)]; s.style.left = 15 + Math.random() * 70 + '%';
    b.appendChild(s); setTimeout(function () { s.remove(); }, 1100);
  }
  setInterval(function () {
    if (!kuldendo || sajat || !m) return;
    sajat = kuldendo; kuldendo = 0;
    E.api.szurkol(m.id, sajat).then(function (n) { szurk = n; }).catch(function () {}).then(function () { sajat = 0; if (m) szurkRajz(); });
  }, 2000);

  /* ---------- Frissítés ---------- */
  function lekeres() {
    var p = id || m ? Promise.resolve(id || m.id) : E.api.most().then(function (l) {
      var x = l.filter(E.elo)[0] || l.filter(function (y) { return y.fazis === 'elott'; })[0] || l[0]; return x && x.id;
    });
    return p.then(function (azon) {
      if (!azon) { if (!$('.ek-ures-cim')) ures(); return; }
      return E.api.allapot(azon, m ? m.valtozat : 0).then(function (r) {
        szurk = r.szurkolas;
        if (!r.van) { id = null; m = null; ismert = null; ures(); return; }
        if (r.meccs) {
          var elozo = m ? m.esemenyek.map(function (e) { return e.id; }) : null;
          m = r.meccs;
          var gol = elozo && E.elo(m) ? m.esemenyek.filter(function (e) { return e.tipus === 'gol' && elozo.indexOf(e.id) < 0; }) : [];
          rajzol(); if (gol.length) ujGol(gol[gol.length - 1]);
        } else if (m) szurkRajz();
        // a lezárt meccs után fél nappal a következő látogatás már a következő meccset mutatja
      });
    }).then(function () { hibaJel(false); }, function (e) { hibaJel(true); throw e; });
  }
  function hibaJel(v) { kapcsolat = !v; var h = $('.ek-hiba'); if (h) h.hidden = !v; else if (v && !m) doboz.innerHTML = '<div class="ek-ures"><div class="wrap"><p class="ek-ures-cim">Nem sikerült betölteni a közvetítést</p><p>Újrapróbáljuk…</p></div></div>'; }
  function gyakorisag() {
    if (document.hidden && !hang) return 0;
    if (E.mod === 'demo') return 1500;
    if (!m) return 60000;
    return E.fut(m) ? 4000 : m.fazis === 'szunet' ? 10000 : m.fazis === 'elott' ? 20000 : 60000;
  }
  if (!E.api) { ures(); setInterval(vissza, 1000); return; }
  if (E.mod === 'demo') {
    var s = document.createElement('div'); s.className = 'elo-demosav'; s.innerHTML = 'Bemutató mód, kitalált meccsel. <a href="elo-admin.html?demo" target="_blank">Kezelőfelület megnyitása</a>';
    document.body.insertBefore(s, document.body.firstChild);
  }
  if (tabla) { ebren(); document.addEventListener('click', function () { if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {}); }); }
  figyelo = E.figyel(lekeres, gyakorisag); setInterval(ora, 1000);
})();
