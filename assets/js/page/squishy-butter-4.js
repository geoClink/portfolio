// Moved out of squishy-butter.html so the site's CSP can drop 'unsafe-inline'.
        // Device tabs for the store screenshots
        (function () {
            const list = document.querySelector('.sb-tabs');
            if (!list) return;
            const tabs = [...list.querySelectorAll('[role="tab"]')];
            function select(tab) {
                tabs.forEach(t => {
                    const on = t === tab;
                    t.setAttribute('aria-selected', on);
                    t.tabIndex = on ? 0 : -1;
                    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
                });
            }
            tabs.forEach((t, i) => {
                t.addEventListener('click', () => select(t));
                t.addEventListener('keydown', e => {
                    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
                    if (!d) return;
                    const next = tabs[(i + d + tabs.length) % tabs.length];
                    select(next); next.focus();
                });
            });
        })();
