// Moved out of stamped.html so the site's CSP can drop 'unsafe-inline'.
        // Links into the folded version history: open the "Read more" first, then jump.
        (function () {
            function openTo(hash) {
                const el = hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1)));
                const d = el && el.closest('details');
                if (!d) return false;
                d.open = true;
                el.scrollIntoView();
                return true;
            }
            document.addEventListener('click', function (e) {
                const a = e.target.closest('a[href^="#"]');
                if (a && openTo(a.getAttribute('href'))) { e.preventDefault(); history.pushState(null, '', a.getAttribute('href')); }
            });
            if (location.hash) openTo(location.hash);
        })();
