/* Fotófal – közös réteg (Supabase vagy bemutató mód) */
(function () {
  'use strict';

  var CFG = window.FOTOFAL_CONFIG || {};
  var BUCKET = 'fotok';
  var OSZLOPOK = 'id,nev,felirat,statusz,szelesseg,magassag,kedvelesek,letrehozva';

  // ---------- Mód ----------
  var params = new URLSearchParams(location.search);
  var demo = false;
  try {
    if (params.has('demo')) sessionStorage.setItem('fotofal-demo', '1');
    demo = sessionStorage.getItem('fotofal-demo') === '1';
  } catch (e) { demo = params.has('demo'); }
  var beallitva = !!(CFG.url && CFG.kulcs);
  if (beallitva && !params.has('demo')) demo = false;
  var mod = demo ? 'demo' : (beallitva ? 'eles' : 'nincs');

  function link(href) {
    if (mod !== 'demo') return href;
    return href + (href.indexOf('?') >= 0 ? '&' : '?') + 'demo';
  }

  // ---------- Segédek ----------
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = new Uint8Array(16); crypto.getRandomValues(b);
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function ido(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    var most = Date.now(), diff = (most - d.getTime()) / 1000;
    if (diff < 60) return 'épp most';
    if (diff < 3600) return Math.floor(diff / 60) + ' perce';
    if (diff < 6 * 3600) return Math.floor(diff / 3600) + ' órája';
    return d.toLocaleString('hu-HU', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function hiba(e) {
    var m = (e && (e.message || e.error_description || e.error)) || String(e || 'Ismeretlen hiba');
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Nincs internetkapcsolat, vagy a szerver nem érhető el. Próbáld újra!';
    if (/exceeded the maximum allowed size|Payload too large/i.test(m)) return 'A kép túl nagy.';
    if (/row-level security|violates|Unauthorized|permission/i.test(m)) return 'A feltöltés most nem engedélyezett (lehet, hogy szünetel).';
    if (/Invalid login credentials/i.test(m)) return 'Hibás e-mail-cím vagy jelszó.';
    return m;
  }

  function eszkozId() {
    var k = 'thse-eszkoz', v = null;
    try { v = localStorage.getItem(k); if (!v) { v = uuid(); localStorage.setItem(k, v); } } catch (e) { v = v || uuid(); }
    return v;
  }
  function katRendez(l) {
    return l.map(function (k) {
      var j = (k.szavazas_jeloltek || k.jeloltek || []).slice().sort(function (a, b) { return (a.sorrend - b.sorrend) || (a.id - b.id); });
      return { id: k.id, cim: k.cim, allapot: k.allapot, sorrend: k.sorrend, modositva: k.modositva, jeloltek: j };
    }).sort(function (a, b) { return (a.sorrend - b.sorrend) || (a.id - b.id); });
  }

  // ---------- Képfeldolgozás (átméretezés, EXIF/GPS eltávolítása) ----------
  function kepBetolt(file) {
    return new Promise(function (ok, nem) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { ok({ img: img, url: url }); };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        nem(new Error('Ezt a képet nem tudjuk megnyitni' + (/heic|heif/i.test(file.type + file.name) ? ' (HEIC formátum). iPhone-on: Beállítások → Kamera → Formátumok → „Legkompatibilisebb”, vagy válaszd ki a Fotók appból.' : '.')));
      };
      img.src = url;
    });
  }
  function rajzol(img, max, minoseg) {
    var w = img.naturalWidth, h = img.naturalHeight;
    var k = Math.min(1, max / Math.max(w, h));
    var cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
    var c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cw, ch);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, cw, ch);
    return new Promise(function (ok, nem) {
      c.toBlob(function (b) { b ? ok({ blob: b, w: cw, h: ch }) : nem(new Error('A kép feldolgozása nem sikerült.')); }, 'image/jpeg', minoseg);
    });
  }
  function feldolgoz(file) {
    return kepBetolt(file).then(function (r) {
      return rajzol(r.img, 2048, 0.85).then(function (nagy) {
        var lepes = nagy.blob.size > 4.5 * 1024 * 1024 ? rajzol(r.img, 1600, 0.8) : Promise.resolve(nagy);
        return lepes.then(function (nagy2) {
          return rajzol(r.img, 560, 0.74).then(function (kicsi) {
            URL.revokeObjectURL(r.url);
            return { nagy: nagy2.blob, kicsi: kicsi.blob, w: nagy2.w, h: nagy2.h };
          });
        });
      });
    });
  }
  function blobDataUrl(blob) {
    return new Promise(function (ok) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.readAsDataURL(blob); });
  }

  // ---------- Éles háttér: Supabase ----------
  function eles() {
    var sb = window.supabase.createClient(CFG.url, CFG.kulcs, {
      auth: { persistSession: true, storageKey: 'fotofal-auth', autoRefreshToken: true }
    });
    var alap = CFG.url.replace(/\/$/, '') + '/storage/v1/object/public/' + BUCKET + '/';
    function chk(r) { if (r.error) throw r.error; return r.data; }

    return {
      kepUrl: function (f) { return alap + f.id + '.jpg'; },
      kicsiUrl: function (f) { return alap + 'kicsi/' + f.id + '.jpg'; },
      allapot: function () { return sb.rpc('foto_allapot').then(chk); },
      lista: function (opts) {
        opts = opts || {};
        var osszes = [];
        function lap(tol) {
          var q = sb.from('fotok').select(OSZLOPOK).order('letrehozva', { ascending: false }).range(tol, tol + 999);
          if (!opts.admin) q = q.eq('statusz', 'lathato');
          if (opts.utana) q = q.gt('letrehozva', opts.utana);
          return q.then(chk).then(function (d) {
            osszes = osszes.concat(d);
            return d.length === 1000 ? lap(tol + 1000) : osszes;
          });
        }
        return lap(0);
      },
      feltolt: function (adat, meta) {
        var id = uuid();
        var opt = { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false };
        return sb.storage.from(BUCKET).upload('kicsi/' + id + '.jpg', adat.kicsi, opt).then(chk)
          .then(function () { return sb.storage.from(BUCKET).upload(id + '.jpg', adat.nagy, opt).then(chk); })
          .then(function () {
            return sb.rpc('foto_bekuldes', {
              p_id: id, p_nev: meta.nev || '', p_felirat: meta.felirat || '', p_kod: meta.kod || '',
              p_szelesseg: adat.w, p_magassag: adat.h
            }).then(chk);
          });
      },
      kedvel: function (id, delta) { return sb.rpc('foto_kedveles', { p_id: id, p_delta: delta }).then(chk); },
      // --- admin ---
      belep: function (email, jelszo) {
        return sb.auth.signInWithPassword({ email: email, password: jelszo }).then(chk)
          .then(function () { return sb.rpc('foto_admin_e').then(chk); })
          .then(function (admin) {
            if (!admin) return sb.auth.signOut().then(function () { throw new Error('Ehhez a fiókhoz nincs moderátori jog.'); });
            return true;
          });
      },
      kilep: function () { return sb.auth.signOut(); },
      adminE: function () {
        return sb.auth.getSession().then(function (r) {
          if (!r.data || !r.data.session) return false;
          return sb.rpc('foto_admin_e').then(chk);
        });
      },
      statusz: function (id, s) { return sb.from('fotok').update({ statusz: s }).eq('id', id).select('id').then(chk); },
      torol: function (id) {
        return sb.storage.from(BUCKET).remove([id + '.jpg', 'kicsi/' + id + '.jpg']).then(chk)
          .then(function () { return sb.from('fotok').delete().eq('id', id).then(chk); });
      },
      beallitasok: function () { return sb.from('foto_beallitasok').select('*').eq('id', 1).single().then(chk); },
      // --- szavazás ---
      kategoriak: function () {
        return sb.from('szavazas_kategoriak').select('id,cim,allapot,sorrend,modositva,szavazas_jeloltek(id,nev,sorrend)').then(chk).then(katRendez);
      },
      szavaz: function (kat, jel, kod) { return sb.rpc('szavaz', { p_kategoria: kat, p_jelolt: jel, p_eszkoz: eszkozId(), p_kod: kod || '' }).then(chk); },
      sajatSzavazatok: function () {
        return sb.rpc('szav_sajat', { p_eszkoz: eszkozId() }).then(chk).then(function (l) { var m = {}; (l || []).forEach(function (x) { m[x.kategoria_id] = x.jelolt_id; }); return m; });
      },
      eredmeny: function (kat) { return sb.rpc('szav_eredmeny', { p_kategoria: kat }).then(chk); },
      katMentes: function (k) {
        var adat = {}; ['cim', 'sorrend', 'allapot'].forEach(function (x) { if (k[x] !== undefined) adat[x] = k[x]; });
        var q = k.id ? sb.from('szavazas_kategoriak').update(adat).eq('id', k.id) : sb.from('szavazas_kategoriak').insert(adat);
        return q.select('id').then(chk);
      },
      katTorles: function (id) { return sb.from('szavazas_kategoriak').delete().eq('id', id).then(chk); },
      jeloltUj: function (kat, nev, sorrend) { return sb.from('szavazas_jeloltek').insert({ kategoria_id: kat, nev: nev, sorrend: sorrend || 0 }).select('id').then(chk); },
      jeloltTorles: function (id) { return sb.from('szavazas_jeloltek').delete().eq('id', id).then(chk); },
      beallitasMentes: function (b) {
        return sb.from('foto_beallitasok').update({
          feltoltes_nyitva: !!b.feltoltes_nyitva, elozetes_jovahagyas: !!b.elozetes_jovahagyas,
          kod: (b.kod || '').trim() || null
        }).eq('id', 1).select('*').single().then(chk);
      }
    };
  }

  // ---------- Bemutató mód (helyi adatok, semmi nem kerül fel) ----------
  function bemutato() {
    var KEY = 'fotofal-demo-allapot-2';
    var minta = [
      ['assets/csapat/felnott-2025-26-1200.webp', 'Kovács Anna', 'A csapat teljes díszben ✨', 1200, 800, 14],
      ['assets/sportbal/plakat.jpg', 'Szervezők', 'Ma este találkozunk!', 1060, 1484, 9],
      ['assets/hamarosan.jpg', 'Nagy Péter', '', 1060, 1484, 3],
      ['assets/ertekelesek/oszi-szezon-ertekeles.jpg', 'Tóth Bence', 'Őszi szezon emlékei', 1080, 1350, 6],
      ['assets/ertekelesek/fordulo-12.jpg', '', 'Hajrá Harkány!', 1080, 1350, 2],
      ['assets/ertekelesek/fordulo-11.jpg', 'Szabó Eszter', '', 1080, 1350, 1],
      ['assets/ertekelesek/fordulo-10.jpg', 'Kiss Gergő', 'Első tánc 💃', 1080, 1350, 4],
      ['assets/ertekelesek/fordulo-09.jpg', 'Varga Lili', '', 1080, 1350, 0]
    ];
    var s;
    try { s = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    if (!s) {
      var t = Date.now();
      s = {
        beallitasok: { id: 1, feltoltes_nyitva: true, elozetes_jovahagyas: false, kod: '' },
        admin: false,
        kategoriak: [
          { id: 1, cim: 'Az est táncosa', sorrend: 1, allapot: 'nyitott', modositva: new Date(t).toISOString(), jeloltek: [{ id: 11, nev: 'Kovács Anna', sorrend: 1 }, { id: 12, nev: 'Nagy Péter', sorrend: 2 }, { id: 13, nev: 'Szabó Eszter', sorrend: 3 }] },
          { id: 2, cim: 'A legelegánsabb pár', sorrend: 2, allapot: 'eredmeny', modositva: new Date(t).toISOString(), jeloltek: [{ id: 21, nev: 'Tóth Bence és Lili', sorrend: 1 }, { id: 22, nev: 'Kiss Gergő és Dóra', sorrend: 2 }, { id: 23, nev: 'Varga Máté és Réka', sorrend: 3 }] },
          { id: 3, cim: 'A legjobb asztaltársaság', sorrend: 3, allapot: 'rejtett', modositva: new Date(t).toISOString(), jeloltek: [{ id: 31, nev: '3-as asztal', sorrend: 1 }, { id: 32, nev: '7-es asztal', sorrend: 2 }] }
        ],
        szavazatok: { 1: { a: 11, b: 12, c: 11, d: 13, e: 11 }, 2: { a: 21, b: 22, c: 21, d: 21, e: 23, f: 22, g: 21 }, 3: {} },
        fotok: minta.map(function (m, i) {
          return { id: uuid(), src: m[0], nev: m[1] || null, felirat: m[2] || null, statusz: i === 5 ? 'rejtett' : 'lathato',
            szelesseg: m[3], magassag: m[4], kedvelesek: m[5], letrehozva: new Date(t - (i + 1) * 7 * 60000).toISOString() };
        })
      };
    }
    function ment() {
      try { sessionStorage.setItem(KEY, JSON.stringify(s)); }
      catch (e) { s.fotok = s.fotok.filter(function (f) { return f.src.indexOf('data:') !== 0; }).concat(s.fotok.filter(function (f) { return f.src.indexOf('data:') === 0; }).slice(0, 3)); try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch (e2) {} }
    }
    ment();
    function kesleltet(v, ms) { return new Promise(function (ok) { setTimeout(function () { ok(v); }, ms || 250); }); }
    function masol(f) { var o = {}; for (var k in f) o[k] = f[k]; return o; }
    return {
      kepUrl: function (f) { return f.nagySrc || f.src; },
      kicsiUrl: function (f) { return f.src; },
      allapot: function () {
        var b = s.beallitasok;
        return kesleltet({ nyitva: b.feltoltes_nyitva, jovahagyas: b.elozetes_jovahagyas, kod_kell: !!(b.kod || '').trim() }, 100);
      },
      lista: function (opts) {
        opts = opts || {};
        var l = s.fotok.filter(function (f) { return (opts.admin && s.admin) || f.statusz === 'lathato'; })
          .filter(function (f) { return !opts.utana || f.letrehozva > opts.utana; })
          .sort(function (a, b) { return a.letrehozva < b.letrehozva ? 1 : -1; }).map(masol);
        return kesleltet(l, 200);
      },
      feltolt: function (adat, meta) {
        var b = s.beallitasok;
        if (!b.feltoltes_nyitva) return Promise.reject(new Error('A feltöltés jelenleg szünetel.'));
        if ((b.kod || '').trim() && (b.kod || '').trim().toLowerCase() !== (meta.kod || '').trim().toLowerCase()) return Promise.reject(new Error('Hibás bálkód.'));
        return blobDataUrl(adat.kicsi).then(function (src) {
          var f = { id: uuid(), src: src, nev: (meta.nev || '').trim() || null, felirat: (meta.felirat || '').trim() || null,
            statusz: b.elozetes_jovahagyas ? 'fuggo' : 'lathato', szelesseg: adat.w, magassag: adat.h, kedvelesek: 0, letrehozva: new Date().toISOString() };
          s.fotok.unshift(f); ment();
          return kesleltet({ id: f.id, statusz: f.statusz }, 600);
        });
      },
      kedvel: function (id, delta) {
        var f = s.fotok.filter(function (x) { return x.id === id; })[0];
        if (!f) return Promise.resolve(null);
        f.kedvelesek = Math.max(0, f.kedvelesek + (delta < 0 ? -1 : 1)); ment();
        return kesleltet(f.kedvelesek, 80);
      },
      belep: function (email, jelszo) {
        if (jelszo !== 'demo') return kesleltet(null, 300).then(function () { throw new Error('Bemutató módban a jelszó: demo'); });
        s.admin = true; ment(); return kesleltet(true, 300);
      },
      kilep: function () { s.admin = false; ment(); return Promise.resolve(); },
      adminE: function () { return Promise.resolve(!!s.admin); },
      statusz: function (id, st) { s.fotok.forEach(function (f) { if (f.id === id) f.statusz = st; }); ment(); return kesleltet(true, 150); },
      torol: function (id) { s.fotok = s.fotok.filter(function (f) { return f.id !== id; }); ment(); return kesleltet(true, 200); },
      beallitasok: function () { return kesleltet(masol(s.beallitasok), 100); },
      kategoriak: function () {
        return kesleltet(katRendez(JSON.parse(JSON.stringify(s.kategoriak.filter(function (k) { return s.admin || k.allapot !== 'rejtett'; })))), 120);
      },
      szavaz: function (kat, jel, kod) {
        var k = s.kategoriak.filter(function (x) { return x.id === kat; })[0];
        if (!k || k.allapot !== 'nyitott') return Promise.reject(new Error('Ebben a kategóriában most nem lehet szavazni.'));
        var b = s.beallitasok;
        if ((b.kod || '').trim() && (b.kod || '').trim().toLowerCase() !== (kod || '').trim().toLowerCase()) return Promise.reject(new Error('Hibás bálkód.'));
        (s.szavazatok[kat] = s.szavazatok[kat] || {})[eszkozId()] = jel; ment();
        return kesleltet({ ok: true, jelolt_id: jel }, 250);
      },
      sajatSzavazatok: function () {
        var m = {}, e = eszkozId();
        Object.keys(s.szavazatok).forEach(function (k) { if (s.szavazatok[k][e]) m[k] = s.szavazatok[k][e]; });
        return kesleltet(m, 80);
      },
      eredmeny: function (kat) {
        var k = s.kategoriak.filter(function (x) { return x.id === kat; })[0];
        if (!k || (!s.admin && k.allapot !== 'eredmeny')) return Promise.reject(new Error('Az eredmény még nincs kihirdetve.'));
        var v = s.szavazatok[kat] || {};
        var l = k.jeloltek.map(function (j) { return { jelolt_id: j.id, nev: j.nev, db: Object.keys(v).filter(function (e) { return v[e] === j.id; }).length }; });
        return kesleltet(l.sort(function (a, b) { return b.db - a.db; }), 150);
      },
      katMentes: function (k) {
        var most = new Date().toISOString();
        if (k.id) s.kategoriak.forEach(function (x) { if (x.id === k.id) { ['cim', 'sorrend', 'allapot'].forEach(function (f) { if (k[f] !== undefined) x[f] = k[f]; }); x.modositva = most; } });
        else s.kategoriak.push({ id: Date.now(), cim: k.cim, sorrend: k.sorrend || 99, allapot: k.allapot || 'rejtett', modositva: most, jeloltek: [] });
        ment(); return kesleltet(true, 150);
      },
      katTorles: function (id) { s.kategoriak = s.kategoriak.filter(function (x) { return x.id !== id; }); ment(); return kesleltet(true, 150); },
      jeloltUj: function (kat, nev, sorrend) {
        s.kategoriak.forEach(function (x) { if (x.id === kat) x.jeloltek.push({ id: Date.now(), nev: nev, sorrend: sorrend || 0 }); });
        ment(); return kesleltet(true, 150);
      },
      jeloltTorles: function (id) {
        s.kategoriak.forEach(function (x) { x.jeloltek = x.jeloltek.filter(function (j) { return j.id !== id; }); });
        ment(); return kesleltet(true, 150);
      },
      beallitasMentes: function (b) {
        s.beallitasok = { id: 1, feltoltes_nyitva: !!b.feltoltes_nyitva, elozetes_jovahagyas: !!b.elozetes_jovahagyas, kod: (b.kod || '').trim() };
        ment(); return kesleltet(masol(s.beallitasok), 200);
      }
    };
  }

  // ---------- QR-kód (SVG) ----------
  function qrSvg(szoveg, opts) {
    opts = opts || {};
    var qr = window.qrcode(0, 'M');
    qr.addData(szoveg, 'Byte'); qr.make();
    var n = qr.getModuleCount(), m = opts.margo == null ? 2 : opts.margo, d = '';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (qr.isDark(y, x)) d += 'M' + (x + m) + ' ' + (y + m) + 'h1v1h-1z';
    var t = n + 2 * m;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + t + ' ' + t + '" shape-rendering="crispEdges" role="img" aria-label="QR-kód: ' + esc(szoveg) + '">' +
      '<rect width="' + t + '" height="' + t + '" fill="' + (opts.hatter || '#fff') + '"/><path d="' + d + '" fill="' + (opts.szin || '#0A1518') + '"/></svg>';
  }
  function oldalUrl(kod, lap) {
    var u = CFG.oldal || (location.origin + location.pathname.replace(/[^/]*$/, '') + 'fotok.html');
    if (lap) u = u.replace(/[^/]*$/, lap);
    return kod ? u + '?kod=' + encodeURIComponent(kod) : u;
  }

  var api = mod === 'eles' ? eles() : (mod === 'demo' ? bemutato() : null);

  window.Fotofal = {
    mod: mod, api: api, link: link, esc: esc, ido: ido, hiba: hiba, eszkozId: eszkozId,
    feldolgoz: feldolgoz, qrSvg: qrSvg, oldalUrl: oldalUrl, uuid: uuid
  };
})();
