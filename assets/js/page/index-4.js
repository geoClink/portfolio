// Moved out of index.html so the site's CSP can drop 'unsafe-inline'.
        // Signature motion: the butter card leans toward the cursor anywhere over the hero.
        (function () {
            const hero = document.querySelector('.hero-dark');
            const wrap = document.querySelector('.hero-butter-wrap');
            if (!hero || !wrap) return;
            if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
            if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            let frame = 0;
            const set = (x, y, sheen) => {
                wrap.style.setProperty('--tx', x.toFixed(3));
                wrap.style.setProperty('--ty', y.toFixed(3));
                wrap.style.setProperty('--sheen', sheen);
            };
            hero.addEventListener('pointermove', function (e) {
                if (frame) return;
                frame = requestAnimationFrame(function () {
                    frame = 0;
                    if (wrap.classList.contains('is-loading') || wrap.classList.contains('is-playing')) return set(0, 0, 0);
                    const r = wrap.getBoundingClientRect();
                    // Distance from the card's centre, scaled so the full lean is reached about one card-width away
                    const clamp = v => Math.max(-1, Math.min(1, v));
                    set(clamp((e.clientX - (r.left + r.width / 2)) / r.width),
                        clamp((e.clientY - (r.top + r.height / 2)) / r.height), 1);
                });
            });
            hero.addEventListener('pointerleave', function () { set(0, 0, 0); });
        })();
