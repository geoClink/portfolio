// Moved out of tally.html so the site's CSP can drop 'unsafe-inline'.
// Load and play the landing-page recordings only when they scroll into view (keeps the page fast on mobile).
(function () {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var vids = document.querySelectorAll('video.lazy-video');
  if (!('IntersectionObserver' in window)) { vids.forEach(function (v) { v.src = v.dataset.src; }); return; }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting) {
        if (!v.src) { v.src = v.dataset.src; v.load(); }
        if (v.dataset.rate) { v.defaultPlaybackRate = v.playbackRate = Number(v.dataset.rate); }
        if (!reduce) v.play().catch(function () {});
      } else if (!v.paused) { v.pause(); }
    });
  }, { rootMargin: '200px 0px' });
  vids.forEach(function (v) {
    if (reduce) v.controls = true;
    // Slowed recordings: browsers reset the rate when a new source loads, so set it again once it has.
    if (v.dataset.rate) v.addEventListener('loadedmetadata', function () { v.playbackRate = Number(v.dataset.rate); });
    io.observe(v);
  });
})();
