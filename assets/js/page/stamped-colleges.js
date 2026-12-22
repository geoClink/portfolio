// Moved out of stamped-colleges.html so the site's CSP can drop 'unsafe-inline'.
        (function () {
            var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (!reduceMotion && 'IntersectionObserver' in window) {
                document.documentElement.classList.add('motion');
            }

            // Header gets a bottom line once the page scrolls
            var header = document.querySelector('.site-header');
            function onScroll() { header.classList.toggle('is-scrolled', window.scrollY > 8); }
            window.addEventListener('scroll', onScroll, { passive: true });
            onScroll();

            // Fade sections in and thud stamps down as they scroll into view
            if (document.documentElement.classList.contains('motion')) {
                var observer = new IntersectionObserver(function (entries) {
                    entries.forEach(function (entry) {
                        if (entry.isIntersecting) {
                            entry.target.classList.add('is-in');
                            observer.unobserve(entry.target);
                        }
                    });
                }, { threshold: 0.2 });
                document.querySelectorAll('.reveal, .stamp:not([hidden])').forEach(function (el) { observer.observe(el); });
            }
        })();
