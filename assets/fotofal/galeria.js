/* Fotófal – nyilvános galéria + feltöltés */
(function () {
  'use strict';
  var F = window.Fotofal, api = F.api, esc = F.esc;
  function $(id) { return document.getElementById(id); }

  var fotok = [];          // minden betöltött (látható) fotó
  var nezet = [];          // aktuális rendezés szerint
  var rend = 'uj';
  var kirajzolt = 0;
  var LAP = 36;
  var legujabb = null;     // a legfrissebb ismert időbélyeg (frissítéshez)
  var varakozo = [];       // új fotók, amik még nincsenek kirajzolva
  var allapot = { nyitva: false, jovahagyas: false, kod_kell: false };
  var LIKE_KEY = 'fotofal-kedvelt';
  var kedvelt = {};
  try { kedvelt = JSON.parse(localStorage.getItem(LIKE_KEY) || '{}') || {}; } catch (e) {}

  document.querySelectorAll('[data-link]').forEach(function (a) { a.setAttribute('href', F.link(a.getAttribute('href'))); });

  // ---------- Toast ----------
  var toastT;
  function toast(t) {
    var el = $('toast'); el.textContent = t; el.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('on'); }, 3800);
  }

  // ---------- Állapotjelzés ----------
  function note(html) { $('note').innerHTML = html ? '<div class="ff-note">' + html + '</div>' : ''; }

  if (F.mod === 'nincs') {
    note('<b>Hamarosan!</b> A fotófal a bál estéjén nyílik meg. Gyere vissza február 6-án!');
    $('racs').innerHTML = '<div class="ff-empty"><b>Hamarosan</b>Itt jelennek majd meg a bálon készült fotók.</div>';
    return;
  }
  if (F.mod === 'demo') {
    note('<b>Bemutató mód.</b> Semmi nem kerül fel a szerverre, a képek csak ebben a böngészőlapban látszanak. A moderálás jelszava: <b>demo</b>.');
  }

  // ---------- Számláló ----------
  function szamlalo() {
    $('szamlalo').innerHTML = fotok.length ? '<b>' + fotok.length + '</b> fotó a falon' : '';
  }

  // ---------- Rács ----------
  function rendez() {
    nezet = fotok.slice();
    if (rend === 'kedvenc') nezet.sort(function (a, b) { return (b.kedvelesek - a.kedvelesek) || (a.letrehozva < b.letrehozva ? 1 : -1); });
  }
  function csempe(f, i, uj) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'ff-tile'; b.dataset.id = f.id;
    var arany = f.szelesseg && f.magassag ? (f.magassag / f.szelesseg) : 1;
    b.setAttribute('aria-label', 'Fotó' + (f.nev ? ' – ' + f.nev : '') + (f.felirat ? ': ' + f.felirat : ''));
    b.innerHTML = '<img loading="lazy" decoding="async" alt="" width="560" height="' + Math.round(560 * arany) + '" src="' + esc(api.kicsiUrl(f)) + '">' +
      (uj ? '<span class="uj">Új</span>' : '') +
      '<span class="cap"><span class="n">' + esc(f.nev || f.felirat || '') + '</span><span class="h">♥ ' + (f.kedvelesek || 0) + '</span></span>';
    var img = b.firstChild;
    img.onload = function () { img.classList.add('be'); };
    img.onerror = function () { if (!img.dataset.e) { img.dataset.e = 1; img.src = api.kepUrl(f); } };
    b.onclick = function () { nyit(nezet.indexOf(f)); };
    return b;
  }
  function rajzolTovabb() {
    var racs = $('racs'), frag = document.createDocumentFragment();
    var cel = Math.min(nezet.length, kirajzolt + LAP);
    for (var i = kirajzolt; i < cel; i++) frag.appendChild(csempe(nezet[i], i));
    kirajzolt = cel;
    racs.appendChild(frag);
  }
  function ujraRajzol() {
    rendez(); kirajzolt = 0;
    var racs = $('racs'); racs.innerHTML = '';
    if (!nezet.length) {
      racs.innerHTML = '<div class="ff-empty"><b>Még üres a fal</b>' + (allapot.nyitva ? 'Legyél te az első, aki feltölt egy fotót!' : 'Hamarosan itt lesznek a bál fotói.') + '</div>';
      return;
    }
    rajzolTovabb();
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { if (e[0].isIntersecting && kirajzolt < nezet.length) rajzolTovabb(); }, { rootMargin: '900px' }).observe($('sentinel'));
  } else {
    window.addEventListener('scroll', function () { if (innerHeight + scrollY > document.body.offsetHeight - 900 && kirajzolt < nezet.length) rajzolTovabb(); });
  }
  document.querySelectorAll('[data-rend]').forEach(function (b) {
    b.onclick = function () {
      rend = b.dataset.rend;
      document.querySelectorAll('[data-rend]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      ujraRajzol();
    };
  });

  // ---------- Betöltés + frissítés ----------
  function betolt() {
    return Promise.all([api.allapot(), api.lista()]).then(function (r) {
      allapot = r[0] || allapot; fotok = r[1] || [];
      legujabb = fotok.length ? fotok[0].letrehozva : null;
      $('eszkozok').hidden = false;
      feltoltoAllapot(); szamlalo(); ujraRajzol();
      melyLink();
    }).catch(function (e) {
      $('racs').innerHTML = '<div class="ff-empty"><b>Hoppá</b>' + esc(F.hiba(e)) + '</div>';
    });
  }
  function frissit(azonnal) {
    if (document.hidden && !azonnal) return Promise.resolve();
    var p = api.lista({ utana: legujabb }).then(function (ujak) {
      ujak = ujak.filter(function (f) { return !fotok.some(function (x) { return x.id === f.id; }) && !varakozo.some(function (x) { return x.id === f.id; }); });
      if (!ujak.length) return;
      legujabb = ujak[0].letrehozva;
      varakozo = ujak.concat(varakozo);
      if (azonnal || (scrollY < 300 && $('nagyito').hidden)) beilleszt();
      else { $('ujak').textContent = '↑ ' + varakozo.length + ' új fotó'; $('ujak').hidden = false; }
    }).catch(function () {});
    api.allapot().then(function (a) { if (a && (a.nyitva !== allapot.nyitva || a.kod_kell !== allapot.kod_kell || a.jovahagyas !== allapot.jovahagyas)) { allapot = a; feltoltoAllapot(); } }).catch(function () {});
    return p;
  }
  function beilleszt() {
    if (!varakozo.length) return;
    var uj = varakozo; varakozo = [];
    fotok = uj.concat(fotok);
    $('ujak').hidden = true; szamlalo();
    if (rend === 'uj' && kirajzolt > 0) {
      rendez();
      var racs = $('racs'), frag = document.createDocumentFragment();
      uj.forEach(function (f) { frag.appendChild(csempe(f, 0, true)); });
      racs.insertBefore(frag, racs.firstChild); kirajzolt += uj.length;
    } else ujraRajzol();
  }
  $('ujak').onclick = function () { beilleszt(); scrollTo({ top: $('eszkozok').offsetTop - 80, behavior: 'smooth' }); };
  setInterval(function () { frissit(); }, 25000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) frissit(); });

  // ---------- Feltöltés ----------
  var sor = []; // {file, el, kesz}
  var kodParam = new URLSearchParams(location.search).get('kod');
  try {
    if (kodParam) localStorage.setItem('fotofal-kod', kodParam);
    $('kod').value = kodParam || localStorage.getItem('fotofal-kod') || '';
    $('nev').value = localStorage.getItem('fotofal-nev') || '';
  } catch (e) { $('kod').value = kodParam || ''; }

  function feltoltoAllapot() {
    $('nyit').hidden = !allapot.nyitva;
    $('kod-mezo').hidden = !allapot.kod_kell;
    if (!allapot.nyitva) { $('feltolto').hidden = true; }
    if (typeof fab === 'function') fab();
  }
  $('nyit').onclick = function () {
    $('feltolto').hidden = false;
    $('feltolto').scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (!sor.length) $('fajl').click();
  };
  var nyitLathato = true;
  function fab() { $('fab').hidden = !(allapot.nyitva && !nyitLathato && $('feltolto').hidden); }
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { nyitLathato = e[0].isIntersecting; fab(); }).observe($('nyit').parentNode);
  $('fab').onclick = function () { $('nyit').onclick(); fab(); };
  $('megse').onclick = function () { sor = []; $('elonezet').innerHTML = ''; uzenet(''); gomb(); $('feltolto').hidden = true; fab(); };

  function uzenet(t, tipus) { var el = $('uzenet'); el.textContent = t; el.className = 'ff-msg' + (tipus ? ' ' + tipus : ''); }
  function gomb() {
    var var_ = sor.filter(function (s) { return !s.kesz; }).length;
    $('kuld').disabled = !var_;
    $('kuld').textContent = var_ > 1 ? var_ + ' fotó feltöltése' : 'Feltöltés';
  }
  function hozzaad(files) {
    Array.prototype.forEach.call(files, function (file) {
      if (!/^image\//.test(file.type) && !/\.(heic|heif|jpe?g|png|webp)$/i.test(file.name)) return;
      if (sor.length >= 20) return;
      var el = document.createElement('div'); el.className = 'pi';
      var u = URL.createObjectURL(file);
      el.style.backgroundImage = 'url("' + u + '")';
      el.innerHTML = '<button type="button" aria-label="Eltávolítás">×</button><span class="st">Várakozik</span>';
      var tetel = { file: file, el: el, kesz: false };
      el.firstChild.onclick = function () { sor = sor.filter(function (s) { return s !== tetel; }); el.remove(); URL.revokeObjectURL(u); gomb(); };
      sor.push(tetel); $('elonezet').appendChild(el);
    });
    uzenet(sor.length >= 20 ? 'Egyszerre legfeljebb 20 fotót tölthetsz fel.' : '');
    gomb();
  }
  $('fajl').onchange = function () { hozzaad(this.files); this.value = ''; };
  var drop = $('drop');
  ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (e) { if (e.dataTransfer) hozzaad(e.dataTransfer.files); });

  $('kuld').onclick = function () {
    var meta = { nev: $('nev').value.trim(), felirat: $('felirat').value.trim(), kod: $('kod').value.trim() };
    if (allapot.kod_kell && !meta.kod) { uzenet('Add meg a bálkódot (az asztalon lévő kártyán találod).', 'err'); $('kod').focus(); return; }
    try { localStorage.setItem('fotofal-nev', meta.nev); if (meta.kod) localStorage.setItem('fotofal-kod', meta.kod); } catch (e) {}
    var tennivalo = sor.filter(function (s) { return !s.kesz; });
    var jo = 0, rossz = 0, fuggo = false, utolsoHiba = '';
    $('kuld').disabled = true; $('megse').disabled = true;
    uzenet('Feltöltés folyamatban… ne zárd be az oldalt.');
    var lanc = Promise.resolve();
    tennivalo.forEach(function (t) {
      lanc = lanc.then(function () {
        t.el.className = 'pi run'; t.el.lastChild.textContent = 'Feldolgozás…';
        return F.feldolgoz(t.file).then(function (adat) {
          t.el.lastChild.textContent = 'Feltöltés…';
          return api.feltolt(adat, meta);
        }).then(function (r) {
          t.kesz = true; jo++; if (r && r.statusz === 'fuggo') fuggo = true;
          t.el.className = 'pi ok'; t.el.lastChild.textContent = '✓ Kész';
        }).catch(function (e) {
          rossz++; utolsoHiba = F.hiba(e);
          t.el.className = 'pi err'; t.el.lastChild.textContent = 'Hiba';
          t.el.title = utolsoHiba;
          if (/bálkód|szünetel/i.test(utolsoHiba)) throw e; // nincs értelme folytatni
        });
      });
    });
    lanc.catch(function () {}).then(function () {
      $('megse').disabled = false; gomb();
      if (jo && !rossz) {
        uzenet(fuggo ? 'Köszönjük! A fotó jóváhagyás után jelenik meg a falon.' : 'Köszönjük! Fent van a falon. 🎉', 'ok');
        toast(fuggo ? 'Köszönjük! Jóváhagyás után megjelenik.' : (jo > 1 ? jo + ' fotó felkerült a falra!' : 'A fotód felkerült a falra!'));
        setTimeout(function () { sor = []; $('elonezet').innerHTML = ''; $('felirat').value = ''; gomb(); $('feltolto').hidden = true; uzenet(''); fab(); }, 1600);
      } else if (jo) {
        uzenet(jo + ' fotó felkerült, ' + rossz + ' nem sikerült: ' + utolsoHiba, 'err');
      } else {
        uzenet(utolsoHiba || 'A feltöltés nem sikerült.', 'err');
      }
      if (jo) frissit(true);
      if (/bálkód/i.test(utolsoHiba)) { $('kod-mezo').hidden = false; $('kod').focus(); }
    });
  };

  // ---------- Nagyító ----------
  var akt = -1;
  function nyit(i) {
    if (i < 0 || i >= nezet.length) return;
    akt = i; var f = nezet[i];
    var lb = $('nagyito'), img = $('lb-kep');
    img.src = api.kicsiUrl(f);
    var nagy = new Image(); nagy.onload = function () { if (nezet[akt] === f) img.src = nagy.src; }; nagy.src = api.kepUrl(f);
    img.alt = f.felirat || ('Fotó' + (f.nev ? ' – ' + f.nev : ''));
    $('lb-szam').textContent = (i + 1) + ' / ' + nezet.length;
    $('lb-info').innerHTML = '<b>' + esc(f.nev || 'Vendég') + '</b><span>' + esc(F.ido(f.letrehozva)) + '</span>' + (f.felirat ? '<p>' + esc(f.felirat) + '</p>' : '');
    sziv(f);
    var le = $('lb-letolt'); le.href = api.kepUrl(f); le.setAttribute('download', 'sportbal-2027-' + f.id.slice(0, 8) + '.jpg');
    if (lb.hidden) { lb.hidden = false; document.body.style.overflow = 'hidden'; $('lb-zar').focus(); }
    history.replaceState(null, '', '#f=' + f.id);
    [i - 1, i + 1].forEach(function (j) { if (nezet[j]) (new Image()).src = api.kicsiUrl(nezet[j]); });
  }
  function zar() {
    $('nagyito').hidden = true; document.body.style.overflow = ''; akt = -1;
    history.replaceState(null, '', location.pathname + location.search);
    if (varakozo.length && scrollY < 300) beilleszt();
  }
  function sziv(f) {
    var b = $('lb-sziv'), on = !!kedvelt[f.id];
    b.classList.toggle('liked', on); b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'Kedvelés visszavonása' : 'Tetszik');
    b.lastChild.textContent = f.kedvelesek || 0;
  }
  $('lb-sziv').onclick = function () {
    var f = nezet[akt]; if (!f) return;
    var on = !kedvelt[f.id];
    if (on) kedvelt[f.id] = 1; else delete kedvelt[f.id];
    try { localStorage.setItem(LIKE_KEY, JSON.stringify(kedvelt)); } catch (e) {}
    f.kedvelesek = Math.max(0, (f.kedvelesek || 0) + (on ? 1 : -1)); sziv(f);
    var t = document.querySelector('.ff-tile[data-id="' + f.id + '"] .h'); if (t) t.textContent = '♥ ' + f.kedvelesek;
    api.kedvel(f.id, on ? 1 : -1).then(function (n) { if (typeof n === 'number') { f.kedvelesek = n; if (nezet[akt] === f) sziv(f); } }).catch(function () {});
  };
  $('lb-megoszt').onclick = function () {
    var f = nezet[akt]; if (!f) return;
    var url = location.origin + location.pathname + '#f=' + f.id;
    if (navigator.share) navigator.share({ title: 'VI. Taktaharkányi Sportbál', text: f.felirat || 'Fotó a bálról', url: url }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast('Link a vágólapra másolva'); });
  };
  $('lb-zar').onclick = zar;
  $('lb-elo').onclick = function () { nyit(akt - 1); };
  $('lb-kov').onclick = function () { nyit(akt + 1); };
  document.addEventListener('keydown', function (e) {
    if ($('nagyito').hidden) return;
    if (e.key === 'Escape') zar();
    else if (e.key === 'ArrowLeft') nyit(akt - 1);
    else if (e.key === 'ArrowRight') nyit(akt + 1);
  });
  var tx = null, ty = null;
  $('lb-stage').addEventListener('touchstart', function (e) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  $('lb-stage').addEventListener('touchend', function (e) {
    if (tx == null) return;
    var dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; tx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) nyit(akt + (dx < 0 ? 1 : -1));
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) zar();
  });
  $('lb-stage').addEventListener('click', function (e) { if (e.target === this) zar(); });

  function melyLink() {
    var m = /#f=([0-9a-f-]{36})/.exec(location.hash);
    if (!m) return;
    var i = nezet.findIndex(function (f) { return f.id === m[1]; });
    if (i >= 0) nyit(i);
  }

  betolt();
})();
