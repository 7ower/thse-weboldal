/* Fotófal – moderálás (csak a foto_adminok táblában szereplő felhasználónak) */
(function () {
  'use strict';
  var F = window.Fotofal, api = F.api, esc = F.esc;
  function $(id) { return document.getElementById(id); }
  document.querySelectorAll('[data-link]').forEach(function (a) { a.setAttribute('href', F.link(a.getAttribute('href'))); });

  var toastT;
  function toast(t) { var el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('on'); }, 3200); }

  if (F.mod === 'nincs') { $('nincs').hidden = false; return; }
  if (F.mod === 'demo') {
    var n = document.createElement('div'); n.className = 'ff-note'; n.innerHTML = '<b>Bemutató mód.</b> Bármilyen e-mail-cím, jelszó: <b>demo</b>. A változások csak ebben a böngészőlapban élnek.';
    $('login').insertBefore(n, $('login').querySelector('.ff-field'));
  }

  var fotok = [], szuro = 'mind', frissitT = null;

  // ---------- Belépés ----------
  function mutat(admin) {
    $('login').hidden = admin; $('panel').hidden = !admin;
    if (admin) { betolt(); beallBetolt(); clearInterval(frissitT); frissitT = setInterval(function () { if (!document.hidden) betolt(true); }, 20000); }
    else clearInterval(frissitT);
  }
  api.adminE().then(mutat).catch(function () { mutat(false); });
  $('login').onsubmit = function (e) {
    e.preventDefault();
    var m = $('login-msg'); m.className = 'ff-msg'; m.textContent = 'Belépés…';
    api.belep($('email').value.trim(), $('jelszo').value).then(function () { m.textContent = ''; $('jelszo').value = ''; mutat(true); })
      .catch(function (err) { m.className = 'ff-msg err'; m.textContent = F.hiba(err); });
  };
  $('kilep').onclick = function () { api.kilep().then(function () { mutat(false); }); };

  // ---------- Beállítások ----------
  function beallBetolt() {
    api.beallitasok().then(function (b) {
      $('b-nyitva').checked = !!b.feltoltes_nyitva; $('b-jovahagyas').checked = !!b.elozetes_jovahagyas; $('b-kod').value = b.kod || '';
    }).catch(function (e) { $('beall-msg').className = 'ff-msg err'; $('beall-msg').textContent = F.hiba(e); });
  }
  $('beall').onsubmit = function (e) {
    e.preventDefault();
    var m = $('beall-msg');
    api.beallitasMentes({ feltoltes_nyitva: $('b-nyitva').checked, elozetes_jovahagyas: $('b-jovahagyas').checked, kod: $('b-kod').value })
      .then(function () { m.className = 'ff-msg ok'; m.textContent = 'Elmentve ✓'; setTimeout(function () { m.textContent = ''; }, 2500); })
      .catch(function (err) { m.className = 'ff-msg err'; m.textContent = F.hiba(err); });
  };

  // ---------- Lista ----------
  var NEVEK = { fuggo: 'Jóváhagyásra vár', lathato: 'Látható', rejtett: 'Rejtett' };
  function betolt(csendes) {
    return api.lista({ admin: true }).then(function (l) {
      fotok = l; rajzol();
    }).catch(function (e) { if (!csendes) $('lista').innerHTML = '<div class="ff-empty" style="grid-column:1/-1"><b>Hoppá</b>' + esc(F.hiba(e)) + '</div>'; });
  }
  function szamok() {
    var c = { fuggo: 0, lathato: 0, rejtett: 0, mind: fotok.length };
    fotok.forEach(function (f) { c[f.statusz]++; });
    document.querySelectorAll('[data-sz]').forEach(function (b) {
      var k = b.dataset.sz; b.textContent = (k === 'mind' ? 'Mind' : NEVEK[k]) + ' (' + c[k] + ')';
    });
    $('mind-ok').hidden = !c.fuggo;
  }
  function kartya(f) {
    var d = document.createElement('div');
    d.className = 'adm-card ' + f.statusz; d.dataset.id = f.id;
    var gombok = '';
    if (f.statusz === 'fuggo') gombok += '<button class="btn btn-gold btn-sm" data-a="lathato">Jóváhagy</button><button class="btn btn-sm" data-a="rejtett">Elutasít</button>';
    else if (f.statusz === 'lathato') gombok += '<button class="btn btn-sm" data-a="rejtett">Elrejt</button>';
    else gombok += '<button class="btn btn-sm" data-a="lathato">Megjelenít</button>';
    gombok += '<button class="btn btn-red btn-sm" data-a="torol">Töröl</button>';
    d.innerHTML = '<a class="thumb" href="' + esc(api.kepUrl(f)) + '" target="_blank" rel="noopener"><img loading="lazy" alt="" src="' + esc(api.kicsiUrl(f)) + '"><span class="badge">' + NEVEK[f.statusz] + '</span></a>' +
      '<div class="meta"><b>' + esc(f.nev || 'Névtelen') + '</b> · ' + esc(F.ido(f.letrehozva)) + ' · ♥ ' + (f.kedvelesek || 0) + (f.felirat ? '<p>' + esc(f.felirat) + '</p>' : '') + '</div>' +
      '<div class="acts">' + gombok + '</div>';
    var img = d.querySelector('img');
    img.onerror = function () { if (!img.dataset.e) { img.dataset.e = 1; img.src = api.kepUrl(f); } };
    d.querySelectorAll('[data-a]').forEach(function (b) { b.onclick = function () { muvelet(f, b.dataset.a, b); }; });
    return d;
  }
  function rajzol() {
    szamok();
    var l = fotok.filter(function (f) { return szuro === 'mind' || f.statusz === szuro; });
    var g = $('lista'); g.innerHTML = '';
    if (!l.length) { g.innerHTML = '<div class="ff-empty" style="grid-column:1/-1">Nincs ilyen fotó.</div>'; return; }
    var frag = document.createDocumentFragment();
    l.forEach(function (f) { frag.appendChild(kartya(f)); });
    g.appendChild(frag);
  }
  document.querySelectorAll('[data-sz]').forEach(function (b) {
    b.onclick = function () {
      szuro = b.dataset.sz;
      document.querySelectorAll('[data-sz]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      rajzol();
    };
  });

  function muvelet(f, a, gomb) {
    if (a === 'torol') {
      if (gomb.dataset.biztos !== '1') {
        gomb.dataset.biztos = '1'; gomb.textContent = 'Biztos?';
        setTimeout(function () { if (gomb.isConnected) { gomb.dataset.biztos = ''; gomb.textContent = 'Töröl'; } }, 3500);
        return;
      }
      gomb.disabled = true;
      api.torol(f.id).then(function () { fotok = fotok.filter(function (x) { return x !== f; }); rajzol(); toast('Fotó véglegesen törölve'); })
        .catch(function (e) { gomb.disabled = false; toast(F.hiba(e)); });
      return;
    }
    gomb.disabled = true;
    api.statusz(f.id, a).then(function () { f.statusz = a; rajzol(); toast(a === 'lathato' ? 'Megjelenik a falon' : 'Elrejtve a falról'); })
      .catch(function (e) { gomb.disabled = false; toast(F.hiba(e)); });
  }
  $('mind-ok').onclick = function () {
    var l = fotok.filter(function (f) { return f.statusz === 'fuggo'; });
    $('mind-ok').disabled = true;
    Promise.all(l.map(function (f) { return api.statusz(f.id, 'lathato').then(function () { f.statusz = 'lathato'; }); }))
      .then(function () { toast(l.length + ' fotó jóváhagyva'); }).catch(function (e) { toast(F.hiba(e)); })
      .then(function () { $('mind-ok').disabled = false; rajzol(); });
  };

  // ---------- ZIP letöltés ----------
  $('zip').onclick = function () {
    var l = fotok.filter(function (f) { return f.statusz === 'lathato'; }).slice().reverse();
    if (!l.length) { toast('Nincs látható fotó.'); return; }
    var gomb = $('zip'); gomb.disabled = true;
    var fajlok = [], i = 0, hibak = 0;
    function kov() {
      if (i >= l.length) return Promise.resolve();
      var f = l[i++];
      $('prog').textContent = 'Letöltés: ' + i + ' / ' + l.length;
      return fetch(api.kepUrl(f)).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(function (b) {
          var d = new Date(f.letrehozva);
          var nev = ('00' + i).slice(-3) + '_' + (f.nev || 'vendeg').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 24) + '_' + f.id.slice(0, 6) + '.jpg';
          fajlok.push({ nev: nev, adat: new Uint8Array(b), ido: d });
        }).catch(function () { hibak++; }).then(kov);
    }
    kov().then(function () {
      var blob = window.FotofalZip(fajlok);
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'sportbal-2027-fotok.zip';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
      $('prog').textContent = fajlok.length + ' fotó letöltve' + (hibak ? ', ' + hibak + ' nem sikerült' : '') + '.';
      gomb.disabled = false;
    });
  };
})();
