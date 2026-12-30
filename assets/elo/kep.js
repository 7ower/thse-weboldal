/* Megosztható képek (1080×1350) a klub Facebook-oldalára: kezdőcsapat, gól, félidő, végeredmény */
(function () {
  'use strict';
  var E = window.ThseElo, W = 1080, H = 1350, F = '"Barlow Condensed"';
  function kep(src) { return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src; }); }
  function betuk() { return Promise.all(['800 80px ' + F, '600 40px ' + F].map(function (f) { return document.fonts.load(f, 'Őű Ááé 09'); })).catch(function () {}); }
  function ir(c, s, x, y, meret, o) {
    o = o || {}; c.textAlign = o.a || 'center'; c.fillStyle = o.szin || '#fff';
    do { c.font = (o.v || 800) + ' ' + meret + 'px ' + F; meret -= 2; } while (o.max && c.measureText(s).width > o.max && meret > 18);
    c.fillText(s, x, y);
  }
  /* Csapatnév legfeljebb két sorban */
  function nevSorok(c, nev, x, y, max, szin) {
    var sz = nev.toUpperCase().split(' '), s = [nev.toUpperCase()];
    c.font = '800 74px ' + F;
    if (c.measureText(s[0]).width > max * 1.35 && sz.length > 1) { var k = 1; while (k < sz.length - 1 && c.measureText(sz.slice(0, k + 1).join(' ')).width <= max) k++; s = [sz.slice(0, k).join(' '), sz.slice(k).join(' ')]; }
    s.forEach(function (t, i) { ir(c, t, x, y + (i - (s.length - 1) / 2) * 72, 74, { max: max, szin: szin }); });
  }
  function rajz(m, fajta, gol) {
    return Promise.all([kep('assets/crest-bg.webp'), kep('assets/crest-hero.webp'), betuk()]).then(function (r) {
      var k = document.createElement('canvas'); k.width = W; k.height = H; var c = k.getContext('2d'); c.textBaseline = 'middle';
      var g = c.createRadialGradient(W / 2, 260, 60, W / 2, 500, 1150); g.addColorStop(0, '#9d2130'); g.addColorStop(.5, '#6c1019'); g.addColorStop(1, '#35050c');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      if (r[0]) { c.globalAlpha = .2; c.drawImage(r[0], W / 2 - 560, 150, 1120, 1124); c.globalAlpha = 1; }
      c.fillStyle = '#f6c623'; c.fillRect(0, H - 14, W, 14);
      var a = E.allas(m), hz = E.thseHazai(m), arany = '#f6c623';
      if (r[1]) c.drawImage(r[1], W / 2 - 72, 34, 144, 144 * r[1].height / r[1].width);
      var alcim = m.fordulo ? m.fordulo + '. forduló' : m.cim;
      function eredmeny(y, meret) {
        ir(c, a.h + '–' + a.v, W / 2, y, meret, {});
        nevSorok(c, m.hazai, W * .25, y + meret * .5 + 60, 470, hz ? arany : '#fff');
        nevSorok(c, m.vendeg, W * .75, y + meret * .5 + 60, 470, hz ? '#fff' : arany);
      }
      if (fajta === 'kezdo') {
        ir(c, 'KEZDŐCSAPAT', W / 2, 250, 130, { szin: arany });
        ir(c, m.hazai + ' – ' + m.vendeg, W / 2, 345, 52, { max: 980 });
        var idop = m.kezdes ? new Date(m.kezdes).toLocaleString('hu-HU', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
        ir(c, [alcim, idop].filter(Boolean).join(' · '), W / 2, 402, 38, { v: 600, szin: '#f0d6d8', max: 980 });
        var n = m.kezdo.length || 1, lep = Math.min(70, 690 / n);
        m.kezdo.forEach(function (x, i) { ir(c, x, W / 2, 482 + i * lep, 62, { max: 960 }); });
        if (m.cserepad.length) {
          var sorok = [], akt = ''; c.font = '600 32px ' + F;
          m.cserepad.forEach(function (x) { var t = akt ? akt + ', ' + x : x; if (c.measureText('Cserék: ' + t).width > 960) { sorok.push(akt + ','); akt = x; } else akt = t; }); sorok.push(akt);
          sorok.slice(0, 3).forEach(function (s, i) { ir(c, (i ? '' : 'Cserék: ') + s, W / 2, 1210 + i * 40, 32, { v: 600, szin: '#f0d6d8', max: 1000 }); });
        }
      } else if (fajta === 'gol') {
        ir(c, 'GÓL!', W / 2, 425, 370, { szin: arany });
        ir(c, (gol && gol.jatekos) || (gol && gol.csapat === 'thse' ? E.MI : ''), W / 2, 640, 100, { max: 1000 });
        ir(c, (gol ? gol.perc + (gol.plusz ? '+' + gol.plusz : '') + '. perc' : '') + (gol && gol.jatekos2 ? ' · gólpassz: ' + gol.jatekos2 : ''), W / 2, 725, 46, { v: 600, szin: '#f0d6d8', max: 1000 });
        eredmeny(930, 250);
        ir(c, 'Élőben: taktaharkanyise.hu/elo.html', W / 2, 1270, 38, { v: 600, szin: '#f0d6d8' });
      } else {
        ir(c, fajta === 'felido' ? 'FÉLIDŐ' : 'VÉGEREDMÉNY', W / 2, 255, 120, { szin: arany });
        ir(c, alcim, W / 2, 335, 40, { v: 600, szin: '#f0d6d8', max: 980 });
        eredmeny(530, 330);
        var gs = { h: [], v: [] };
        E.rendez(m.esemenyek).forEach(function (e) { if (e.tipus === 'gol') gs[E.oldal(m, e.csapat)].push((e.jatekos || 'Gól') + (e.ongol ? ' (öngól)' : '') + ' ' + E.percSzoveg(e)); });
        var db = Math.max(gs.h.length, gs.v.length), l2 = Math.min(50, 380 / Math.max(db, 1));
        ['h', 'v'].forEach(function (o) { gs[o].forEach(function (s, i) { ir(c, s, o === 'h' ? W * .25 : W * .75, 850 + i * l2, Math.min(40, l2 * .85), { v: 600, max: 480 }); }); });
        ir(c, 'taktaharkanyise.hu', W / 2, 1275, 38, { v: 600, szin: '#f0d6d8' });
      }
      return new Promise(function (ok) { k.toBlob(ok, 'image/jpeg', .92); });
    });
  }
  window.ThseEloKep = rajz;
})();
