/* Meccsközvetítés – kezelőfelület. Minden művelet azonnal látszik, és sorban megy fel; térerő nélkül megvárja a netet. */
(function () {
  'use strict';
  var E = window.ThseElo, api = E.api, esc = E.esc, fo = document.getElementById('fo'), lapEl = document.getElementById('lap'), MI = E.MI;
  var ELOTAG = E.mod === 'demo' ? 'elo-demo-' : 'elo-', KSOR = ELOTAG + 'sor', KAKT = ELOTAG + 'akt';
  var m = null, sor = E.tarol(KSOR) || [], kuld = false, varakozas = 0, valt = 0, adat = null, keret = [], figyelo = null, orak = null, zar = null, zarhato = null;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function iso(t) { return new Date(t || E.most()).toISOString(); }

  /* ---------- Értesítő sáv ---------- */
  var toastT;
  function toast(sz, gombok) {
    var t = $('#toast'); t.innerHTML = '<span>' + esc(sz) + '</span>';
    (gombok || []).forEach(function (g) { var b = document.createElement('button'); b.type = 'button'; b.textContent = g[0]; b.onclick = function () { t.classList.remove('on'); g[1](); }; t.appendChild(b); });
    t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, gombok ? 8000 : 3500);
  }

  /* ---------- Küldési sor ---------- */
  function halo() {
    var h = $('#halo'); if (!api || !api.belepve()) { h.textContent = ''; h.className = 'ea-halo'; return; }
    h.textContent = sor.length ? sor.length + ' küldésre vár' : navigator.onLine === false ? 'Nincs internet' : 'Minden elküldve';
    h.className = 'ea-halo' + (sor.length || navigator.onLine === false ? ' var' : '');
  }
  function muvelet(o) { valt++; sor.push(o); E.tarol(KSOR, sor); ment(); halo(); kuldes(); }
  function ment() { E.tarol(KAKT, m); }
  function kuldes() {
    if (kuld || !sor.length) return;
    kuld = true; var o = sor[0];
    api.muvelet(o).then(function () { sor.shift(); E.tarol(KSOR, sor); varakozas = 0; kuld = false; valt++; halo(); kuldes(); }, function (e) {
      kuld = false; halo();
      if (e.statusz === 401 || e.statusz === 403) { if (!api.belepve()) belepes('Lejárt a belépésed. Lépj be újra, a rögzített események megmaradtak és elküldjük őket.'); else toast('A szerver nem engedi az írást ezzel a fiókkal.'); return; }
      if (e.statusz >= 400 && e.statusz < 500 && e.statusz !== 408 && e.statusz !== 429) {
        sor.shift(); E.tarol(KSOR, sor); halo(); toast('Egy bejegyzést nem fogadott el a szerver: ' + E.hibaSzoveg(e)); if (m) m.valtozat = 0; kuldes(); return;
      }
      varakozas = Math.min((varakozas || 1500) * 1.7, 15000); setTimeout(kuldes, varakozas);
    });
  }
  window.addEventListener('online', function () { halo(); kuldes(); }); window.addEventListener('offline', halo);

  function modosit(d) { Object.assign(m, d); muvelet({ mit: 'modosit', id: m.id, adat: d }); }
  function esemenyMent(e) { m.esemenyek = m.esemenyek.filter(function (x) { return x.id !== e.id; }).concat([e]); muvelet({ mit: 'esemeny', adat: Object.assign({}, e, { meccs_id: m.id }) }); }
  function esemenyTorol(id) { m.esemenyek = m.esemenyek.filter(function (x) { return x.id !== id; }); muvelet({ mit: 'torol', id: id, meccs: m.id }); }

  /* ---------- Belépés ---------- */
  function belepes(uzenet) {
    allj(); zarLap(); $('#vissza').hidden = true;
    fo.innerHTML = '<h1>Belépés</h1>' + (uzenet ? '<p class="ea-note">' + esc(uzenet) + '</p>' : '') + (E.mod === 'demo' ? '<p class="ea-note">Bemutató mód: bármilyen e-mail-cím jó, a jelszó <b>demo</b>. Semmi nem kerül ki a weboldalra.</p>' : '') +
      '<form id="be"><label>E-mail-cím<input type="email" name="email" autocomplete="username" required></label><label>Jelszó<input type="password" name="jelszo" autocomplete="current-password" required></label><button class="eb arany teli">Belépés</button><p id="be-uz" class="halk" role="alert" style="margin-top:.8rem"></p></form>';
    $('#be').onsubmit = function (ev) {
      ev.preventDefault(); var f = ev.target, b = $('button', f); b.disabled = true; $('#be-uz').textContent = 'Belépés…';
      api.belep(f.email.value.trim(), f.jelszo.value).then(function () { halo(); kuldes(); var a = E.tarol(KAKT); if (sor.length && a) megnyit(a); else lista(); })
        .catch(function (e) { b.disabled = false; $('#be-uz').textContent = E.hibaSzoveg(e); });
    };
    halo();
  }

  /* ---------- Meccsek ---------- */
  function helyi(d, i) { var a = d.split('-'), t = (i || '14:00').split(':'); return new Date(+a[0], a[1] - 1, +a[2], +t[0], +t[1]); }
  function datum(x) { return x ? new Date(x).toLocaleString('hu-HU', { month: 'short', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' }) : 'Időpont nélkül'; }
  function lista() {
    allj(); m = null; E.tarol(KAKT, null); $('#vissza').hidden = true; halo();
    fo.innerHTML = '<h1>Melyik meccs?</h1><div id="mar"><p class="halk">Betöltés…</p></div><h2>Következő bajnokik</h2><div id="kov"></div><h2>Más mérkőzés</h2><div class="em-sor"><button type="button" class="eb" id="felk">Felkészülési meccs</button><button type="button" class="eb" id="proba">Próbameccs</button></div>' +
      '<p class="halk" style="margin-top:.6rem">A próbameccs nem látszik a weboldalon, csak a saját linkjén. Jó a felület kipróbálására.</p><p style="margin-top:2rem"><button type="button" class="eb" id="kilep">Kilépés</button></p>';
    $('#kilep').onclick = function () { if (sor.length) { toast('Várd meg, amíg minden bejegyzés elmegy.'); return; } api.kilep().then(function () { belepes(); }); };
    $('#felk').onclick = function () { ujLap(true); }; $('#proba').onclick = function () { letrehoz({ cim: 'Próbameccs', hazai: MI, vendeg: 'Próba FC', kezdes: iso(), lathato: false }); };
    api.meccsek().then(function (l) {
      if (m) return;
      $('#mar').innerHTML = l.length ? l.map(function (x, i) { return '<button type="button" class="eb ea-meccs" data-i="' + i + '"><span>' + esc(x.hazai + ' – ' + x.vendeg) + '<small>' + esc(x.fordulo ? x.fordulo + '. forduló' : x.cim) + ' · ' + datum(x.kezdes) + (x.lathato ? '' : ' · nem látszik') + '</small></span><em>' + (E.elo(x) ? E.oraSzoveg(x) : x.fazis === 'vege' ? 'Vége' : 'Megnyitás') + '</em></button>'; }).join('') : '<p class="halk">Még nem volt közvetített mérkőzés.</p>';
      $$('#mar button').forEach(function (b) { b.onclick = function () { nyit(l[+b.dataset.i].id); }; });
      kovetkezok(l);
    }).catch(function (e) { if (!api.belepve()) { belepes(E.hibaSzoveg(e)); return; } if (!m) $('#mar').innerHTML = '<p class="ea-note">' + esc(E.hibaSzoveg(e)) + '</p>'; kovetkezok([]); });
  }
  function kovetkezok(l) {
    adatok().then(function () {
      if (m || !$('#kov')) return;
      var k = (adat.merkozesek || []).filter(function (x) { return !x.eredmeny && !l.some(function (y) { return y.fordulo === x.fordulo && y.hazai === x.hazai; }); }).sort(function (a, b) { return a.datum.localeCompare(b.datum); }).slice(0, 3);
      $('#kov').innerHTML = k.map(function (x, i) { return '<button type="button" class="eb ea-meccs" data-i="' + i + '"><span>' + esc(x.hazai + ' – ' + x.vendeg) + '<small>' + x.fordulo + '. forduló · ' + datum(helyi(x.datum, x.ido)) + '</small></span><em>Előkészítés</em></button>'; }).join('') || '<p class="halk">Nincs hátralévő bajnoki.</p>';
      $$('#kov button').forEach(function (b) { b.onclick = function () { var x = k[+b.dataset.i]; letrehoz({ fordulo: x.fordulo, cim: adat.bajnoksag || '', hazai: x.hazai, vendeg: x.vendeg, kezdes: helyi(x.datum, x.ido).toISOString(), helyszin: x.helyszin || '', lathato: true }); }; });
    });
  }
  function adatok() {
    if (adat) return Promise.resolve(adat);
    return fetch('data/merkozesek.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (d) {
      var n = {}; (d.merkozesek || []).forEach(function (x) { (x.kezdo || []).concat((x.cserek || []).map(function (c) { return c.be; })).forEach(function (p) { n[p] = (n[p] || 0) + 1; }); });
      keret = Object.keys(n).sort(function (a, b) { return n[b] - n[a] || a.localeCompare(b, 'hu'); }); adat = d; return d;
    }).catch(function () { return adat || { merkozesek: [] }; });
  }
  function letrehoz(d) {
    var x = Object.assign({ id: E.uuid(), fordulo: null, cim: '', helyszin: '', fazis: 'elott', felido_perc: 45, kezdo: [], cserepad: [], f1_kezdet: null, f2_kezdet: null, vege_ido: null }, d);
    m = Object.assign({}, x, { esemenyek: [], valtozat: 0 }); muvelet({ mit: 'meccs', adat: x }); megnyit(m);
  }
  function ujLap(uj) {
    var d = uj ? { hazai: MI, vendeg: '', cim: 'Felkészülési mérkőzés', helyszin: 'Taktaharkány, sportpálya', kezdes: iso(), lathato: true, felido_perc: 45 } : m;
    var k = new Date(d.kezdes || Date.now()), pad = function (n) { return ('0' + n).slice(-2); };
    var ertek = k.getFullYear() + '-' + pad(k.getMonth() + 1) + '-' + pad(k.getDate()) + 'T' + pad(k.getHours()) + ':' + pad(k.getMinutes());
    var ell = E.thseHazai(d) ? d.vendeg : d.hazai;
    var f = lap('<div class="el-fej"><h2 id="lap-cim">' + (uj ? 'Felkészülési meccs' : 'Meccs adatai') + '</h2></div>' +
      '<label>Ellenfél<input name="ell" maxlength="60" required value="' + esc(ell) + '"></label><label class="ea-kapcs"><input type="checkbox" name="itthon"' + (E.thseHazai(d) ? ' checked' : '') + '>Hazai pályán játszunk</label>' +
      '<label>Megnevezés<input name="cim" maxlength="80" value="' + esc(d.cim) + '"></label><label>Helyszín<input name="hely" maxlength="100" value="' + esc(d.helyszin) + '"></label>' +
      '<div class="ea-ketto"><label>Kezdés<input type="datetime-local" name="kezd" value="' + ertek + '"></label><label>Félidő hossza (perc)<input type="number" name="fp" min="5" max="45" inputmode="numeric" value="' + d.felido_perc + '"></label></div>' +
      '<label class="ea-kapcs"><input type="checkbox" name="lat"' + (d.lathato ? ' checked' : '') + '>Látszik a weboldalon (24 órával a kezdés előttől)</label>' + alj('Mentés'));
    f.onsubmit = function (ev) {
      ev.preventDefault(); if (!f.reportValidity()) return;
      var e = f.ell.value.trim(), it = f.itthon.checked, x = { hazai: it ? MI : e, vendeg: it ? e : MI, cim: f.cim.value.trim(), helyszin: f.hely.value.trim(), lathato: f.lat.checked, felido_perc: Math.min(45, Math.max(5, +f.fp.value || 45)), kezdes: f.kezd.value ? new Date(f.kezd.value).toISOString() : null };
      zarLap(); if (uj) letrehoz(x); else { modosit(x); rajzol(); }
    };
  }
  function nyit(id) {
    fo.innerHTML = '<p class="halk">Betöltés…</p>';
    api.allapot(id, 0).then(function (r) { if (r.meccs) megnyit(r.meccs); else lista(); }).catch(function (e) { toast(E.hibaSzoveg(e)); lista(); });
  }

  /* ---------- Egy meccs kezelése ---------- */
  function megnyit(x) {
    allj(); m = x; ment(); $('#vissza').hidden = false; adatok().then(function () { if (m) rajzol(); }); rajzol(); ebren(); window.scrollTo(0, 0);
    orak = setInterval(ora, 1000);
    figyelo = E.figyel(function () {
      if (!m || sor.length || !lapEl.hidden) return;
      var v = valt, id = m.id;
      return api.allapot(id, m.valtozat).then(function (r) {
        if (!m || m.id !== id || v !== valt || sor.length || !lapEl.hidden) return; // közben itt történt valami: a következő körben frissül
        if (!r.van) { toast('Ezt a meccset közben törölték.'); lista(); return; }
        if (r.meccs) { m = r.meccs; ment(); rajzol(); }
      });
    }, function () { return document.hidden || !m ? 0 : 6000; });
  }
  function allj() { if (figyelo) figyelo.allj(); figyelo = null; clearInterval(orak); if (zar) { zar.release().catch(function () {}); zar = null; } }
  function ebren() { if (navigator.wakeLock && m && !document.hidden) navigator.wakeLock.request('screen').then(function (z) { zar = z; }).catch(function () {}); }
  document.addEventListener('visibilitychange', function () { ebren(); if (!document.hidden) kuldes(); });

  function leiras(e) {
    var cs = e.csapat === 'ellenfel' ? (E.thseHazai(m) ? m.vendeg : m.hazai) : '';
    if (e.tipus === 'csere') return [(e.jatekos2 || '?') + ' be, ' + (e.jatekos || '?') + ' le', ['Csere', cs].filter(Boolean).join(' · ')];
    if (e.tipus === 'komment') return [e.szoveg, 'Megjegyzés'];
    return [e.jatekos || (e.tipus === 'gol' ? 'Gólszerző megadása' : cs || E.CIMKE[e.tipus]), [E.CIMKE[e.tipus] + (e.ongol ? ' (öngól)' : '') + (e.bunteto ? ' (11-es)' : ''), cs, e.jatekos2 ? 'gólpassz: ' + e.jatekos2 : ''].filter(Boolean).join(' · ')];
  }
  function ora() { var o = $('.em-ora'); if (o && m) { var t = m.fazis === 'elott' ? datum(m.kezdes) : E.oraSzoveg(m); if (o.textContent !== t) o.textContent = t; } }
  function rajzol() {
    var a = E.allas(m), hz = E.thseHazai(m), ell = hz ? m.vendeg : m.hazai, jatek = E.elo(m);
    var fgomb = { elott: ['Kezdő sípszó', 'arany'], '1': ['Félidő', ''], szunet: ['Második félidő indítása', 'arany'], '2': ['Lefújás', 'piros'] }[m.fazis];
    var nyitva = $$('details', fo).map(function (d) { return d.open; });
    var gombok = jatek || m.fazis === 'vege' ?
      '<div class="em-gol"><button type="button" class="eb arany" data-uj="gol" data-cs="thse">GÓL<small>THSE</small></button><button type="button" class="eb" data-uj="gol" data-cs="ellenfel">Gól<small>' + esc(ell) + '</small></button></div>' +
      '<div class="em-tobbi"><button type="button" class="eb" data-uj="csere" data-cs="thse">Csere</button><button type="button" class="eb" data-uj="sarga" data-cs="thse"><i></i>Sárga</button><button type="button" class="eb" data-uj="piros" data-cs="thse"><i class="p"></i>Piros</button>' +
      '<button type="button" class="eb" data-uj="ziccer" data-cs="thse">Helyzet</button><button type="button" class="eb" data-uj="vedes" data-cs="thse">Védés</button><button type="button" class="eb" data-uj="komment">Szöveg</button></div>' : '';
    fo.innerHTML = '<section class="em-tabla"><div class="em-ora"></div><div class="em-allas"><span class="' + (hz ? 'us' : '') + '">' + esc(m.hazai) + '</span><b>' + a.h + '–' + a.v + '</b><span class="' + (hz ? '' : 'us') + '">' + esc(m.vendeg) + '</span></div>' +
        (jatek ? '<button type="button" class="em-igazit" data-oralap>Óra igazítása</button>' : '') +
        '<p class="em-lat">' + (m.lathato ? 'Látszik a weboldalon' : 'Nem látszik a weboldalon, csak a saját linkjén') + ' · <a href="' + esc(E.link('elo.html?m=' + m.id)) + '" target="_blank">Megnézem</a></p></section>' +
      (fgomb ? '<button type="button" class="eb teli ' + fgomb[1] + '" id="fazis">' + fgomb[0] + '</button>' : '') +
      (m.fazis === 'elott' || m.fazis === 'szunet' ? '<button type="button" class="eb teli" data-oralap style="margin-top:.6rem">' + (m.fazis === 'elott' ? 'Már elkezdődött, beállítom az órát' : 'Már megy a második félidő, beállítom az órát') + '</button>' : '') + gombok +
      '<div class="em-sor" style="margin-top:.8rem"><button type="button" class="eb" id="kezdo">Kezdőcsapat' + (m.kezdo.length ? ' (' + m.kezdo.length + ')' : '') + '</button><button type="button" class="eb" id="kepek">Kép Facebookra</button></div>' +
      '<h2>Események</h2>' + (m.fazis === 'elott' ? '<p class="halk">A kezdő sípszó után itt lesznek az események. Előtte add meg a kezdőcsapatot, és akkor a góloknál elég a névre koppintani.</p>' :
        '<ol class="em-lista">' + E.idovonal(m).reverse().map(function (e) {
          if (e.tipus === 'fazis') return '<li class="em-fazis">' + esc(e.szoveg) + (e.allas ? ' ' + e.allas : '') + '</li>';
          var l = leiras(e); return '<li><button type="button" data-szerk="' + e.id + '"><b>' + E.percSzoveg(e) + '</b><span>' + esc(l[0]) + '<small>' + esc(l[1]) + '</small></span><em>' + (e.allas || 'Javítás') + '</em></button></li>';
        }).join('') + '</ol>') +
      '<details><summary>Beállítások</summary><div>' + '<div class="em-sor"><button type="button" class="eb" id="adatlap">Meccs adatai</button>' + (m.fazis !== 'elott' ? '<button type="button" class="eb" id="vissza-f">Vissza: ' + { '1': 'még nem kezdődött el', szunet: 'tart az első félidő', '2': 'szünet', vege: 'még tart a meccs' }[m.fazis] + '</button>' : '') +
        '<a class="eb" target="_blank" href="' + esc(E.link('elo.html?m=' + m.id + '&tabla')) + '">Eredményjelző kivetítőre</a><button type="button" class="eb" id="szoveg">Összefoglaló másolása</button><button type="button" class="eb piros" id="mtorol">Meccs törlése</button></div></div></details>';
    $$('details', fo).forEach(function (d, i) { d.open = !!nyitva[i]; });
    ora();
    if (fgomb) $('#fazis').onclick = fazisLep;
    $$('[data-uj]').forEach(function (b) { b.onclick = function () { ujEsemeny(b.dataset.uj, b.dataset.cs || null); }; });
    $$('[data-szerk]').forEach(function (b) { b.onclick = function () { var e = m.esemenyek.filter(function (x) { return x.id === b.dataset.szerk; })[0]; if (e) { percNyitva = false; esemenyLap(Object.assign({}, e), false); } }; });
    $$('[data-oralap]').forEach(function (b) { b.onclick = function () { oraLap(m.fazis === 'elott' || m.fazis === '1' ? '1' : '2'); }; });
    $('#kezdo').onclick = kezdoLap; $('#kepek').onclick = function () { kepLap(); }; $('#adatlap').onclick = function () { ujLap(false); };
    if ($('#vissza-f')) $('#vissza-f').onclick = function () { modosit({ '1': { fazis: 'elott', f1_kezdet: null }, szunet: { fazis: '1' }, '2': { fazis: 'szunet', f2_kezdet: null }, vege: { fazis: '2', vege_ido: null } }[m.fazis]); rajzol(); };
    $('#szoveg').onclick = function () { masol(osszefoglalo()); };
    $('#mtorol').onclick = function () {
      kerdez('Törlöd ezt a meccset?', 'Az összes eseménye is törlődik, és nem állítható vissza.', 'Törlés', function () { var id = m.id; muvelet({ mit: 'meccstorol', id: id }); lista(); });
    };
  }
  function fazisLep() {
    if (m.fazis === 'elott') { modosit({ fazis: '1', f1_kezdet: iso() }); if (!m.kezdo.length) toast('Elindult! A kezdőcsapatot közben is megadhatod.'); }
    else if (m.fazis === '1') { var p = E.perc(m); var l = function () { modosit({ fazis: 'szunet' }); rajzol(); toast('Félidő', [['Kép készítése', function () { kepLap('felido'); }]]); }; if (p.perc < (m.felido_perc || 45)) { kerdez('Tényleg félidő van?', 'Még csak a ' + p.perc + '. percnél tart az óra.', 'Igen, félidő', l); return; } l(); return; }
    else if (m.fazis === 'szunet') modosit({ fazis: '2', f2_kezdet: iso() });
    else { var a = E.allas(m); kerdez('Vége a meccsnek?', m.hazai + ' ' + a.h + '–' + a.v + ' ' + m.vendeg + '. Ez lesz a végeredmény a weboldalon. Utána is javíthatsz.', 'Lefújás', function () { modosit({ fazis: 'vege', vege_ido: iso() }); rajzol(); kepLap('vege'); }); return; }
    rajzol();
  }
  $('#vissza').onclick = function () { zarLap(); lista(); };

  /* ---------- Óra beállítása visszamenőleg: hol tart most a meccs, vagy hánykor kezdődött a félidő ---------- */
  function oraLap(fazis) {
    var F = m.felido_perc || 45, ma = m.fazis === fazis ? E.perc(m) : null, alap = fazis === '2' ? F : 0;
    var tart = ma ? ma.perc + ma.plusz : alap + 1; // a félidő elejétől folyamatosan számolt perc (45+2 = 47)
    if (!ma && fazis === '1' && m.kezdes) { var k = Math.floor((E.most() - Date.parse(m.kezdes)) / 60000) + 1; if (k > 1 && k <= F) tart = k; }
    var regi = tart, pad = function (n) { return ('0' + n).slice(-2); };
    var kezdet = ma ? Date.parse(m[fazis === '1' ? 'f1_kezdet' : 'f2_kezdet']) : E.most() - (tart - alap - 1) * 60000;
    var oraIr = function (t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
    var esemeny = ma ? m.esemenyek.filter(function (e) { return fazis === '1' ? e.perc <= F : e.perc > F; }) : [];
    var f = lap('<div class="el-fej"><h2 id="lap-cim">Hol tart most a meccs?</h2></div><div class="chipek">' + [['1', '1. félidő'], ['szunet', 'Szünet'], ['2', '2. félidő']].map(function (x) { return '<button type="button" class="chip" data-hol="' + x[0] + '" aria-pressed="' + (x[0] === fazis) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      (fazis === 'szunet' ? '<p class="halk">A weboldalon félidő látszik, amíg el nem indítod a második félidőt.</p>' :
        '<div class="ea-ketto"><label>Hányadik perc megy?<input type="number" name="perc" inputmode="numeric" value="' + tart + '"></label><label>' + (fazis === '1' ? 'Mikor kezdődött?' : 'Mikor indult?') + '<input type="time" name="ido" value="' + oraIr(kezdet) + '"></label></div>' +
        '<p class="halk">Elég az egyiket megadni, a másik igazodik hozzá. Az óra innen megy tovább.</p>' +
        (esemeny.length ? '<label class="ea-kapcs"><input type="checkbox" name="tol" checked><span>Az ebben a félidőben eddig rögzített események percét is igazítsa hozzá (' + esemeny.length + ')</span></label>' : '')) + alj('Beállítás'));
    $$('[data-hol]', f).forEach(function (b) { b.onclick = function () { oraLap(b.dataset.hol); }; });
    if (f.perc) {
      f.perc.oninput = function () { tart = Math.floor(+f.perc.value) || 0; if (tart > alap) { kezdet = E.most() - (tart - alap - 1) * 60000; f.ido.value = oraIr(kezdet); } };
      f.ido.oninput = function () {
        if (!f.ido.value) return;
        var t = f.ido.value.split(':'), d = new Date(E.most()); d.setHours(+t[0], +t[1], 0, 0);
        kezdet = d.getTime(); tart = alap + Math.floor((E.most() - kezdet) / 60000) + 1; f.perc.value = tart > alap ? tart : '';
      };
    }
    f.onsubmit = function (ev) {
      ev.preventDefault(); var most = E.most(), d;
      if (fazis === 'szunet') d = { fazis: 'szunet', f1_kezdet: m.f1_kezdet || iso(most - (F + 1) * 60000), f2_kezdet: null };
      else {
        if (tart <= alap || kezdet > most) { toast(fazis === '1' ? 'A kezdés nem lehet a jövőben.' : 'A második félidő a ' + (F + 1) + '. perctől megy, és nem kezdődhet a jövőben.'); return; }
        if (tart > alap + F + 30) { toast('Így már ' + (tart - alap) + ' perce menne a félidő. Nézd meg a megadott időt.'); return; }
        if (tart === regi && ma) { zarLap(); return; }
        if (fazis === '1') d = { fazis: '1', f1_kezdet: iso(kezdet), f2_kezdet: null };
        else d = { fazis: '2', f2_kezdet: iso(kezdet), f1_kezdet: m.f1_kezdet && Date.parse(m.f1_kezdet) < kezdet ? m.f1_kezdet : iso(kezdet - (F + 15) * 60000) };
      }
      var tol = f.tol && f.tol.checked ? tart - regi : 0;
      modosit(d);
      if (tol) esemeny.forEach(function (e) { esemenyMent(Object.assign({}, e, percre(Math.max(alap + 1, e.perc + e.plusz + tol), alap + F))); });
      zarLap(); rajzol(); toast(fazis === 'szunet' ? 'Félidő' : 'Az óra beállítva: ' + E.oraSzoveg(m));
    };
  }
  function percre(p, hatar) { return p > hatar ? { perc: hatar, plusz: Math.min(30, p - hatar) } : { perc: p, plusz: 0 }; }

  /* ---------- Alulról nyíló lap ---------- */
  function alj(ok, masik) { return '<div class="el-alj"><button type="button" class="eb" data-zar>Mégse</button>' + (masik || '') + '<button class="eb arany">' + ok + '</button></div>'; }
  function lap(html) {
    if (lapEl.hidden) { zarhato = document.activeElement; $('#toast').classList.remove('on'); }
    var f = $('.ea-lap-test', lapEl), g = f.scrollTop, volt = !lapEl.hidden; f.onsubmit = null; f.innerHTML = html; lapEl.hidden = false; f.scrollTop = volt ? g : 0; document.body.style.overflow = 'hidden';
    if (!volt) { f.tabIndex = -1; f.focus({ preventScroll: true }); }
    return f;
  }
  function zarLap() { if (lapEl.hidden) return; lapEl.hidden = true; document.body.style.overflow = ''; if (zarhato && zarhato.isConnected) zarhato.focus({ preventScroll: true }); }
  lapEl.addEventListener('click', function (e) { if (e.target.closest('[data-zar]')) zarLap(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') zarLap(); });
  function kerdez(cim, sz, ok, f) { var l = lap('<div class="el-fej"><h2 id="lap-cim">' + esc(cim) + '</h2></div><p>' + esc(sz) + '</p>' + alj(esc(ok))); l.onsubmit = function (e) { e.preventDefault(); zarLap(); f(); }; }

  /* ---------- Események felvitele ---------- */
  var percNyitva = false; // látszik-e a kézi percmegadás
  function ujEsemeny(tipus, cs) {
    percNyitva = m.fazis === 'vege'; // a lefújás után csak utólagos bejegyzés lehet
    var p = E.perc(m); // a perc a gomb megnyomásakor rögzül, nem a mentéskor
    esemenyLap({ id: E.uuid(), tipus: tipus, csapat: cs, jatekos: '', jatekos2: '', perc: p.perc, plusz: p.plusz, ongol: false, bunteto: false, szoveg: '', ido: iso() }, true);
  }
  var KESZ = ['Szép támadás!', 'Nyomás alatt az ellenfél kapuja.', 'Sérülés miatt áll a játék.', 'Szögletet rúghatunk.', 'Szabadrúgás jó helyről.', 'Kiegyenlített a játék.'];
  function nevek(e, mezo, l, halvany) {
    var ki = l.slice(); if (e[mezo] && ki.indexOf(e[mezo]) < 0) ki.push(e[mezo]);
    return '<div class="chipek">' + ki.map(function (n) { return '<button type="button" class="chip' + (halvany && halvany.indexOf(n) >= 0 ? ' halv' : '') + '" data-mezo="' + mezo + '" data-nev="' + esc(n) + '" aria-pressed="' + (e[mezo] === n) + '">' + esc(n) + '</button>'; }).join('') + '<button type="button" class="chip" data-mas="' + mezo + '">Más név…</button></div>';
  }
  /* Kik voltak a pályán az esemény percében (utólagos bejegyzésnél a későbbi cserék nem számítanak) */
  function akkori(e) { return E.palyan(Object.assign({}, m, { esemenyek: m.esemenyek.filter(function (x) { return x.id !== e.id && x.perc * 100 + x.plusz <= e.perc * 100 + e.plusz; }) })); }
  function esemenyLap(e, uj) {
    var mi = e.csapat === 'thse', P = akkori(e), t = e.tipus;
    // korábbi esemény javításakor a teljes keret választható
    var palya = P.palya.length ? P.palya : keret, pad = P.pad.length ? P.pad : keret.filter(function (n) { return P.palya.indexOf(n) < 0; });
    if (!uj) palya = palya.concat(m.kezdo.filter(function (n) { return palya.indexOf(n) < 0; }));
    var helyzet = /^(ziccer|kapufa|vedes|tizenegyes)$/.test(t), h = '';
    var mezo = function (nev, cimke) { return '<label>' + cimke + '<input name="' + nev + '" maxlength="60" autocomplete="off" value="' + esc(e[nev] || '') + '"></label>'; };
    var valto = function (k, l) { return '<div class="chipek">' + l.map(function (x) { return '<button type="button" class="chip" data-all="' + k + '" data-ert="' + x[0] + '" aria-pressed="' + (String(e[k]) === String(x[0])) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>'; };
    var ell = E.thseHazai(m) ? m.vendeg : m.hazai;
    if (t !== 'komment') h += valto('csapat', [['thse', 'THSE'], ['ellenfel', ell]]);
    if (helyzet) h += valto('tipus', [['ziccer', 'Ziccer'], ['kapufa', 'Kapufa'], ['vedes', 'Nagy védés'], ['tizenegyes', 'Kihagyott 11-es']]);
    if (t === 'csere') h += mi ? '<p class="el-lab">Lejön</p>' + nevek(e, 'jatekos', palya) + '<p class="el-lab">Beáll</p>' + nevek(e, 'jatekos2', pad) : mezo('jatekos', 'Lejön (nem kötelező)') + mezo('jatekos2', 'Beáll (nem kötelező)');
    else if (t !== 'komment') {
      if (mi && !e.ongol) h += '<p class="el-lab">' + (t === 'gol' ? 'Gólszerző' : 'Játékos') + '</p>' + nevek(e, 'jatekos', t === 'gol' || helyzet ? palya : palya.concat(P.pad.filter(function (n) { return palya.indexOf(n) < 0; })), P.pad);
      else h += mezo('jatekos', t === 'gol' && e.ongol ? 'Ki volt az öngólos? (nem kötelező)' : 'Játékos neve (nem kötelező)');
      if (t === 'gol') {
        h += '<div class="chipek"><button type="button" class="chip" data-kapcs="bunteto" aria-pressed="' + e.bunteto + '">Tizenegyesből</button><button type="button" class="chip" data-kapcs="ongol" aria-pressed="' + e.ongol + '">Öngól</button></div>';
        if (mi && e.jatekos && !e.ongol && !e.bunteto) h += '<p class="el-lab">Gólpassz (nem kötelező)</p>' + nevek(e, 'jatekos2', palya.filter(function (n) { return n !== e.jatekos; }));
      }
    }
    if (t === 'komment') h += '<div class="chipek">' + KESZ.map(function (k) { return '<button type="button" class="chip" data-kesz="' + esc(k) + '">' + esc(k) + '</button>'; }).join('') + '</div>';
    h += '<label>' + (t === 'komment' ? 'Szöveg' : 'Megjegyzés (nem kötelező)') + '<textarea name="szoveg" maxlength="280" rows="2">' + esc(e.szoveg || '') + '</textarea></label>';
    var ok = !uj ? 'Mentés' : t === 'gol' && mi && !e.jatekos && !e.ongol ? 'Gól, a nevet később' : t === 'gol' ? 'Gól!' : 'Mehet';
    var f = lap('<div class="el-fej"><h2 id="lap-cim">' + (helyzet ? 'Helyzet' : t === 'komment' ? 'Szöveg' : E.CIMKE[t]) + '</h2><div class="el-perc"><button type="button" class="eb" data-p="-1" aria-label="Egy perccel korábban">−</button><output>' + E.percSzoveg(e) + '</output><button type="button" class="eb" data-p="1" aria-label="Egy perccel később">+</button></div></div>' +
      (percNyitva ? '<div class="ea-ketto"><label>Hányadik percben?<input type="number" name="ujperc" inputmode="numeric" value="' + e.perc + '"></label><label>Hosszabbítás (+ perc)<input type="number" name="ujplusz" inputmode="numeric" value="' + (e.plusz || '') + '" placeholder="0"></label></div>' :
        '<button type="button" class="eb teli el-korabban" data-korabban>' + (uj ? 'Korábban történt, beírom a percet' : 'Perc módosítása') + '</button>') + h +
      (!uj && t === 'gol' ? '<button type="button" class="eb teli" data-kep style="margin-bottom:.8rem">Gólkép Facebookra</button>' : '') + alj(ok, uj ? '' : '<button type="button" class="eb piros" data-torol>Törlés</button>'));
    var ujra = function () { esemenyLap(e, uj); };
    if ($('[data-korabban]', f)) $('[data-korabban]', f).onclick = function () { percNyitva = true; ujra(); f.ujperc.focus(); f.ujperc.select(); };
    if (f.ujperc) {
      f.ujperc.oninput = f.ujplusz.oninput = function () {
        var F = m.felido_perc || 45, p = Math.floor(+f.ujperc.value), x = Math.min(30, Math.max(0, Math.floor(+f.ujplusz.value) || 0));
        if (!(p >= 1 && p <= 2 * F)) return;
        e.perc = p; e.plusz = p === F || p === 2 * F ? x : 0; $('output', f).textContent = E.percSzoveg(e);
      };
      // ha a megadott percben mások voltak a pályán, a névsor is frissül (kis késéssel, hogy a közben megnyomott gomb is éljen)
      f.ujperc.onchange = f.ujplusz.onchange = function () { var mezo = f.ujperc; setTimeout(function () { if (mezo.isConnected && !lapEl.hidden && String(akkori(e).palya) !== String(P.palya)) ujra(); }, 250); };
    }
    $$('input:not([type=number]),textarea', f).forEach(function (i) { i.oninput = function () { e[i.name] = i.value; }; });
    $$('[data-mezo]', f).forEach(function (b) { b.onclick = function () { var k = b.dataset.mezo; e[k] = e[k] === b.dataset.nev ? '' : b.dataset.nev; if (k === 'jatekos' && e.jatekos2 === e.jatekos) e.jatekos2 = ''; ujra(); }; });
    $$('[data-mas]', f).forEach(function (b) { b.onclick = function () { var k = b.dataset.mas, d = document.createElement('label'); d.innerHTML = 'Név<input maxlength="60" autocomplete="off">'; b.replaceWith(d); var i = $('input', d); i.focus(); i.oninput = function () { e[k] = i.value; }; i.onchange = function () { e[k] = i.value.trim(); }; }; });
    $$('[data-all]', f).forEach(function (b) { b.onclick = function () { if (b.dataset.all === 'csapat' && e.csapat !== b.dataset.ert) e.jatekos = e.jatekos2 = ''; e[b.dataset.all] = b.dataset.ert; ujra(); }; });
    $$('[data-kapcs]', f).forEach(function (b) { b.onclick = function () { var k = b.dataset.kapcs; e[k] = !e[k]; if (e[k]) { e[k === 'ongol' ? 'bunteto' : 'ongol'] = false; e.jatekos2 = ''; } if (k === 'ongol') e.jatekos = ''; ujra(); }; });
    $$('[data-kesz]', f).forEach(function (b) { b.onclick = function () { e.szoveg = b.dataset.kesz; f.requestSubmit ? f.requestSubmit() : f.onsubmit({ preventDefault: function () {} }); }; });
    $$('[data-p]', f).forEach(function (b) { b.onclick = function () { leptet(e, +b.dataset.p); $('output', f).textContent = E.percSzoveg(e); if (f.ujperc) { f.ujperc.value = e.perc; f.ujplusz.value = e.plusz || ''; } }; });
    if ($('[data-kep]', f)) $('[data-kep]', f).onclick = function () { kepLap('gol', e); };
    if ($('[data-torol]', f)) $('[data-torol]', f).onclick = function () { var regi = m.esemenyek.filter(function (x) { return x.id === e.id; })[0]; esemenyTorol(e.id); zarLap(); rajzol(); toast('Törölve', [['Visszavonás', function () { esemenyMent(regi); rajzol(); }]]); };
    f.onsubmit = function (ev) {
      ev.preventDefault();
      if (f.ujperc) {
        var FP = m.felido_perc || 45, up = +f.ujperc.value, ux = +f.ujplusz.value || 0, mst = E.perc(m);
        if (!(up >= 1 && up <= 2 * FP)) { toast('A perc 1 és ' + 2 * FP + ' között lehet, a hosszabbítást külön add meg.'); return; }
        if (ux && up !== FP && up !== 2 * FP) { toast('Hosszabbítás csak a ' + FP + '. vagy a ' + 2 * FP + '. perchez adható.'); return; }
        if ((E.fut(m) && up * 100 + ux > mst.perc * 100 + mst.plusz) || (m.fazis === 'szunet' && up > FP)) { toast('Ez a perc még nem jött el. Ha az óra téves, előbb azt igazítsd meg.'); return; }
      }
      ['jatekos', 'jatekos2', 'szoveg'].forEach(function (k) { e[k] = (e[k] || '').trim() || null; });
      if (t === 'komment' && !e.szoveg) { toast('Írj be valamit, vagy koppints egy kész mondatra.'); return; }
      if (t === 'csere' && mi && !(e.jatekos && e.jatekos2)) { toast('Válaszd ki, ki jön le és ki áll be.'); return; }
      delete e.meccs_id; delete e.allas; delete e.oldal;
      var ujak = [e.id], volt = uj && t === 'sarga' && e.jatekos && m.esemenyek.some(function (x) { return x.tipus === 'sarga' && x.csapat === e.csapat && x.jatekos === e.jatekos; });
      esemenyMent(e);
      if (volt) { var p = Object.assign({}, e, { id: E.uuid(), tipus: 'piros', szoveg: 'Második sárga lap', ido: iso(Date.parse(e.ido) + 1000) }); ujak.push(p.id); esemenyMent(p); }
      zarLap(); rajzol(); if (!uj) { toast('Javítva'); return; }
      var g = [['Visszavonás', function () { ujak.forEach(esemenyTorol); rajzol(); }]];
      if (t === 'gol' && mi) g.push(['Gólkép', function () { kepLap('gol', e); }]);
      toast(volt ? 'Második sárga, piros lap' : t === 'gol' ? 'Gól rögzítve' : 'Rögzítve', g);
    };
  }
  function leptet(e, d) {
    var f = m.felido_perc || 45, hatar = e.perc === f || e.perc === 2 * f;
    if (d > 0) { if (hatar && (e.plusz || e.perc === 2 * f || m.fazis === '1' || m.fazis === 'szunet')) e.plusz = Math.min(30, e.plusz + 1); else e.perc++; }
    else if (e.plusz) e.plusz--; else e.perc = Math.max(1, e.perc - 1);
  }

  /* ---------- Kezdőcsapat ---------- */
  function kezdoLap() {
    var k = m.kezdo.slice(), p = m.cserepad.slice(), ful = 'k', uto = (adat && adat.merkozesek || []).filter(function (x) { return x.eredmeny && (x.kezdo || []).length; }).sort(function (a, b) { return b.datum.localeCompare(a.datum); })[0];
    (function rajz() {
      var nevsor = keret.concat(k, p).filter(function (n, i, a) { return a.indexOf(n) === i; });
      var f = lap('<div class="el-fej"><h2 id="lap-cim">Kezdőcsapat</h2></div><div class="ek-ful"><button type="button" class="eb" data-ful="k" aria-pressed="' + (ful === 'k') + '">Kezdő: ' + k.length + ' / 11</button><button type="button" class="eb" data-ful="p" aria-pressed="' + (ful === 'p') + '">Cserepad: ' + p.length + '</button></div>' +
        (uto && !k.length ? '<button type="button" class="eb teli" data-uto style="margin-bottom:.8rem">Legutóbbi kezdő betöltése (' + uto.fordulo + '. forduló)</button>' : '') +
        '<div class="chipek">' + nevsor.map(function (n) { var a = k.indexOf(n) >= 0, b = p.indexOf(n) >= 0; return '<button type="button" class="chip' + (b ? ' pad' : '') + '" data-n="' + esc(n) + '" aria-pressed="' + a + '">' + esc(n) + '</button>'; }).join('') + '</div>' +
        '<label>Új játékos neve<input name="uj" maxlength="60" autocomplete="off" enterkeyhint="done"></label>' + alj('Mentés'));
      var tesz = function (n) { var a = k.indexOf(n), b = p.indexOf(n), cel = ful === 'k' ? k : p, bent = (ful === 'k' ? a : b) >= 0; if (a >= 0) k.splice(a, 1); if (b >= 0) p.splice(b, 1); if (!bent) { if (ful === 'k' && k.length >= 11) { toast('Már megvan a 11 kezdő.'); if (b >= 0) p.push(n); } else cel.push(n); } };
      $$('[data-ful]', f).forEach(function (b) { b.onclick = function () { ful = b.dataset.ful; rajz(); }; });
      $$('[data-n]', f).forEach(function (b) { b.onclick = function () { tesz(b.dataset.n); if (k.length === 11 && ful === 'k' && !p.length) { ful = 'p'; toast('Megvan a 11 kezdő, jöhet a cserepad.'); } rajz(); }; });
      if ($('[data-uto]', f)) $('[data-uto]', f).onclick = function () { k = uto.kezdo.slice(0, 11); p = p.filter(function (n) { return k.indexOf(n) < 0; }); rajz(); };
      f.onsubmit = function (ev) {
        ev.preventDefault(); var n = f.uj.value.trim();
        if (n) { if (k.indexOf(n) < 0 && p.indexOf(n) < 0) tesz(n); if (keret.indexOf(n) < 0) keret.push(n); rajz(); return; }
        modosit({ kezdo: k, cserepad: p }); zarLap(); rajzol(); toast('Kezdőcsapat elmentve', k.length === 11 ? [['Kép készítése', function () { kepLap('kezdo'); }]] : null);
      };
    })();
  }

  /* ---------- Kép és szöveg a Facebookra ---------- */
  function kepLap(fajta, gol) {
    var golok = E.rendez(m.esemenyek).filter(function (e) { return e.tipus === 'gol' && e.csapat === 'thse'; });
    gol = gol || golok[golok.length - 1];
    var l = [['kezdo', 'Kezdőcsapat', m.kezdo.length], ['gol', 'Gól', gol], ['felido', 'Félidő', m.fazis === 'szunet'], ['vege', 'Végeredmény', m.fazis === 'vege']].filter(function (x) { return x[2]; });
    if (!l.length) { toast('Előbb add meg a kezdőcsapatot, vagy rögzíts egy gólt.'); return; }
    fajta = fajta || l[l.length - 1][0];
    var f = lap('<div class="el-fej"><h2 id="lap-cim">Kép Facebookra</h2></div><div class="chipek">' + l.map(function (x) { return '<button type="button" class="chip" data-f="' + x[0] + '" aria-pressed="' + (x[0] === fajta) + '">' + x[1] + '</button>'; }).join('') + '</div><img class="el-kep" alt="Előnézet" hidden><div class="el-alj"><button type="button" class="eb" data-zar>Bezárás</button><button class="eb arany" disabled>Megosztás</button></div>');
    $$('[data-f]', f).forEach(function (b) { b.onclick = function () { kepLap(b.dataset.f, gol); }; });
    window.ThseEloKep(m, fajta, gol).then(function (blob) {
      var i = $('.el-kep', f), g = $('.arany', f); if (!i || !blob || !i.isConnected) return;
      var file = new File([blob], 'thse-' + fajta + '.jpg', { type: 'image/jpeg' }), u = URL.createObjectURL(blob), tud = navigator.canShare && navigator.canShare({ files: [file] });
      i.src = u; i.hidden = false; g.disabled = false; if (!tud) g.textContent = 'Letöltés';
      f.onsubmit = function (e) {
        e.preventDefault();
        if (tud) { navigator.share({ files: [file] }).catch(function () {}); return; }
        var a = document.createElement('a'); a.href = u; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
      };
    });
  }
  function osszefoglalo() {
    var a = E.allas(m), g = { h: [], v: [] }, r = a.mi > a.ok ? 'Győzelem!' : a.mi < a.ok ? 'Vereség.' : 'Döntetlen.';
    E.rendez(m.esemenyek).forEach(function (e) { if (e.tipus === 'gol') g[E.oldal(m, e.csapat)].push((e.jatekos || 'gól') + (e.ongol ? ' (öngól)' : '') + ' ' + E.percSzoveg(e)); });
    var s = (m.fazis === 'vege' ? r + '\n' : '') + (m.fordulo ? m.fordulo + '. forduló: ' : '') + m.hazai + ' – ' + m.vendeg + ' ' + a.h + '–' + a.v + (m.fazis === 'vege' ? '' : ' (' + E.oraSzoveg(m) + ')') + '\n';
    if (g.h.length) s += m.hazai + ' gólszerzői: ' + g.h.join(', ') + '\n'; if (g.v.length) s += m.vendeg + ' gólszerzői: ' + g.v.join(', ') + '\n';
    if (m.kezdo.length) { s += 'THSE: ' + m.kezdo.join(', '); var c = m.esemenyek.filter(function (e) { return e.tipus === 'csere' && e.csapat === 'thse' && e.jatekos2; }); if (c.length) s += '. Csere: ' + E.rendez(c).map(function (e) { return e.jatekos2; }).join(', '); s += '\n'; }
    return s.trim();
  }
  function masol(t) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Vágólapra másolva, beillesztheted a posztba.'); }, function () { lap('<div class="el-fej"><h2 id="lap-cim">Összefoglaló</h2></div><textarea rows="9" readonly>' + esc(t) + '</textarea><div class="el-alj"><button type="button" class="eb arany" data-zar>Kész</button></div>'); }); }

  /* ---------- Indulás ---------- */
  if (!api) { fo.innerHTML = '<h1>Még nincs beállítva</h1><p>Az élő közvetítés adatbázisa még nincs összekötve a weboldallal.</p><p>A felület addig is kipróbálható kitalált meccsel:</p><a class="eb arany" href="elo-admin.html?demo">Kipróbálom</a>'; return; }
  halo();
  if (!api.belepve()) belepes();
  else { kuldes(); var akt = E.tarol(KAKT); if (akt && akt.id && (E.elo(akt) || sor.length)) megnyit(akt); else lista(); }
})();
