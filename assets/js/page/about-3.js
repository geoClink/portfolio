// Moved out of about.html so the site's CSP can drop 'unsafe-inline'.
document.querySelectorAll('.timeline-card').forEach(function (card) {
    var clips = card.querySelectorAll('.tl-clip video');
    var toggle = card.querySelector('.timeline-toggle');
    if (!clips.length) return;
    new MutationObserver(function () {
        var open = toggle.getAttribute('aria-expanded') === 'true';
        clips.forEach(function (v) { if (open) { v.play().catch(function () {}); } else { v.pause(); } });
    }).observe(toggle, { attributes: true, attributeFilter: ['aria-expanded'] });
});
