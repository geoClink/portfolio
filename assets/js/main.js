document.addEventListener('DOMContentLoaded', function () {
    var header = document.getElementById('header');
    if (header) {
        window.addEventListener('scroll', function () {
            if (window.scrollY > 40) {
                header.classList.add('scrolled');
            } else {
                header.classList.remove('scrolled');
            }
        }, { passive: true });
    }

    var menuBtn = document.getElementById('menuToggle');
    var sidebarMenu = document.getElementById('sidebarMenu');
    var menuOverlay = document.getElementById('menuOverlay');

    if (menuBtn && sidebarMenu) {
        var currentPage = window.location.pathname.split('/').pop() || 'index.html';
        sidebarMenu.querySelectorAll('a').forEach(function (link) {
            var href = link.getAttribute('href');
            if (href === currentPage || (currentPage === '' && href === 'index.html')) {
                link.classList.add('active');
            }
        });

        function closeMenu() {
            sidebarMenu.classList.add('closing');
            menuBtn.classList.remove('open');
            document.body.style.overflow = '';
            if (menuOverlay) menuOverlay.classList.remove('visible');
            setTimeout(function () {
                sidebarMenu.classList.remove('visible');
                sidebarMenu.classList.remove('closing');
            }, 320);
        }

        menuBtn.addEventListener('click', function (e) {
            e.preventDefault();
            if (sidebarMenu.classList.contains('visible')) {
                closeMenu();
            } else {
                sidebarMenu.classList.remove('closing');
                sidebarMenu.classList.add('visible');
                menuBtn.classList.add('open');
                document.body.style.overflow = 'hidden';
                if (menuOverlay) menuOverlay.classList.add('visible');
            }
        });

        sidebarMenu.addEventListener('click', function () {
            closeMenu();
        });

        if (menuOverlay) {
            menuOverlay.addEventListener('click', function () {
                closeMenu();
            });
        }
    }

    document.body.classList.remove('is-preload');

    // Scroll reveal
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const revealSelectors = [
            '.project',
            '.cs-card',
            '.case-section',
            '.platform-card',
            '.about-section',
            '.timeline-card',
            '.belief-card',
            '.resume-section > li',
            '.appstore-app',
            '.contrib-item'
        ].join(', ');

        const revealEls = document.querySelectorAll(revealSelectors);

        revealEls.forEach(function (el, i) {
            const rect = el.getBoundingClientRect();
            if (rect.top < window.innerHeight && rect.bottom > 0) return;
            el.classList.add('sr-hidden');
            // Stagger siblings in the same parent
            const siblings = el.parentElement.querySelectorAll(':scope > .sr-hidden');
            const idx = Array.from(siblings).indexOf(el);
            el.style.transitionDelay = (idx * 0.07) + 's';
        });

        const observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add('sr-visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0, rootMargin: '0px 0px 10% 0px' }); // start as soon as an edge is about to enter: tall sections used to need 8% of their height on screen first

        revealEls.forEach(function (el) { observer.observe(el); });
    }

    // Drag-to-scroll for horizontal galleries (fixes Windows mouse-only users)
    document.querySelectorAll('.screenshot-scroll-track, .sb-scroll-track').forEach(function (track) {
        var isDown = false;
        var startX, startLeft;

        track.addEventListener('mousedown', function (e) {
            isDown = true;
            startX = e.pageX;
            startLeft = track.scrollLeft;
            track.style.cursor = 'grabbing';
            track.style.userSelect = 'none';
        });

        document.addEventListener('mouseup', function () {
            if (!isDown) return;
            isDown = false;
            track.style.cursor = '';
            track.style.userSelect = '';
        });

        document.addEventListener('mousemove', function (e) {
            if (!isDown) return;
            e.preventDefault();
            track.scrollLeft = startLeft - (e.pageX - startX);
        });

        // Restore default cursor if mouse leaves window while dragging
        document.addEventListener('mouseleave', function () {
            if (!isDown) return;
            isDown = false;
            track.style.cursor = '';
            track.style.userSelect = '';
        });
    });
});

// Restore page visibility when navigating back (bfcache restores page-leaving/is-preload state)
window.addEventListener('pageshow', function (e) {
    if (e.persisted) {
        document.body.classList.remove('is-preload', 'page-leaving');
    }
});

// Page transitions
document.querySelectorAll('a[href]').forEach(function (link) {
    var href = link.getAttribute('href');
    if (!href || href.startsWith('http') || href.startsWith('#') || href.startsWith('mailto') || href.startsWith('tel:') || href.startsWith('javascript') || link.hasAttribute('download') || link.getAttribute('target') === '_blank') return;
    link.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        var dest = href;
        document.body.classList.add('page-leaving');
        setTimeout(function () { window.location.href = dest; }, 210);
    });
});

// Screenshot lightbox
function openLightbox(el) {
    var img = el.querySelector('img');
    if (!img) return;

    var overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.88);display:flex;align-items:center;justify-content:center;padding:24px;cursor:zoom-out;';

    var image = document.createElement('img');
    image.src = img.src;
    image.alt = img.alt;
    image.style.cssText = 'max-width:100%;max-height:100%;border-radius:8px;box-shadow:0 8px 48px rgba(0,0,0,0.5);';

    overlay.appendChild(image);
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';

    function close() {
        document.body.removeChild(overlay);
        document.body.style.overflow = '';
        document.removeEventListener('keydown', onKey);
    }

    function onKey(e) { if (e.key === 'Escape') close(); }

    overlay.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
}

// Sideways-scrolling strips (screenshot rows, galleries) must be reachable by keyboard (WCAG 2.1.1):
// any box that scrolls and holds nothing focusable becomes a focusable, named region, and stops being
// one when a wider window shows everything. Runs on load and after resizes.
(function () {
    var FOCUSABLE = 'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])';
    function scrolls(el) {
        var cs = getComputedStyle(el);
        return (/(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1) ||
            (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1 && el !== document.body);
    }
    function label(el) {
        var section = el.closest('section, article, .case-section') || el.parentElement;
        var h = section && section.querySelector('h1, h2, h3, h4');
        return (h ? h.textContent.trim().replace(/\s+/g, ' ') + ': ' : '') + 'scrolls sideways';
    }
    function mark() {
        document.querySelectorAll('[data-scroll-focus]').forEach(function (el) {
            if (!scrolls(el)) {
                var added = el.getAttribute('data-scroll-focus');
                el.removeAttribute('tabindex');
                if (added.indexOf('role') > -1) el.removeAttribute('role');
                if (added.indexOf('label') > -1) el.removeAttribute('aria-label');
                el.removeAttribute('data-scroll-focus');
            }
        });
        document.querySelectorAll('body *:not(script):not(style):not(svg *)').forEach(function (el) {
            if (el.hasAttribute('data-scroll-focus') || el.hasAttribute('tabindex') || !el.firstElementChild) return;
            if (!scrolls(el) || el.querySelector(FOCUSABLE)) return;
            var added = [];
            el.setAttribute('tabindex', '0');
            if (!el.hasAttribute('role')) { el.setAttribute('role', 'region'); added.push('role'); }
            if (!el.hasAttribute('aria-label')) { el.setAttribute('aria-label', label(el)); added.push('label'); }
            el.setAttribute('data-scroll-focus', added.join(' '));
        });
    }
    var timer;
    window.addEventListener('load', mark);
    window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(mark, 200); });
    if (document.readyState === 'complete') mark();
})();

// Click behaviour that used to sit in onclick="" attributes (the CSP has no 'unsafe-inline' for scripts).
// Listeners go on each element, so they run exactly where the inline handlers did.
(function () {
    function wire() {
        document.querySelectorAll('[data-stop-click], [data-lightbox], [data-lightbox-close], [data-hide]').forEach(function (el) {
            el.addEventListener('click', function (e) {
                if (el.hasAttribute('data-stop-click')) e.stopPropagation();
                if (el.hasAttribute('data-lightbox') && typeof window.openLightbox === 'function') window.openLightbox(el);
                if (el.hasAttribute('data-lightbox-close') && typeof window.closeLightbox === 'function') window.closeLightbox();
                if (el.hasAttribute('data-hide')) {
                    var target = document.getElementById(el.getAttribute('data-hide'));
                    if (target) target.style.display = 'none';
                }
            });
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
    else wire();
})();
