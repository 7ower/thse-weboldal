/* A szerkeszthető tartalmak (data/*.json) megjelenítése – a Pages CMS ezeket a fájlokat szerkeszti. */
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function textToHtml(s) {
    return String(s || '').split(/\n{2,}/).map(function (p) {
      return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>';
    }).join('');
  }
  function isExternal(url) { return /^https?:\/\//i.test(url || ''); }
  function fmtDate(d) {
    if (!d) return '';
    var m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[1] + '.' + m[2] + '.' + m[3] + '.' : String(d);
  }
  function getJSON(path) {
    return fetch(path, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(path);
      return r.json();
    });
  }
  var here = (location.pathname.split('/').pop() || 'index.html');
  if (here === 'merkozes.html') here = 'merkozesek.html';

  /* ---- Menü ---- */
  function renderMenu(data) {
    var items = (data && data.items) || [];
    var nav = document.getElementById('main-nav');
    if (nav) {
      nav.innerHTML = items.filter(function (it) { return it.active !== false; }).map(function (it) {
        var cur = it.url === here ? ' aria-current="page"' : '';
        var cls = it.highlight ? ' class="navbal"' : '';
        var ext = isExternal(it.url) ? ' target="_blank" rel="noopener"' : '';
        return '<a href="' + esc(it.url) + '"' + cls + cur + ext + '>' + esc(it.title) + '</a>';
      }).join('');
    }
    // menüponthoz kötött elemek (lábléc-link, kártyák, űrlap-opciók): csak akkor látszanak, ha a menüpont aktív
    document.querySelectorAll('[data-menu-link]').forEach(function (el) {
      var url = el.getAttribute('data-menu-link');
      var it = items.filter(function (x) { return x.url === url; })[0];
      var on = !!(it && it.active !== false);
      if (on) { el.hidden = false; if ('disabled' in el) el.disabled = false; }
      else if (el.tagName === 'OPTION') { el.remove(); }
      else { el.hidden = true; }
    });
  }

  /* ---- Kiemelt hír (főoldal) ---- */
  function renderFeatured(f) {
    var box = document.querySelector('[data-featured]');
    if (!box) return;
    if (!f || f.active === false) { box.hidden = true; return; }
    var facts = (f.facts || []).filter(function (x) { return x && (x.label || x.value); });
    box.innerHTML =
      '<div class="wrap"><div class="sectionhead"><div><div class="eyebrow">Friss</div><h2 id="aktualis">' + esc(f.section_title || 'Aktuális hírek') + '</h2></div></div>' +
      '<article class="balcard"><div class="balcard-text">' +
      (f.tag ? '<span class="baltag">' + esc(f.tag) + '</span>' : '') +
      '<h3>' + esc(f.title) + '</h3>' + textToHtml(f.text) +
      (facts.length ? '<dl class="balfacts">' + facts.map(function (x) {
        return '<div><dt>' + esc(x.label) + '</dt><dd>' + esc(x.value) + '</dd></div>';
      }).join('') + '</dl>' : '') +
      (f.button_url ? '<a href="' + esc(f.button_url) + '" class="button gold">' + esc(f.button_text || 'Részletek →') + '</a>' : '') +
      '</div>' +
      (f.image ? '<div class="balcard-art"><img src="' + esc(f.image) + '" alt="" loading="lazy"></div>' : '') +
      '</article></div>';
    box.hidden = false;
  }

  /* ---- Hírek ---- */
  function card(p) {
    var ext = isExternal(p.link);
    var lt = p.link_text || (ext ? 'Megnyitás ↗' : 'Részletek →');
    // forrásmegjelölő linkek elrejtése (pl. „Eredeti forrás ↗”)
    if (/forrás/i.test(lt)) p = Object.assign({}, p, { link: '' });
    return '<article class="card" data-item="' + esc(p.category || 'Egyéb') + '">' +
      (p.image ? '<img class="cardimg" src="' + esc(p.image) + '" alt="" loading="lazy">' : '') +
      (p.category ? '<span class="tag">' + esc(p.category) + '</span>' : '') +
      (p.date ? '<p class="small">' + esc(fmtDate(p.date)) + '</p>' : '') +
      '<h3>' + esc(p.title) + '</h3>' + textToHtml(p.text) +
      (p.link ? '<a href="' + esc(p.link) + '" class="cardlink"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' + esc(lt) + '</a>' : '') +
      '</article>';
  }
  function renderNews(data) {
    var posts = ((data && data.posts) || []).filter(function (p) { return p.active !== false; })
      .sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    document.querySelectorAll('[data-news]').forEach(function (box) {
      var limit = parseInt(box.getAttribute('data-news'), 10);
      var list = isNaN(limit) ? posts : posts.slice(0, limit);
      box.innerHTML = list.length ? list.map(card).join('') : '<p>Jelenleg nincs megjeleníthető hír.</p>';
    });
    var sel = document.querySelector('[data-filter]');
    if (sel) {
      var cats = [];
      posts.forEach(function (p) { if (p.category && cats.indexOf(p.category) === -1) cats.push(p.category); });
      sel.innerHTML = '<option value="all">Mind</option>' + cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
    }
    if (window.thseRefreshFilter) window.thseRefreshFilter();
  }

  function run() {
    if (document.getElementById('main-nav') || document.querySelector('[data-menu-link]')) {
      getJSON('data/menu.json').then(renderMenu).catch(function () {});
    }
    if (document.querySelector('[data-featured]')) {
      getJSON('data/kiemeles.json').then(renderFeatured).catch(function () {});
    }
    if (document.querySelector('[data-news]')) {
      getJSON('data/hirek.json').then(renderNews).catch(function () {});
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
