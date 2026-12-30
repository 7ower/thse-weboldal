/* Élő meccsközvetítés – közös réteg: adatkapcsolat (Supabase vagy bemutató mód), óra, állás */
(function () {
  'use strict';
  var CFG = window.ELO_CONFIG || {}, MI = 'Taktaharkányi SE';
  var params = new URLSearchParams(location.search);
  var beallitva = !!(CFG.url && CFG.kulcs), demo = params.has('demo');
  if (!beallitva) {
    try { if (demo) sessionStorage.setItem('elo-demo', '1'); demo = sessionStorage.getItem('elo-demo') === '1'; } catch (e) {}
  }
  var mod = demo ? 'demo' : (beallitva ? 'eles' : 'nincs');

  function link(href) { return mod !== 'demo' ? href : href + (href.indexOf('?') >= 0 ? '&' : '?') + 'demo'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    return Array.prototype.map.call(b, function (x, i) { return (i === 4 || i === 6 || i === 8 || i === 10 ? '-' : '') + (x + 256).toString(16).slice(1); }).join('');
  }
  function tarol(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} return null; }

  /* ---------- Szerveridő: a nézők telefonjának órája eltérhet ---------- */
  var elteres = 0;
  function most() { return Date.now() + elteres; }
  function szinkron(iso, kezdve) { var t = Date.parse(iso); if (t) elteres = t - (kezdve + Date.now()) / 2; }

  /* ---------- Meccsóra és állás ---------- */
  function fut(m) { return m.fazis === '1' || m.fazis === '2'; }
  function elo(m) { return fut(m) || m.fazis === 'szunet'; }
  function perc(m, t) {
    var f = m.felido_perc || 45, k = Date.parse(m.fazis === '1' ? m.f1_kezdet : m.f2_kezdet);
    if (m.fazis === 'elott') return { perc: 0, plusz: 0 };
    if (m.fazis === 'szunet') return { perc: f, plusz: 0 };
    if (m.fazis === 'vege') return { perc: 2 * f, plusz: 0 };
    var p = Math.max(1, Math.floor(((t || most()) - k) / 60000) + 1), hatar = f;
    if (m.fazis === '2') { p += f; hatar = 2 * f; }
    return p > hatar ? { perc: hatar, plusz: Math.min(p - hatar, 30) } : { perc: p, plusz: 0 };
  }
  function percSzoveg(e) { return e.perc + (e.plusz ? '+' + e.plusz : '') + "'"; }
  function oraSzoveg(m) {
    if (m.fazis === 'elott') return 'Hamarosan';
    if (m.fazis === 'szunet') return 'Félidő';
    if (m.fazis === 'vege') return 'Vége';
    return percSzoveg(perc(m));
  }
  function thseHazai(m) { return m.hazai === MI; }
  function oldal(m, csapat) { return (csapat === 'thse') === thseHazai(m) ? 'h' : 'v'; }
  function rendez(l) { return l.slice().sort(function (a, b) { return a.perc - b.perc || a.plusz - b.plusz || (Date.parse(a.ido) - Date.parse(b.ido)); }); }
  function allas(m, eddig) {
    var r = { h: 0, v: 0 };
    (m.esemenyek || []).forEach(function (e) { if (e.tipus === 'gol' && (!eddig || e.perc <= eddig)) r[oldal(m, e.csapat)]++; });
    r.mi = thseHazai(m) ? r.h : r.v; r.ok = thseHazai(m) ? r.v : r.h;
    return r;
  }
  /* Időrendi lista a fázisváltásokkal és a gólok utáni állással */
  function idovonal(m) {
    var f = m.felido_perc || 45, h = 0, v = 0, ki = [], sz = false;
    function szunet() { if (!sz && (m.fazis === 'szunet' || m.fazis === '2' || m.fazis === 'vege')) { sz = true; ki.push({ id: 'szunet', tipus: 'fazis', szoveg: 'Félidő', allas: h + '–' + v }); if (m.fazis !== 'szunet') ki.push({ id: 'f2', tipus: 'fazis', szoveg: 'Elkezdődött a második félidő' }); } }
    if (m.fazis !== 'elott') ki.push({ id: 'f1', tipus: 'fazis', szoveg: 'Elkezdődött a mérkőzés' });
    rendez(m.esemenyek || []).forEach(function (e) {
      if (e.perc > f) szunet();
      var x = Object.assign({}, e, { oldal: e.csapat ? oldal(m, e.csapat) : '' });
      if (e.tipus === 'gol') { if (x.oldal === 'h') h++; else v++; x.allas = h + '–' + v; }
      ki.push(x);
    });
    szunet();
    if (m.fazis === 'vege') ki.push({ id: 'vege', tipus: 'fazis', szoveg: 'Vége a mérkőzésnek', allas: h + '–' + v });
    return ki;
  }
  function palyan(m) {
    var p = (m.kezdo || []).slice(), pad = (m.cserepad || []).slice();
    rendez(m.esemenyek || []).forEach(function (e) {
      if (e.csapat !== 'thse') return;
      if (e.tipus === 'csere') {
        p = p.filter(function (x) { return x !== e.jatekos; }); pad = pad.filter(function (x) { return x !== e.jatekos2; });
        if (e.jatekos2 && p.indexOf(e.jatekos2) < 0) p.push(e.jatekos2);
      }
      if (e.tipus === 'piros') p = p.filter(function (x) { return x !== e.jatekos; });
    });
    return { palya: p, pad: pad };
  }
  /* A data/merkozesek.json formátuma: a lefújás után a Mérkőzések oldal is ebből mutatja az eredményt a hivatalos adatig */
  function jsonba(m, alap) {
    var a = allas(m), f = allas(m, m.felido_perc || 45), g = [], l = [], c = [];
    rendez(m.esemenyek || []).forEach(function (e) {
      if (e.tipus === 'gol') g.push({ perc: e.perc, jatekos: e.jatekos || 'Gól', csapat: e.csapat, ongol: e.ongol || undefined });
      if (e.tipus === 'sarga' || e.tipus === 'piros') l.push({ perc: e.perc, lap: e.tipus, jatekos: e.jatekos || '', csapat: e.csapat });
      if (e.tipus === 'csere' && e.csapat === 'thse') c.push({ perc: e.perc, ki: e.jatekos || '', be: e.jatekos2 || '' });
    });
    return Object.assign({}, alap, { eredmeny: a.h + '-' + a.v, felido: f.h + '-' + f.v, golok: g, lapok: l, kezdo: m.kezdo || [], cserek: c, elobol: true });
  }

  /* ---------- Hibák ---------- */
  function Hiba(msg, statusz) { var e = new Error(msg); e.statusz = statusz; return e; }
  function hibaSzoveg(e) {
    var m = (e && e.message) || String(e);
    if (e && !e.statusz && e.name !== 'Error') return 'Nincs internetkapcsolat, vagy a szerver nem érhető el.';
    if (/invalid.*credentials/i.test(m)) return 'Hibás e-mail-cím vagy jelszó.';
    return m;
  }

  /* ---------- Éles háttér ---------- */
  function eles() {
    var ALAP = CFG.url.replace(/\/$/, ''), KULCS = 'elo-auth', frissul = null;
    function keres(ut, opt, jelszoval) {
      return keres1(ut, opt, jelszoval).catch(function (e) {
        var s = tarol(KULCS); if (!jelszoval || e.statusz !== 401 || !s) throw e;
        s.lejar = 0; tarol(KULCS, s); return keres1(ut, opt, true); // a szerver szerint lejárt: egyszer megújítjuk
      });
    }
    function keres1(ut, opt, jelszoval) {
      opt = opt || {};
      var h = Object.assign({ apikey: CFG.kulcs }, opt.body ? { 'Content-Type': 'application/json' } : {}, opt.headers || {});
      var p = jelszoval ? token() : Promise.resolve(null);
      return p.then(function (t) {
        if (t) h.Authorization = 'Bearer ' + t;
        var vezerlo = window.AbortController ? new AbortController() : null, ora = vezerlo && setTimeout(function () { vezerlo.abort(); }, 12000);
        return fetch(ALAP + ut, { method: opt.method || 'GET', headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined, signal: vezerlo ? vezerlo.signal : undefined, cache: 'no-store' })
          .then(function (r) {
            return r.text().then(function (s) {
              var j = null; try { j = s ? JSON.parse(s) : null; } catch (e) {}
              if (!r.ok) throw Hiba((j && (j.message || j.msg || j.error_description || j.error_code)) || 'Szerverhiba (' + r.status + ')', r.status);
              return j;
            });
          }).finally(function () { clearTimeout(ora); });
      });
    }
    function rpc(nev, adat, j) { return keres('/rest/v1/rpc/' + nev, { method: 'POST', body: adat || {} }, j); }
    function ment(s) { tarol(KULCS, { t: s.access_token, r: s.refresh_token, lejar: Date.now() + (s.expires_in || 3600) * 1000 }); return s.access_token; }
    function token() {
      var s = tarol(KULCS);
      if (!s) return Promise.reject(Hiba('Lépj be újra.', 401));
      if (s.lejar - Date.now() > 60000) return Promise.resolve(s.t);
      if (!frissul) {
        frissul = keres('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.r } }).then(ment)
          .catch(function (e) {
            if (!(e.statusz >= 400 && e.statusz < 500 && e.statusz !== 429)) throw e;
            var uj = tarol(KULCS); if (uj && uj.r !== s.r) return uj.t; // másik lap már megújította
            tarol(KULCS, null); throw Hiba('Lejárt a belépésed, lépj be újra.', 401);
          }).finally(function () { frissul = null; });
      }
      return frissul;
    }
    function idovel(p) { var k = Date.now(); return p.then(function (r) { if (r && r.most) szinkron(r.most, k); return r; }); }
    var UPSERT = { Prefer: 'resolution=merge-duplicates,return=minimal' };
    return {
      most: function () { return idovel(rpc('elo_most')).then(function (r) { return r.meccsek; }); },
      allapot: function (id, v) { return idovel(rpc('elo_allapot', { p_id: id, p_valtozat: v || 0 })); },
      szurkol: function (id, n) { return rpc('elo_szurkol', { p_id: id, p_db: n }); },
      belep: function (email, jelszo) {
        return keres('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: email, password: jelszo } }).then(ment)
          .then(function () { return rpc('elo_kozvetito_e', {}, true); })
          .then(function (ok) { if (!ok) { tarol(KULCS, null); throw Hiba('Ehhez a fiókhoz nincs közvetítői jog.', 403); } });
      },
      belepve: function () { return !!tarol(KULCS); },
      kilep: function () { var p = keres('/auth/v1/logout?scope=local', { method: 'POST' }, true).catch(function () {}); return p.then(function () { tarol(KULCS, null); }); },
      meccsek: function () { return keres('/rest/v1/elo_meccsek?select=*&order=letrehozva.desc&limit=12', {}, true); },
      /* Írási műveletek: mind többször is elküldhető ugyanazzal az eredménnyel (a sorban állás miatt) */
      muvelet: function (o) {
        if (o.mit === 'meccs') return keres('/rest/v1/elo_meccsek', { method: 'POST', headers: UPSERT, body: o.adat }, true);
        if (o.mit === 'modosit') return keres('/rest/v1/elo_meccsek?id=eq.' + o.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: o.adat }, true);
        if (o.mit === 'esemeny') return keres('/rest/v1/elo_esemenyek', { method: 'POST', headers: UPSERT, body: o.adat }, true);
        if (o.mit === 'torol') return keres('/rest/v1/elo_esemenyek?id=eq.' + o.id, { method: 'DELETE' }, true);
        if (o.mit === 'meccstorol') return keres('/rest/v1/elo_meccsek?id=eq.' + o.id, { method: 'DELETE' }, true);
      }
    };
  }

  /* ---------- Bemutató mód: minden csak ebben a böngészőben él (több lap között is) ---------- */
  function bemutato() {
    var K = 'elo-demo-adat';
    function minta() {
      var t = Date.now(), id = uuid(), p = function (n) { return new Date(t - n * 60000).toISOString(); };
      var e = function (tipus, csapat, perc, j, j2, x) { return Object.assign({ id: uuid(), tipus: tipus, csapat: csapat, jatekos: j || null, jatekos2: j2 || null, perc: perc, plusz: 0, ongol: false, bunteto: false, szoveg: null, ido: p(80 - perc) }, x); };
      return { meccsek: [{
        id: id, fordulo: null, cim: 'Bemutató mérkőzés', hazai: MI, vendeg: 'Minta FC', kezdes: p(80), helyszin: 'Taktaharkány, sportpálya', lathato: true,
        fazis: '2', f1_kezdet: p(80), f2_kezdet: p(17), vege_ido: null, felido_perc: 45, valtozat: 1,
        kezdo: ['Lechner István', 'Márton József', 'Radics Róbert', 'Nyírcsák Máté', 'Horváth Brendon', 'Németh Mihály István', 'Balázs György', 'Szabó István Krisztián', 'Zvekán Tamás', 'Bokor József', 'Kádár Levente'],
        cserepad: ['Szűcs Péter', 'Tóth László', 'Demeter Márk', 'Mátyus Dávid Bendegúz', 'Rontó Krisztián'],
        esemenyek: [
          e('komment', null, 1, null, null, { szoveg: 'Szép számú közönség a Sport utcában, kezdődik a meccs!' }),
          e('ziccer', 'thse', 11, 'Kádár Levente', null, { szoveg: 'Centikkel ment mellé.' }),
          e('gol', 'thse', 23, 'Szabó István Krisztián', 'Bokor József', { szoveg: 'Szép egyéni akció végén a bal alsóba.' }),
          e('sarga', 'ellenfel', 31, 'Minta Játékos'),
          e('gol', 'ellenfel', 45, 'Teszt Elek', null, { plusz: 1, bunteto: true }),
          e('csere', 'thse', 53, 'Balázs György', 'Szűcs Péter'),
          e('kapufa', 'thse', 58, 'Zvekán Tamás')]
      }], szurkolas: {} };
    }
    function olvas() { var a = tarol(K); if (!a) { a = minta(); tarol(K, a); } return a; }
    function ir(f) { var a = olvas(); f(a); tarol(K, a); return Promise.resolve(); }
    function keres(a, id) { return a.meccsek.filter(function (m) { return m.id === id; })[0]; }
    function uj(m) { m.valtozat = (m.valtozat || 0) + 1; }
    return {
      ujra: function () { tarol(K, minta()); },
      most: function () { return Promise.resolve(olvas().meccsek.filter(function (m) { return m.lathato; }).sort(function (a, b) { return Date.parse(b.f1_kezdet || b.kezdes) - Date.parse(a.f1_kezdet || a.kezdes); })); },
      allapot: function (id, v) { var a = olvas(), m = keres(a, id); return Promise.resolve({ van: !!m, szurkolas: a.szurkolas[id] || 0, meccs: m && m.valtozat !== v ? m : null }); },
      szurkol: function (id, n) { var r; return ir(function (a) { r = a.szurkolas[id] = (a.szurkolas[id] || 0) + n; }).then(function () { return r; }); },
      belep: function (e, j) { if (j !== 'demo') return Promise.reject(Hiba('Bemutató módban a jelszó: demo', 400)); try { sessionStorage.setItem('elo-demo-be', '1'); } catch (x) {} return Promise.resolve(); },
      belepve: function () { try { return sessionStorage.getItem('elo-demo-be') === '1'; } catch (x) { return false; } },
      kilep: function () { try { sessionStorage.removeItem('elo-demo-be'); } catch (x) {} return Promise.resolve(); },
      meccsek: function () { return Promise.resolve(olvas().meccsek.slice().reverse()); },
      muvelet: function (o) {
        return ir(function (a) {
          var m = keres(a, o.id || o.adat.id) || (o.meccs && keres(a, o.meccs));
          if (o.mit === 'meccs') { if (m) Object.assign(m, o.adat); else { m = Object.assign({ esemenyek: [], kezdo: [], cserepad: [], fazis: 'elott', felido_perc: 45 }, o.adat); a.meccsek.push(m); } uj(m); }
          if (o.mit === 'modosit' && m) { Object.assign(m, o.adat); uj(m); }
          if (o.mit === 'esemeny') { m = keres(a, o.adat.meccs_id); if (m) { m.esemenyek = m.esemenyek.filter(function (e) { return e.id !== o.adat.id; }).concat([o.adat]); uj(m); } }
          if (o.mit === 'torol' && m) { m.esemenyek = m.esemenyek.filter(function (e) { return e.id !== o.id; }); uj(m); }
          if (o.mit === 'meccstorol') a.meccsek = a.meccsek.filter(function (x) { return x.id !== o.id; });
        });
      }
    };
  }

  /* ---------- Ismételt lekérdezés: csak látható lapon, hiba esetén ritkábban ---------- */
  function figyel(lekeres, gyakorisag) {
    var ora = null, hibak = 0, all = false, fut = false;
    function kor() {
      clearTimeout(ora); if (all || fut) return;
      fut = true;
      Promise.resolve().then(lekeres).then(function () { hibak = 0; }, function () { hibak++; }).then(function () {
        fut = false; if (all) return;
        var gy = gyakorisag(); if (gy) ora = setTimeout(kor, gy * Math.min(1 + hibak, 5));
      });
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) kor(); });
    window.addEventListener('online', kor);
    if (mod === 'demo') window.addEventListener('storage', kor);
    kor();
    return { azonnal: kor, allj: function () { all = true; clearTimeout(ora); } };
  }

  var CIMKE = { gol: 'Gól', sarga: 'Sárga lap', piros: 'Piros lap', csere: 'Csere', ziccer: 'Nagy helyzet', kapufa: 'Kapufa', vedes: 'Bravúros védés', tizenegyes: 'Kihagyott tizenegyes', komment: 'Megjegyzés' };

  window.ThseElo = {
    mod: mod, MI: MI, api: mod === 'eles' ? eles() : mod === 'demo' ? bemutato() : null, CIMKE: CIMKE,
    link: link, esc: esc, uuid: uuid, tarol: tarol, most: most, fut: fut, elo: elo, perc: perc, percSzoveg: percSzoveg, oraSzoveg: oraSzoveg,
    thseHazai: thseHazai, oldal: oldal, allas: allas, idovonal: idovonal, rendez: rendez, palyan: palyan, jsonba: jsonba, hibaSzoveg: hibaSzoveg, figyel: figyel
  };
})();
