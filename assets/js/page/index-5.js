// Moved out of index.html so the site's CSP can drop 'unsafe-inline'.
        // Hero game - click-to-load facade. The iframe is only created when the
        // visitor presses Play, then fades in over the poster once it has loaded.
        (function () {
            const wrap = document.querySelector('.hero-butter-wrap');
            const btn = document.getElementById('hero-butter-play');
            const tpl = document.getElementById('hero-butter-template');
            if (!wrap || !btn || !tpl) return;

            btn.addEventListener('click', function () {
                if (wrap.classList.contains('is-loading') || wrap.classList.contains('is-playing')) return;
                const iframe = tpl.content.firstElementChild.cloneNode(true);
                wrap.classList.add('is-loading');
                btn.setAttribute('aria-busy', 'true');
                btn.disabled = true;
                let revealed = false;

                iframe.addEventListener('load', function () {
                    if (revealed) return;
                    revealed = true;
                    wrap.classList.remove('is-loading');
                    wrap.classList.add('is-playing');
                    btn.hidden = true;
                });

                wrap.appendChild(iframe);
                iframe.focus({ preventScroll: true });

                // If the game hasn't loaded in 8s, put the poster and button back
                setTimeout(function () {
                    if (revealed) return;
                    iframe.remove();
                    wrap.classList.remove('is-loading');
                    btn.removeAttribute('aria-busy');
                    btn.disabled = false;
                    btn.focus();
                }, 8000);
            });
        })();
