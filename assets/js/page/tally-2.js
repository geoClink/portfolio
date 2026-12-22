// Moved out of tally.html so the site's CSP can drop 'unsafe-inline'.
// See It Work: one clip at a time. Plays in turn while on screen; picking a clip jumps to it.
(function () {
  var root = document.querySelector('[data-demo]');
  if (!root) return;
  var tabs = root.querySelectorAll('[role="tab"]');
  var media = root.querySelectorAll('.tally-demo-media');
  function box(m) { return m.closest('.tally-demo-phone') || m; }
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var current = 0, visible = false, timer = null;

  function progress(p) { tabs[current].style.setProperty('--p', p); }
  function next() { show((current + 1) % media.length); }
  function play() {
    clearTimeout(timer);
    var m = media[current];
    if (!visible) return;
    if (m.tagName === 'VIDEO') {
      if (!m.src) { m.src = m.dataset.src; m.load(); }
      if (reduce) { m.controls = true; return; }
      m.play().catch(function () {});
    } else if (!reduce) {
      var start = Date.now();
      (function tick() {
        var p = Math.min(1, (Date.now() - start) / 5000);
        progress(p);
        if (p < 1) timer = setTimeout(tick, 100); else next();
      })();
    }
  }
  function show(i) {
    media[current].tagName === 'VIDEO' && media[current].pause();
    clearTimeout(timer);
    progress(0);
    tabs[current].setAttribute('aria-selected', 'false');
    box(media[current]).hidden = true;
    current = i;
    tabs[i].setAttribute('aria-selected', 'true');
    box(media[i]).hidden = false;
    if (media[i].tagName === 'VIDEO') media[i].currentTime = 0;
    root.querySelector('.tally-demo-stage').setAttribute('aria-labelledby', tabs[i].id);
    play();
  }
  media.forEach(function (m) {
    if (m.tagName !== 'VIDEO') return;
    m.addEventListener('timeupdate', function () { if (m.duration) progress(m.currentTime / m.duration); });
    m.addEventListener('ended', next);
  });
  tabs.forEach(function (t, i) { t.addEventListener('click', function () { show(i); }); });
  root.querySelector('[role="tablist"]').addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    var d = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : -1;
    show((current + d + media.length) % media.length);
    tabs[current].focus();
  });
  if (!('IntersectionObserver' in window)) { visible = true; play(); return; }
  new IntersectionObserver(function (entries) {
    visible = entries[0].isIntersecting;
    if (visible) play();
    else { clearTimeout(timer); if (media[current].tagName === 'VIDEO') media[current].pause(); }
  }, { threshold: 0.35 }).observe(root);
})();
