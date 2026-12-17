/* „Az est díjai” – vendég szavazóoldal */
(function () {
  'use strict';
  var F = window.Fotofal, api = F.api, esc = F.esc;
  function $(id) { return document.getElementById(id); }
  document.querySelectorAll('[data-link]').forEach(function (a) { a.setAttribute('href', F.link(a.getAttribute('href'))); });
  function note(h) { $('note').innerHTML = h ? '<div class="ff-note">' + h + '</div>' : ''; }

  if (F.mod === 'nincs') {
    note('<b>Hamarosan!</b> A szavazás a bál estéjén indul.');
    return;
  }
  if (F.mod === 'demo') note('<b>Bemutató mód.</b> A szavazatok csak ebben a böngészőlapban élnek. Kezelés: jelszó <b>demo</b>.');

  var kodP = new URLSearchParams(location.search).get('kod');
  try { if (kodP) localStorage.setItem('fotofal-kod', kodP); $('kod').value = kodP || localStorage.getItem('fotofal-kod') || ''; } catch (e) { $('kod').value = kodP || ''; }

  var kats = [], sajat = {}, eredmenyek = {}, kodKell = false, ujlenyomat = '';
  var STAT = { nyitott: 'Szavazás folyamatban', lezart: 'A szavazás lezárult · hamarosan eredményhirdetés', eredmeny: 'Eredmény' };

  function rajzol() {
    var l = $('lista');
    if (!kats.length) { l.innerHTML = '<div class="ff-empty"><b>Hamarosan</b>A szavazás az este folyamán indul. Ez az oldal magától frissül.</div>'; return; }
    l.innerHTML = '';
    kats.forEach(function (k) {
      var d = document.createElement('section'); d.className = 'sz-kat'; d.setAttribute('aria-labelledby', 'k' + k.id);
      var html = '<h2 id="k' + k.id + '">' + esc(k.cim) + '</h2><p class="st ' + k.allapot + '">' + STAT[k.allapot] + '</p>';
      if (k.allapot === 'eredmeny' && eredmenyek[k.id]) {
        var r = eredmenyek[k.id], max = Math.max.apply(null, r.map(function (x) { return x.db; }).concat([1]));
        var ossz = r.reduce(function (s, x) { return s + x.db; }, 0);
        if (r.length && r[0].db > 0) html += '<p class="sz-gyoztes">' + esc(r.filter(function (x) { return x.db === r[0].db; }).map(function (x) { return x.nev; }).join(' és ')) + '</p>';
        html += '<div class="sz-res">' + r.map(function (x) {
          var gy = x.db === r[0].db && x.db > 0;
          return '<div class="sz-bar' + (gy ? ' gy' : '') + '"><span class="f" style="width:0" data-w="' + Math.round(x.db / max * 100) + '"></span><span class="t"><b>' + esc(x.nev) + (sajat[k.id] === x.jelolt_id ? ' ✓' : '') + '</b><span>' + x.db + ' szavazat' + (ossz ? ' · ' + Math.round(x.db / ossz * 100) + '%' : '') + '</span></span></div>';
        }).join('') + '</div>';
      } else {
        html += '<div class="sz-opts" role="group" aria-label="' + esc(k.cim) + '">' + k.jeloltek.map(function (j) {
          var on = sajat[k.id] === j.id;
          return '<button type="button" class="sz-opt" data-k="' + k.id + '" data-j="' + j.id + '" aria-pressed="' + on + '"' + (k.allapot !== 'nyitott' ? ' disabled' : '') + '><span>' + esc(j.nev) + '</span><span class="pipa" aria-hidden="true">✓</span></button>';
        }).join('') + '</div><div class="sz-msg" id="m' + k.id + '" role="status">' + (sajat[k.id] ? (k.allapot === 'nyitott' ? 'Szavaztál ✓ – amíg tart a szavazás, módosíthatod.' : 'Szavaztál ✓') : '') + '</div>';
      }
      d.innerHTML = html; l.appendChild(d);
    });
    requestAnimationFrame(function () { setTimeout(function () { document.querySelectorAll('.sz-bar .f').forEach(function (f) { f.style.width = f.dataset.w + '%'; }); }, 60); });
    l.querySelectorAll('.sz-opt').forEach(function (b) { b.onclick = function () { szavaz(+b.dataset.k, +b.dataset.j, b); }; });
  }

  function szavaz(k, j, gomb) {
    var m = $('m' + k), kod = $('kod').value.trim();
    if (kodKell && !kod) { $('kod-mezo').hidden = false; $('kod').focus(); m.className = 'sz-msg err'; m.textContent = 'Add meg a bálkódot (az asztalkártyán).'; return; }
    gomb.parentNode.querySelectorAll('.sz-opt').forEach(function (x) { x.setAttribute('aria-pressed', String(x === gomb)); });
    m.className = 'sz-msg'; m.textContent = 'Küldés…';
    api.szavaz(k, j, kod).then(function () {
      sajat[k] = j; m.className = 'sz-msg ok'; m.textContent = 'Köszönjük, a szavazatod rögzítettük ✓';
      try { if (kod) localStorage.setItem('fotofal-kod', kod); } catch (e) {}
    }).catch(function (e) {
      gomb.parentNode.querySelectorAll('.sz-opt').forEach(function (x) { x.setAttribute('aria-pressed', String(+x.dataset.j === sajat[k])); });
      m.className = 'sz-msg err'; m.textContent = F.hiba(e);
      if (/bálkód/i.test(F.hiba(e))) { $('kod-mezo').hidden = false; $('kod').focus(); }
    });
  }

  function betolt() {
    return Promise.all([api.kategoriak(), api.sajatSzavazatok(), api.allapot()]).then(function (r) {
      var uj = r[0];
      kodKell = !!(r[2] && r[2].kod_kell); $('kod-mezo').hidden = !kodKell;
      var lenyomat = JSON.stringify(uj) + JSON.stringify(r[1]);
      if (lenyomat === ujlenyomat) return;
      ujlenyomat = lenyomat; kats = uj; sajat = r[1];
      return Promise.all(kats.filter(function (k) { return k.allapot === 'eredmeny'; }).map(function (k) {
        return api.eredmeny(k.id).then(function (e) { eredmenyek[k.id] = e; }).catch(function () {});
      })).then(rajzol);
    }).catch(function (e) { $('lista').innerHTML = '<div class="ff-empty"><b>Hoppá</b>' + esc(F.hiba(e)) + '</div>'; });
  }
  betolt();
  setInterval(function () { if (!document.hidden && !document.querySelector('.sz-msg:not(:empty).err')) betolt(); }, 15000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) betolt(); });
})();
