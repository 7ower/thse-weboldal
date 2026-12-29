/* Fotófal – kivetítő (diavetítés a bálteremben) */
(function () {
  'use strict';
  var F = window.Fotofal, api = F.api, esc = F.esc;
  function $(id) { return document.getElementById(id); }
  var p = new URLSearchParams(location.search);
  var MP = Math.max(4, Math.min(30, parseInt(p.get('mp'), 10) || 8)); // képenkénti idő mp-ben (?mp=10)
  var kod = p.get('kod') || '';

  // QR
  var cel = F.oldalUrl(kod);
  var rovid = cel.replace(/^https?:\/\//, '').replace(/\.html(\?.*)?$/, '');
  $('qr-kod').innerHTML = F.qrSvg(cel, { margo: 1 }); $('ures-kod').innerHTML = F.qrSvg(cel, { margo: 1 });
  $('qr-url').textContent = rovid; $('ures-url').textContent = rovid;
  if (F.mod === 'demo') { var d = document.createElement('div'); d.className = 'demo'; d.textContent = 'Bemutató mód'; document.body.appendChild(d); }
  if (F.mod === 'nincs') { $('ures').classList.add('on'); return; }

  var fotok = [], latott = {}, sor = [], ujak = [], aktLayer = 0, aktId = null, idozito = null, legujabb = null;

  function keverve(t) { t = t.slice(); for (var i = t.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = t[i]; t[i] = t[j]; t[j] = x; } return t; }
  function frissit() {
    return api.lista().then(function (l) {
      var elso = !fotok.length && !legujabb;
      l.forEach(function (f) { if (!elso && legujabb && f.letrehozva > legujabb && !latott[f.id] && !ujak.some(function (u) { return u.id === f.id; })) ujak.push(f); });
      if (l.length) legujabb = l[0].letrehozva;
      fotok = l;
      var ids = {}; l.forEach(function (f) { ids[f.id] = 1; });
      sor = sor.filter(function (f) { return ids[f.id]; }); ujak = ujak.filter(function (f) { return ids[f.id]; });
      $('szam').textContent = l.length ? l.length + ' fotó a falon' : '';
      $('ures').classList.toggle('on', !l.length); $('qr').hidden = !l.length;
      if (l.length && !idozito) kovetkezo();
      if (!l.length) { clearTimeout(idozito); idozito = null; }
      if (aktId && !ids[aktId]) kovetkezo(); // elrejtett / törölt kép azonnal lekerül
    }).catch(function () {});
  }
  function valaszt() {
    if (ujak.length) { var u = ujak.pop(); return { f: u, uj: true }; } // a legrégebbi új előbb
    if (!sor.length) { sor = keverve(fotok); if (sor.length > 1 && sor[0].id === aktId) sor.push(sor.shift()); }
    // a friss képek gyakrabban jöjjenek: 30% eséllyel a legutóbbi 10 közül
    if (fotok.length > 12 && Math.random() < 0.3) return { f: fotok[Math.floor(Math.random() * 10)], uj: false };
    return { f: sor.shift(), uj: false };
  }
  function kovetkezo() {
    clearTimeout(idozito);
    if (!fotok.length) { idozito = null; return; }
    var v = valaszt(); if (!v || !v.f) return;
    var f = v.f, img = new Image();
    img.onload = function () { mutat(f, v.uj, img.src); };
    img.onerror = function () { idozito = setTimeout(kovetkezo, 500); };
    img.src = api.kepUrl(f);
    idozito = setTimeout(kovetkezo, MP * 1000 + 1500); // biztonsági háló lassú hálózatra
  }
  function mutat(f, uj, src) {
    clearTimeout(idozito);
    latott[f.id] = 1; aktId = f.id;
    var kov = 1 - aktLayer, L = $('l' + kov);
    L.querySelector('.bg').style.backgroundImage = 'url("' + src + '")';
    var im = L.querySelector('img'); im.style.transition = 'none'; im.style.transform = 'scale(1)'; im.src = src; void im.offsetWidth; im.style.transition = ''; im.style.transform = '';
    L.classList.add('on'); $('l' + aktLayer).classList.remove('on'); aktLayer = kov;
    var cap = $('cap');
    cap.classList.remove('on');
    setTimeout(function () {
      if (f.nev || f.felirat || uj) {
        cap.innerHTML = (uj ? '<span class="uj">Új fotó</span>' : '') + (f.nev ? '<b>' + esc(f.nev) + '</b>' : '') + (f.felirat ? '<p>' + esc(f.felirat) + '</p>' : '');
        cap.classList.add('on');
      }
    }, 300);
    idozito = setTimeout(kovetkezo, (uj ? MP + 3 : MP) * 1000);
  }

  frissit();
  setInterval(frissit, 15000);

  // Teljes képernyő, egér elrejtése, billentyűk
  function teljes() { var e = document.documentElement; if (!document.fullscreenElement && e.requestFullscreen) e.requestFullscreen().catch(function () {}); }
  document.addEventListener('click', teljes);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'f' || e.key === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else teljes(); }
    if (e.key === 'ArrowRight' || e.key === ' ') kovetkezo();
  });
  var idle;
  function ebren() { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(function () { document.body.classList.add('idle'); }, 3000); }
  document.addEventListener('mousemove', ebren); ebren();
  // Képernyő ne aludjon el
  if (navigator.wakeLock) {
    var kerj = function () { navigator.wakeLock.request('screen').catch(function () {}); };
    kerj(); document.addEventListener('visibilitychange', function () { if (!document.hidden) kerj(); });
  }
})();
