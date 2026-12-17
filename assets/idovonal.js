/* Interaktív idővonal – Egyesület oldal */
(function () {
  'use strict';
  var tl = document.querySelector('.timeline');
  if (!tl) return;
  var items = [].slice.call(tl.querySelectorAll('.tl-item'));
  var links = [].slice.call(document.querySelectorAll('.tl-years a'));
  var chips = [].slice.call(document.querySelectorAll('.tl-chip'));
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  tl.classList.add('tl-js');

  /* Kinyitható kártyák */
  items.forEach(function (it, i) {
    var card = it.querySelector('.tl-card');
    var more = it.querySelector('.tl-more');
    if (!more) return;
    more.id = more.id || 'tl-more-' + i;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tl-toggle';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', more.id);
    btn.innerHTML = '<span>Részletek</span><i aria-hidden="true">+</i>';
    card.insertBefore(btn, more);
    card.addEventListener('click', function (e) {
      if (e.target.closest('a')) return;
      setOpen(it, !it.classList.contains('open'));
    });
  });
  function setOpen(it, open) {
    it.classList.toggle('open', open);
    var b = it.querySelector('.tl-toggle');
    if (b) {
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      b.firstChild.textContent = open ? 'Kevesebb' : 'Részletek';
    }
  }

  /* Megjelenés görgetéskor */
  if ('IntersectionObserver' in window && !reduce) {
    tl.classList.add('tl-anim');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -12% 0px' });
    items.forEach(function (it) { io.observe(it); });
  }

  /* Haladásjelző vonal + aktív évszám */
  var ticking = false;
  function update() {
    ticking = false;
    var r = tl.getBoundingClientRect();
    var mid = window.innerHeight * 0.55;
    var p = Math.max(0, Math.min(1, (mid - r.top) / r.height));
    tl.style.setProperty('--p', p.toFixed(4));
    var active = null;
    items.forEach(function (it) {
      if (it.classList.contains('tl-off')) return;
      if (it.getBoundingClientRect().top < mid) active = it;
    });
    items.forEach(function (it) { it.classList.toggle('reached', !!active && it.getBoundingClientRect().top < mid && !it.classList.contains('tl-off')); });
    var id = active ? active.id : '';
    links.forEach(function (a) {
      var t = document.getElementById(a.getAttribute('href').slice(1));
      var on = active && t && !t.classList.contains('tl-off') && (t === active || (t.compareDocumentPosition(active) & 4 && !nextLinkedBefore(t, active)));
      a.classList.toggle('active', !!on);
      if (on) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
    });
  }
  // igaz, ha t és active között van másik évszámhoz kötött elem (akkor az a későbbi link az aktív)
  var linked = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
  function nextLinkedBefore(t, active) {
    var i = linked.indexOf(t);
    for (var j = i + 1; j < linked.length; j++) {
      var n = linked[j];
      if (n && !n.classList.contains('tl-off') && (n === active || (n.compareDocumentPosition(active) & 4))) return true;
    }
    return false;
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();

  /* Évszám-navigáció */
  links.forEach(function (a) {
    a.addEventListener('click', function (e) {
      var t = document.getElementById(a.getAttribute('href').slice(1));
      if (!t) return;
      e.preventDefault();
      if (t.classList.contains('tl-off')) applyFilter('mind');
      t.classList.add('in');
      setOpen(t, true);
      var top = t.getBoundingClientRect().top + window.pageYOffset - window.innerHeight * 0.3;
      window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
      t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash');
      var b = t.querySelector('.tl-toggle'); if (b) b.focus({ preventScroll: true });
      if (history.replaceState) history.replaceState(null, '', '#' + t.id);
    });
  });

  /* Szűrés */
  function applyFilter(f) {
    chips.forEach(function (c) { c.setAttribute('aria-pressed', c.dataset.filter === f ? 'true' : 'false'); });
    items.forEach(function (it) {
      var off = f !== 'mind' && it.dataset.cat !== f;
      it.classList.toggle('tl-off', off);
      if (!off) it.classList.add('in');
    });
    var k = 0;
    items.forEach(function (it) { if (!it.classList.contains('tl-off')) it.classList.toggle('r', k++ % 2 === 1); });
    onScroll();
  }
  chips.forEach(function (c) { c.addEventListener('click', function () { applyFilter(c.dataset.filter); }); });

  /* Közvetlen link (#tl-…) megnyitása */
  if (/^#tl-/.test(location.hash)) {
    var h = document.getElementById(location.hash.slice(1));
    if (h && h.classList.contains('tl-item')) { h.classList.add('in'); setOpen(h, true); }
  }
})();
