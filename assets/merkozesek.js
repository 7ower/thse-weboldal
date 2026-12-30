/* Mérkőzések – a data/merkozesek.json alapján (Mérkőzések oldal + főoldali blokkok) */
(function () {
  'use strict';
  var T = 'Taktaharkányi SE';
  var HONAP = ['jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.', 'szept.', 'okt.', 'nov.', 'dec.'];
  var NAP = ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function parts(d) { var m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? [+m[1], +m[2], +m[3]] : null; }
  function dateObj(d) { var p = parts(d); return p ? new Date(p[0], p[1] - 1, p[2]) : null; }
  function fmtShort(d) { var p = parts(d); return p ? p[0] + '. ' + HONAP[p[1] - 1] + ' ' + p[2] + '.' : ''; }
  function fmtLong(d) { var o = dateObj(d); return o ? fmtShort(d) + ', ' + NAP[o.getDay()] : ''; }
  function score(m) {
    var s = String(m.eredmeny || '').match(/^\s*(\d+)\s*[-–:]\s*(\d+)/);
    return s ? [+s[1], +s[2]] : null;
  }
  function home(m) { return m.hazai === T; }
  function result(m) {
    var s = score(m); if (!s) return null;
    var our = home(m) ? s[0] : s[1], their = home(m) ? s[1] : s[0];
    return { our: our, their: their, r: our > their ? 'gy' : our < their ? 'v' : 'd' };
  }
  var RLABEL = { gy: 'Győzelem', d: 'Döntetlen', v: 'Vereség' };
  var RSHORT = { gy: 'GY', d: 'D', v: 'V' };
  function team(name) { return '<b class="' + (name === T ? 'us' : '') + '">' + esc(name) + '</b>'; }

  /* ---------- Részletek egy mérkőzéshez ---------- */
  function events(m) {
    var ev = [];
    (m.golok || []).forEach(function (g) { ev.push({ perc: g.perc, t: 'gol', j: g.jatekos, c: g.csapat, ongol: g.ongol }); });
    (m.lapok || []).forEach(function (l) { ev.push({ perc: l.perc, t: l.lap, j: l.jatekos, c: l.csapat }); });
    ev.sort(function (a, b) { return a.perc - b.perc || (b.t === 'gol') - (a.t === 'gol'); });
    var h = 0, a = 0, thseHome = home(m);
    return ev.map(function (e) {
      var side = (e.c === 'thse') === thseHome ? 'home' : 'away';
      var extra = '';
      if (e.t === 'gol') {
        if (side === 'home') h++; else a++;
        extra = '<span class="ev-score">' + h + '–' + a + '</span>';
      }
      var icon = e.t === 'gol' ? '<span class="ev-ico gol" aria-label="Gól">⚽</span>'
        : '<span class="ev-ico ' + e.t + '" aria-label="' + (e.t === 'piros' ? 'Piros lap' : 'Sárga lap') + '"></span>';
      var body = '<span class="ev-side">' + icon + '<span class="ev-name">' + esc(e.j) + (e.ongol ? ' (öngól)' : '') + '</span>' + extra + '</span>';
      return '<li class="ev ' + side + (e.c === 'thse' ? ' ours' : '') + '">' + (side === 'home' ? body : '<span></span>') +
        '<span class="ev-min">' + e.perc + '\'</span>' + (side === 'away' ? body : '<span></span>') + '</li>';
    }).join('');
  }

  function review(r, title) {
    return '<section class="review' + (r.kep ? ' has-img' : '') + '">' +
      (r.kep ? '<a class="review-img" href="' + esc(r.kep) + '" target="_blank" rel="noopener"><img src="' + esc(r.kep) + '" alt="' + esc(title) + ' – ' + esc(r.szerzo || '') + '" loading="lazy"></a>' : '') +
      '<div class="review-body"><div class="ov-label">' + esc(title) + '</div><blockquote>' +
      String(r.szoveg).split(/\n{2,}/).map(function (p) { return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join('') + '</blockquote>' +
      '<div class="review-by">' + (r.szerzo ? '<b>' + esc(r.szerzo) + '</b>' : '') + (r.datum ? '<span>' + fmtShort(r.datum) + '</span>' : '') + '</div></div></section>';
  }

  function hasMatchPage(m) { return /\/match\//.test(m && m.mlsz || ''); }
  function lastPlayed(ms) { return ms.filter(score).sort(function (a, b) { return b.datum.localeCompare(a.datum); })[0]; }
  /* „Legfrissebb eredményünk”: a legutóbbi eredmény addig kiemelt, amíg a következő meccsnek nincs MLSZ-meccsoldala */
  function showLatest(ms) { var nx = nextMatch(ms); return !!lastPlayed(ms) && (!nx || !hasMatchPage(nx)); }
  function isExt(m) { return !score(m) && !!m.mlsz; }
  function matchUrl(m) { return isExt(m) ? m.mlsz : 'merkozes.html?fordulo=' + m.fordulo; }
  function tgt(m) { return isExt(m) ? ' target="_blank" rel="noopener"' : ''; }

  function details(m, single) {
    var res = result(m);
    var info = [];
    info.push(['Időpont', fmtLong(m.datum) + (m.ido ? ', ' + esc(m.ido) : '')]);
    if (m.helyszin) info.push(['Helyszín', esc(m.helyszin)]);
    if (m.felido) info.push(['Félidő', esc(m.felido.replace('-', '–'))]);
    if (m.jatekvezeto) info.push(['Játékvezető', esc(m.jatekvezeto) + (m.asszisztensek && m.asszisztensek.length ? '<br><span class="small">Asszisztensek: ' + m.asszisztensek.map(esc).join(', ') + '</span>' : '')]);
    var html = '<div class="md-body">';
    html += '<dl class="md-info">' + info.map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>'; }).join('') + '</dl>';
    if (m.megjegyzes) html += '<p class="md-note">' + esc(m.megjegyzes) + '</p>';
    if (m.kep && !(m.ertekeles && m.ertekeles.szoveg)) html += '<figure class="md-poster"><img src="' + esc(m.kep) + '" alt="" loading="lazy"></figure>';
    if (m.ertekeles && m.ertekeles.szoveg) html += review(m.ertekeles, 'Mérkőzés értékelése');
    var ev = events(m);
    if (ev) {
      html += '<div class="md-block"><h4>Gólok és lapok</h4><div class="ev-head"><span>' + esc(m.hazai) + '</span><span>' + esc(m.vendeg) + '</span></div><ol class="evlist">' + ev + '</ol></div>';
    } else if (res && res.our + res.their === 0) {
      html += '<p class="small">Gól nélküli mérkőzés.</p>';
    }
    if (m.kezdo && m.kezdo.length) {
      html += '<div class="md-cols"><div class="md-block"><h4>THSE kezdőcsapat</h4><ol class="lineup">' + m.kezdo.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ol>' +
        (m.edzo ? '<p class="small">Vezetőedző: ' + esc(m.edzo) + '</p>' : '') + '</div>';
      if (m.cserek && m.cserek.length) {
        html += '<div class="md-block"><h4>Cserék</h4><ul class="subs">' + m.cserek.map(function (c) {
          return '<li><span class="ev-min">' + c.perc + '\'</span><span><span class="in">▲ ' + esc(c.be) + '</span><span class="out">▼ ' + esc(c.ki) + '</span></span></li>';
        }).join('') + '</ul></div>';
      }
      html += '</div>';
    }
    if (!res) html += '<p class="small">A mérkőzés még nem került lejátszásra. Az időpont változhat.</p>';
    if (!single) html += '<div class="md-actions"><a class="button md-open" href="' + matchUrl(m) + '"' + tgt(m) + '>' + (isExt(m) ? 'Mérkőzés az MLSZ adatbankban ↗' : 'Mérkőzés oldala →') + '</a><button type="button" class="linkbtn" data-copy="' + matchUrl(m) + '">Link másolása</button>' + calButton(m) + '<span class="small" data-copied aria-live="polite"></span></div>';
    return html + '</div>';
  }

  function row(m, hl) {
    var res = result(m);
    var s = score(m);
    var mid = s ? '<span class="score">' + s[0] + '–' + s[1] + '</span>' : '<span class="score upcoming">' + esc(m.ido || '–') + '</span>';
    var badge = res ? '<span class="rbadge ' + res.r + '" title="' + RLABEL[res.r] + '">' + RSHORT[res.r] + '</span>' : '<span class="rbadge next" title="Hátralévő">–</span>';
    var hlLabel = hl === 'next' ? 'Következő mérkőzés' : hl === 'latest' ? 'Legfrissebb eredményünk' : '';
    return '<details class="mrow' + (res ? ' played r-' + res.r : ' upcoming') + (hl ? ' hl hl-' + hl : '') + '" id="fordulo-' + m.fordulo + '" data-item="' + (home(m) ? 'home' : 'away') + '" data-state="' + (res ? 'played' : 'upcoming') + '">' +
      '<summary>' + (hlLabel ? '<span class="hl-tag">' + hlLabel + '</span>' : '') + '<span class="mr-round"><b>' + m.fordulo + '.</b><span>forduló</span></span>' +
      '<span class="mr-date">' + fmtShort(m.datum) + '<span class="small">' + (home(m) ? 'Hazai' : 'Idegenben') + (m.ertekeles && m.ertekeles.szoveg ? '<span class="mr-rv">értékelés</span>' : '') + '</span></span>' +
      '<span class="match">' + team(m.hazai) + mid + team(m.vendeg) + '</span>' + badge +
      '<span class="mr-toggle" aria-hidden="true"></span></summary>' + details(m) + '</details>';
  }

  /* ---------- Összesítők ---------- */
  function summary(ms) {
    var st = { m: 0, gy: 0, d: 0, v: 0, lg: 0, kg: 0 }, scorers = {};
    ms.forEach(function (m) {
      var r = result(m); if (!r || m.elobol) return; // az élő közvetítésből átvett eredmény a hivatalos adatig nem számít a mérlegbe
      st.m++; st[r.r]++; st.lg += r.our; st.kg += r.their;
      (m.golok || []).forEach(function (g) { if (g.csapat === 'thse' && !g.ongol) scorers[g.jatekos] = (scorers[g.jatekos] || 0) + 1; });
    });
    st.scorers = Object.keys(scorers).map(function (k) { return [k, scorers[k]]; }).sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0], 'hu'); });
    return st;
  }
  function nextMatch(ms) {
    return ms.filter(function (m) { return !score(m); }).sort(function (a, b) { return a.datum.localeCompare(b.datum); })[0];
  }
  function form(ms) {
    return ms.filter(score).sort(function (a, b) { return b.datum.localeCompare(a.datum); }).slice(0, 5).reverse()
      .map(function (m) { var r = result(m); return '<a class="rbadge ' + r.r + '" href="' + matchUrl(m) + '"' + tgt(m) + ' title="' + esc(m.hazai + ' – ' + m.vendeg + ' ' + m.eredmeny) + '">' + RSHORT[r.r] + '</a>'; }).join('');
  }

  function renderOverview(box, d, ms) {
    var st = summary(ms), nx = nextMatch(ms);
    var rows = (d.tabella && d.tabella.sorok) || [], pos = -1;
    rows.forEach(function (r, k) { if (r.csapat === T) pos = k; });
    var pts = pos >= 0 ? rows[pos].p : st.gy * 3 + st.d;
    var pct = function (n) { return st.m ? (n / st.m * 100).toFixed(1) : 0; };
    var gd = st.lg - st.kg;
    var nextHtml = nx
      ? '<div class="ov-label">Következő mérkőzés' + (hasMatchPage(nx) ? ' <span class="ov-live">meccslap elérhető</span>' : '') + '</div>' +
        '<div class="ov-nx-date"><b>' + fmtShort(nx.datum) + '</b><span>' + (NAP[dateObj(nx.datum).getDay()]) + (nx.ido ? ' · ' + esc(nx.ido) : '') + '</span></div>' +
        '<div class="ov-nx-teams"><span class="' + (nx.hazai === T ? 'us' : '') + '">' + esc(nx.hazai) + '</span><i>vs</i><span class="' + (nx.vendeg === T ? 'us' : '') + '">' + esc(nx.vendeg) + '</span></div>' +
        '<div class="ov-nx-meta"><span>' + nx.fordulo + '. forduló</span><span>' + (home(nx) ? 'Hazai pálya' : 'Idegenben') + '</span>' + (nx.helyszin ? '<span>' + esc(nx.helyszin) + '</span>' : '') + '</div>' +
        '<div class="ov-nx-actions"><a class="ov-nx-link" href="' + matchUrl(nx) + '"' + tgt(nx) + '>' + (isExt(nx) ? 'Mérkőzés az MLSZ adatbankban ↗' : 'Mérkőzés adatlapja →') + '</a>' + calButton(nx, 'ov-nx-cal') + '</div>'
      : '<div class="ov-label">Idény vége</div><p>Az idény összes mérkőzése lejátszva.</p>';
    var max = st.scorers.length ? st.scorers[0][1] : 1;
    var lp = showLatest(ms) ? lastPlayed(ms) : null, spot = '';
    if (lp) {
      var ls = score(lp), lr = result(lp);
      spot = '<a class="spotlight ' + lr.r + '" href="' + matchUrl(lp) + '"><span class="spot-tag">Legfrissebb eredményünk</span>' +
        '<span class="spot-match"><span class="' + (lp.hazai === T ? 'us' : '') + '">' + esc(lp.hazai) + '</span><b>' + ls[0] + '–' + ls[1] + '</b><span class="' + (lp.vendeg === T ? 'us' : '') + '">' + esc(lp.vendeg) + '</span></span>' +
        '<span class="spot-meta">' + RLABEL[lr.r] + ' · ' + lp.fordulo + '. forduló · ' + fmtShort(lp.datum) + '</span><span class="spot-go">Részletek →</span></a>';
    }
    box.innerHTML = spot +
      '<div class="ov">' +
      '<article class="ov-panel ov-next">' + nextHtml + '</article>' +
      '<article class="ov-panel ov-record"><div class="ov-head"><div class="ov-label">Idénymérleg</div>' + (pos >= 0 ? '<span class="ov-pos">' + (pos + 1) + '. hely</span>' : '') + '</div>' +
        '<div class="ov-points"><b>' + pts + '</b><span>pont<br>' + st.m + ' mérkőzésből</span></div>' +
        '<div class="ov-wdl"><div class="gy"><b>' + st.gy + '</b><span>győzelem</span></div><div class="d"><b>' + st.d + '</b><span>döntetlen</span></div><div class="v"><b>' + st.v + '</b><span>vereség</span></div></div>' +
        '<div class="ov-bar" role="img" aria-label="' + st.gy + ' győzelem, ' + st.d + ' döntetlen, ' + st.v + ' vereség"><i class="gy" style="width:' + pct(st.gy) + '%"></i><i class="d" style="width:' + pct(st.d) + '%"></i><i class="v" style="width:' + pct(st.v) + '%"></i></div>' +
        '<div class="ov-goals"><div><b>' + st.lg + '</b><span>lőtt gól</span></div><div><b>' + st.kg + '</b><span>kapott gól</span></div><div><b>' + (gd > 0 ? '+' : '') + gd + '</b><span>gólkülönbség</span></div></div>' +
        '<div class="ov-form"><span>Utolsó 5</span><div>' + form(ms) + '</div></div></article>' +
      '<article class="ov-panel ov-scorers"><div class="ov-head"><div class="ov-label">Góllövőlista</div><span class="ov-pos">' + st.lg + ' gól</span></div>' +
        (st.scorers.length ? '<ol class="scorers">' + st.scorers.slice(0, 6).map(function (s, i) {
          return '<li' + (i === 0 ? ' class="top"' : '') + '><span class="sc-rank">' + (i + 1) + '</span><span class="sc-name">' + esc(s[0]) + '<i style="width:' + (s[1] / max * 100).toFixed(0) + '%"></i></span><b>' + s[1] + '</b></li>';
        }).join('') + '</ol>' : '<p class="small">Még nincs adat.</p>') + '</article>' +
      '</div>';
  }

  function renderTable(box, d) {
    var t = d.tabella; if (!t || !t.sorok) return;
    box.innerHTML = '<div class="tablewrap" tabindex="0" role="region" aria-label="Bajnoki tabella, vízszintesen görgethető"><table><caption>' + esc(d.ideny + ' · ' + d.bajnoksag + ' · ' + (t.cim || '')) + '</caption>' +
      '<thead><tr><th scope="col">H.</th><th scope="col">Csapat</th><th scope="col">M</th><th scope="col">Gy</th><th scope="col">D</th><th scope="col">V</th><th scope="col">Gól</th><th scope="col">GK</th><th scope="col">P</th></tr></thead><tbody>' +
      t.sorok.map(function (r, i) {
        var g = String(r.golok || '0-0').split(/[-–]/), gk = (+g[0]) - (+g[1]);
        return '<tr class="' + (r.csapat === T ? 'ours' : '') + '"><td>' + (i + 1) + '</td><td>' + esc(r.csapat) + '</td><td>' + r.m + '</td><td>' + r.gy + '</td><td>' + r.d + '</td><td>' + r.v + '</td><td>' + esc(String(r.golok).replace('-', '–')) + '</td><td>' + (gk > 0 ? '+' : '') + gk + '</td><td><b>' + r.p + '</b></td></tr>';
      }).join('') + '</tbody></table></div>' +
      (t.megjegyzes ? '<div class="notice">' + esc(t.megjegyzes) + '</div>' : '');
  }

  function renderList(box, ms) {
    var sorted = ms.slice().sort(function (a, b) { return a.fordulo - b.fordulo; });
    var nx = nextMatch(ms), latest = showLatest(ms) ? lastPlayed(ms) : null;
    var groups = [['Őszi szezon', []], ['Tavaszi szezon', []]];
    sorted.forEach(function (m) { var p = parts(m.datum); groups[p && p[1] <= 7 ? 1 : 0][1].push(m); });
    box.innerHTML = groups.filter(function (g) { return g[1].length; }).map(function (g) {
      return '<div class="mgroup" data-group><h3 class="mgroup-title">' + g[0] + ' <span class="small">' + g[1].length + ' mérkőzés</span></h3>' + g[1].map(function (m) { return row(m, m === nx ? 'next' : (latest && m === latest ? 'latest' : '')); }).join('') + '</div>';
    }).join('');
  }

  /* ---------- Szűrés, mély linkek ---------- */
  function setupFilters(root) {
    var tabs = root.querySelectorAll('[data-state-tab]'), place = root.querySelector('[data-place]'), q = root.querySelector('[data-q]'), count = root.querySelector('[data-mcount]');
    var state = 'all';
    var norm = function (s) { return s.toLocaleLowerCase('hu').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
    function apply() {
      var n = 0;
      root.querySelectorAll('.mrow').forEach(function (el) {
        var ok = (state === 'all' || el.dataset.state === state) && (!place || place.value === 'all' || el.dataset.item === place.value) &&
          (!q || norm(el.querySelector('summary').textContent).indexOf(norm(q.value.trim())) !== -1);
        el.hidden = !ok; if (ok) n++;
      });
      root.querySelectorAll('[data-group]').forEach(function (g) { g.hidden = !g.querySelector('.mrow:not([hidden])'); });
      if (count) count.textContent = n + ' mérkőzés' + (n === 0 ? ' – próbálj más szűrést.' : '');
    }
    tabs.forEach(function (b) {
      b.addEventListener('click', function () {
        state = b.getAttribute('data-state-tab');
        tabs.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        apply();
      });
    });
    if (place) place.addEventListener('change', apply);
    if (q) q.addEventListener('input', apply);
    root.querySelector('[data-expand]') && root.querySelector('[data-expand]').addEventListener('click', function (e) {
      var open = e.currentTarget.getAttribute('aria-pressed') !== 'true';
      e.currentTarget.setAttribute('aria-pressed', String(open));
      e.currentTarget.textContent = open ? 'Összes becsukása' : 'Összes kinyitása';
      root.querySelectorAll('.mrow:not([hidden])').forEach(function (d) { d.open = open; });
    });
    apply();
  }
  function openHash() {
    var m = location.hash.match(/^#fordulo-(\d+)$/); if (!m) return;
    var el = document.getElementById('fordulo-' + m[1]); if (!el) return;
    el.hidden = false; if (el.parentNode) el.parentNode.hidden = false;
    el.open = true; el.scrollIntoView({ block: 'start' });
    el.classList.add('flash'); setTimeout(function () { el.classList.remove('flash'); }, 1600);
  }
  var canShare = !!navigator.share && window.matchMedia && matchMedia('(pointer: coarse)').matches;
  function setupCopy(root) {
    if (canShare) root.querySelectorAll('[data-copy]').forEach(function (b) { b.textContent = 'Megosztás'; });
    root.addEventListener('click', function (e) {
      var a = e.target.closest('[data-copy]'); if (!a) return;
      e.preventDefault();
      var url = new URL(a.getAttribute('data-copy'), location.href).href;
      if (canShare) { navigator.share({ title: document.title, url: url }).catch(function () {}); return; }
      var out = a.parentNode.querySelector('[data-copied]');
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { out.textContent = 'Link másolva.'; }, function () { out.textContent = url; });
    });
  }

  /* ---------- Naptárba (.ics, Androidon Google Naptár) ---------- */
  function calTimes(m) {
    var p = parts(m.datum), t = String(m.ido || '').match(/^(\d{1,2}):(\d{2})/);
    if (!p) return null;
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var f = function (o) { return o.getFullYear() + pad(o.getMonth() + 1) + pad(o.getDate()) + 'T' + pad(o.getHours()) + pad(o.getMinutes()) + '00'; };
    if (!t) return { start: f(new Date(p[0], p[1] - 1, p[2])).slice(0, 8), end: f(new Date(p[0], p[1] - 1, p[2] + 1)).slice(0, 8), allDay: true };
    var start = new Date(p[0], p[1] - 1, p[2], +t[1], +t[2]);
    return { start: f(start), end: f(new Date(p[0], p[1] - 1, p[2], +t[1] + 2, +t[2])), allDay: false };
  }
  function calButton(m, cls) {
    if (score(m) || !calTimes(m)) return '';
    return '<button type="button" class="' + (cls || 'linkbtn') + '" data-cal="' + m.fordulo + '">Naptárba</button>';
  }
  function addToCalendar(m) {
    var c = calTimes(m);
    var title = m.hazai + ' – ' + m.vendeg, loc = m.helyszin || '';
    var desc = m.fordulo + '. forduló' + (m.megjegyzes ? '. ' + m.megjegyzes : '') + '\n' + new URL('merkozesek.html#fordulo-' + m.fordulo, location.href).href;
    if (/Android/i.test(navigator.userAgent)) {
      window.open('https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(title) + '&dates=' + c.start + '/' + c.end +
        (c.allDay ? '' : '&ctz=Europe/Budapest') + '&details=' + encodeURIComponent(desc) + '&location=' + encodeURIComponent(loc), '_blank', 'noopener');
      return;
    }
    var e = function (v) { return String(v).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); };
    var dt = function (k, v) { return c.allDay ? k + ';VALUE=DATE:' + v : k + ';TZID=Europe/Budapest:' + v; };
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//THSE//taktaharkanyise.hu//HU', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VTIMEZONE', 'TZID:Europe/Budapest',
      'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
      'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
      'END:VTIMEZONE',
      'BEGIN:VEVENT', 'UID:thse-' + m.datum + '-' + m.fordulo + '@taktaharkanyise.hu',
      'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''),
      dt('DTSTART', c.start), dt('DTEND', c.end),
      'SUMMARY:' + e(title), 'DESCRIPTION:' + e(desc), 'LOCATION:' + e(loc),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(title), 'TRIGGER:-PT2H', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    var url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    var a = document.createElement('a'); a.href = url; a.download = 'thse-' + m.fordulo + '-fordulo.ics';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function setupCalendar(ms) {
    if (setupCalendar.done) return; setupCalendar.done = true;
    document.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-cal]'); if (!b) return;
      var n = +b.getAttribute('data-cal'), m = ms.filter(function (x) { return x.fordulo === n; })[0];
      if (m) { ev.preventDefault(); addToCalendar(m); }
    });
  }


  /* ---------- Egy mérkőzés saját oldala (merkozes.html?fordulo=N) ---------- */
  function renderSingle(box, d, ms) {
    var n = parseInt(new URLSearchParams(location.search).get('fordulo') || (location.hash.match(/fordulo-(\d+)/) || [])[1], 10);
    var sorted = ms.slice().sort(function (a, b) { return a.fordulo - b.fordulo; });
    var i = -1; sorted.forEach(function (m, k) { if (m.fordulo === n) i = k; });
    if (i < 0) { box.innerHTML = '<p>Ez a mérkőzés nem található. <a href="merkozesek.html">Vissza az összes mérkőzéshez →</a></p>'; return; }
    var m = sorted[i], s = score(m), res = result(m);
    var title = m.hazai + ' – ' + m.vendeg;
    document.title = title + (s ? ' ' + s[0] + '–' + s[1] : '') + ' · THSE';
    var eb = document.querySelector('[data-mh-eyebrow]'), h1 = document.querySelector('[data-mh-title]'), sub = document.querySelector('[data-mh-sub]');
    if (eb) eb.textContent = (d.ideny || '') + ' · ' + m.fordulo + '. forduló';
    if (h1) h1.innerHTML = '<span class="mh-team' + (m.hazai === T ? ' us' : '') + '">' + esc(m.hazai) + '</span>' +
      '<span class="mh-score' + (s ? '' : ' upcoming') + '">' + (s ? s[0] + '–' + s[1] : esc(m.ido || 'vs')) + '</span>' +
      '<span class="mh-team' + (m.vendeg === T ? ' us' : '') + '">' + esc(m.vendeg) + '</span>';
    if (sub) sub.innerHTML = fmtLong(m.datum) + (m.ido ? ', ' + esc(m.ido) : '') + (m.helyszin ? ' · ' + esc(m.helyszin) : '') + (res ? ' · <span class="rbadge ' + res.r + '">' + RLABEL[res.r] + '</span>' : '');
    var prev = sorted[i - 1], next = sorted[i + 1];
    var nav = function (x, lbl, cls) { return x ? '<a class="mh-nav ' + cls + '" href="' + matchUrl(x) + '"' + tgt(x) + '><span>' + lbl + ' · ' + x.fordulo + '. forduló</span><b>' + esc(x.hazai + ' – ' + x.vendeg) + (score(x) ? ' ' + score(x).join('–') : '') + '</b></a>' : '<span></span>'; };
    box.innerHTML = '<div class="single">' + details(m, true) + '</div>' +
      '<div class="md-actions single-actions">' + calButton(m, 'button') + '<button type="button" class="button outline dark" data-copy="' + matchUrl(m) + '">Link másolása</button><span class="small" data-copied aria-live="polite"></span><a class="cardlink" href="merkozesek.html">Összes mérkőzés →</a></div>' +
      '<nav class="mh-navs" aria-label="Szomszédos mérkőzések">' + nav(prev, '← Előző', 'prev') + nav(next, 'Következő →', 'next') + '</nav>';
    setupCopy(box);
  }

  /* ---------- Főoldal ---------- */
  function renderRecent(box, ms) {
    var n = parseInt(box.getAttribute('data-recent'), 10) || 3;
    var list = ms.filter(score).sort(function (a, b) { return b.datum.localeCompare(a.datum); }).slice(0, n);
    box.innerHTML = '<ol class="rs">' + list.map(function (m) {
      var s = score(m), r = result(m), p = parts(m.datum);
      return '<li><a class="rs-row ' + r.r + '" href="' + matchUrl(m) + '"' + tgt(m) + '>' +
        '<span class="rs-date"><b>' + p[2] + '</b>' + HONAP[p[1] - 1] + '</span>' +
        '<span class="rs-teams"><span class="' + (home(m) ? 'us' : '') + '">' + esc(m.hazai) + '</span><span class="' + (home(m) ? '' : 'us') + '">' + esc(m.vendeg) + '</span></span>' +
        '<span class="rs-score"><span>' + s[0] + '</span><span>' + s[1] + '</span></span>' +
        '<span class="rs-res" title="' + RLABEL[r.r] + '">' + RSHORT[r.r] + '</span>' +
        '<span class="rs-meta">' + m.fordulo + '. ford. · ' + (home(m) ? 'hazai' : 'idegen') + '</span></a></li>';
    }).join('') + '</ol>';
  }
  function renderNext(box, ms) {
    var nx = nextMatch(ms);
    if (!nx) { box.innerHTML = '<p class="hx-label">Idény vége</p><p class="hx-next-when">Az idény összes mérkőzése lejátszva.</p><a class="hx-next-link" href="merkozesek.html">Eredmények</a>'; return; }
    var now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var days = Math.round((dateObj(nx.datum) - today) / 864e5);
    var cd = days <= 0 ? 'Ma' : days === 1 ? 'Holnap' : '<b>' + days + '</b> nap múlva';
    box.innerHTML = '<div class="hx-next-top"><p class="hx-label">Következő mérkőzés</p><p class="hx-count">' + cd + '</p></div>' +
      '<p class="hx-next-teams"><b class="' + (home(nx) ? 'us' : '') + '">' + esc(nx.hazai) + '</b><i>vs</i><b class="' + (home(nx) ? '' : 'us') + '">' + esc(nx.vendeg) + '</b></p>' +
      '<p class="hx-next-when">' + fmtLong(nx.datum) + (nx.ido ? ' · ' + esc(nx.ido) : '') + '</p>' +
      '<p class="hx-next-meta">' + nx.fordulo + '. forduló · ' + (home(nx) ? 'Hazai pálya' : 'Idegenben') + (nx.helyszin ? ' · ' + esc(nx.helyszin) : '') + '</p>' +
      '<div class="hx-next-links"><a class="hx-next-link" href="' + matchUrl(nx) + '"' + tgt(nx) + '>Mérkőzés adatlapja' + (isExt(nx) ? ' ↗' : '') + '</a>' + calButton(nx, 'hx-next-link hx-cal') + '</div>';
  }
  function renderMiniTable(box, d) {
    var t = d.tabella || {}, rows = t.sorok || [];
    if (!rows.length) { box.hidden = true; return; }
    var i = 0; rows.forEach(function (r, k) { if (r.csapat === T) i = k; });
    var from = Math.max(0, Math.min(i - 2, rows.length - 5)), sl = rows.slice(from, from + 5);
    box.innerHTML = '<div class="mt-head"><h3>Tabella</h3><span>' + esc(t.cim || '') + '</span></div>' +
      '<table class="mt"><thead><tr><th scope="col">#</th><th scope="col">Csapat</th><th scope="col">M</th><th scope="col">GK</th><th scope="col">P</th></tr></thead><tbody>' +
      sl.map(function (r, k) {
        var g = String(r.golok || '').split(/[-–:]/), gk = g.length === 2 ? (+g[0] - +g[1]) : '';
        return '<tr' + (r.csapat === T ? ' class="us"' : '') + '><td>' + (from + k + 1) + '</td><td>' + esc(r.csapat) + '</td><td>' + r.m + '</td><td>' + (gk > 0 ? '+' : '') + gk + '</td><td><b>' + r.p + '</b></td></tr>';
      }).join('') + '</tbody></table><a class="hs-more" href="merkozesek.html#tabella">Teljes tabella</a>';
  }
  function renderStatbar(box, d, ms) {
    var rows = (d.tabella && d.tabella.sorok) || [], i = -1;
    rows.forEach(function (r, k) { if (r.csapat === T) i = k; });
    var st = summary(ms), r = rows[i];
    box.innerHTML = '<div class="stat"><b>' + (i + 1) + '.</b><span>helyezés</span></div><div class="stat"><b>' + (r ? r.p : '–') + '</b><span>pont</span></div>' +
      '<div class="stat"><b>' + st.gy + '</b><span>győzelem</span></div><div class="stat"><b>' + st.lg + '</b><span>szerzett gól</span></div>';
  }

  /* A lefújt, de még hivatalos eredmény nélküli meccs adatai az élő közvetítésből (assets/elo) */
  function eloEredmeny(d) {
    var most = Date.now(), fuggo = (d.merkozesek || []).filter(function (m) { var o = dateObj(m.datum); return !score(m) && o && o <= most && most - o < 9 * 864e5; });
    if (!window.ThseEloElso || !(fuggo.length || window.ThseElo.mod === 'demo')) return d;
    return Promise.race([window.ThseEloElso, new Promise(function (ok) { setTimeout(function () { ok([]); }, 2500); })]).then(function (l) {
      l.forEach(function (e) {
        if (e.fazis !== 'vege' || !e.fordulo) return;
        d.merkozesek = d.merkozesek.map(function (m) { return m.fordulo === e.fordulo && !score(m) && m.hazai === e.hazai && m.vendeg === e.vendeg ? window.ThseElo.jsonba(e, m) : m; });
      });
      return d;
    });
  }

  function run() {
    var list = document.querySelector('[data-matches]'), recent = document.querySelector('[data-recent]'), stat = document.querySelector('[data-statbar]');
    var next = document.querySelector('[data-next]'), fm = document.querySelector('[data-form]'), mini = document.querySelector('[data-minitable]');
    var single = document.querySelector('[data-match-single]');
    if (!list && !recent && !stat && !next && !single) return;
    fetch('data/merkozesek.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(eloEredmeny).then(function (d) {
      var ms = d.merkozesek || [];
      setupCalendar(ms);
      if (list) {
        var ov = document.querySelector('[data-overview]'), tb = document.querySelector('[data-table]');
        if (ov) renderOverview(ov, d, ms);
        if (tb) renderTable(tb, d);
        var sr = document.querySelector('[data-season-review]');
        if (sr && d.szezon_ertekeles && d.szezon_ertekeles.szoveg) { sr.innerHTML = '<div class="wrap">' + review(d.szezon_ertekeles, d.szezon_ertekeles.cim || 'Szezonértékelés') + '</div>'; sr.hidden = false; }
        renderList(list, ms);
        var root = document.querySelector('[data-match-root]') || document;
        setupFilters(root); setupCopy(root); openHash();
        window.addEventListener('hashchange', openHash);
        document.querySelectorAll('[data-updated]').forEach(function (el) { el.textContent = fmtShort(d.frissitve); });
      }
      if (single) renderSingle(single, d, ms);
      if (recent) renderRecent(recent, ms);
      if (stat) renderStatbar(stat, d, ms);
      if (next) renderNext(next, ms);
      if (fm) fm.innerHTML = form(ms);
      if (mini) renderMiniTable(mini, d);
    }).catch(function () {
      if (list) list.innerHTML = '<p>A mérkőzések betöltése most nem sikerült. Kérjük, frissítsd az oldalt.</p>';
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
