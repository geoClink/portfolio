// Moved out of index.html so the site's CSP can drop 'unsafe-inline'.
    // Collage rows drift on their own, loop seamlessly, and can be swiped, dragged or trackpad-scrolled.
    (() => {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        // Load the screenshots once the section is near the screen (native lazy loading doesn't fire inside the tilted scrollers)
        const collage = document.querySelector('.collage-section');
        const loadShots = () => collage.querySelectorAll('img[data-src]').forEach((img) => { img.src = img.dataset.src; img.removeAttribute('data-src'); });
        if ('IntersectionObserver' in window) {
            const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { loadShots(); io.disconnect(); } }, { rootMargin: '600px 0px' });
            io.observe(collage);
        } else { loadShots(); }
        document.querySelectorAll('.collage-row').forEach((row) => {
            const dir = Number(row.dataset.dir) || 1;
            const speed = 0.35;
            const dupe = row.querySelector('.collage-dupe');
            const loopWidth = () => dupe.offsetLeft;
            let pausedUntil = 0, hovering = false, visible = false, pos = 0;
            const pause = () => { pausedUntil = performance.now() + 2500; };
            const wrap = (x) => { const w = loopWidth(); if (w <= 0) return x; if (x >= w) return x - w; if (x < 0) return x + w; return x; };

            // Drag with a mouse; suppress the click that ends a drag
            let startX = null, startScroll = 0, dragged = false;
            row.addEventListener('pointerdown', (e) => { pause(); if (e.pointerType !== 'mouse') return; startX = e.clientX; startScroll = row.scrollLeft; dragged = false; });
            window.addEventListener('pointermove', (e) => { if (startX === null) return; const dx = e.clientX - startX; if (Math.abs(dx) > 4) dragged = true; row.scrollLeft = startScroll - dx; pause(); });
            window.addEventListener('pointerup', () => { startX = null; });
            row.addEventListener('click', (e) => { if (dragged) { e.preventDefault(); dragged = false; } }, true);
            ['wheel', 'touchstart', 'focusin'].forEach((ev) => row.addEventListener(ev, pause, { passive: true }));
            row.addEventListener('mouseenter', () => { hovering = true; });
            row.addEventListener('mouseleave', () => { hovering = false; });

            if (reduce) return;
            row.classList.add('is-looping');
            row.addEventListener('scroll', () => {
                if (performance.now() < pausedUntil || hovering) {
                    const x = wrap(row.scrollLeft);
                    if (x !== row.scrollLeft) { row.scrollLeft = x; if (startX !== null) startScroll += x - pos; }
                    pos = row.scrollLeft;
                }
            }, { passive: true });
            let running = false, started = false;
            const tick = (now) => {
                if (!visible) { running = false; return; }
                if (!hovering && now > pausedUntil) {
                    pos = wrap(pos + dir * speed);
                    row.scrollLeft = pos;
                } else {
                    pos = row.scrollLeft;
                }
                requestAnimationFrame(tick);
            };
            // Only lay out the start position and run the loop while the row is near the screen
            new IntersectionObserver(([entry]) => {
                visible = entry.isIntersecting;
                if (!visible) return;
                if (!started) { started = true; pos = dir < 0 ? loopWidth() / 2 : 0; row.scrollLeft = pos; }
                if (!running) { running = true; requestAnimationFrame(tick); }
            }, { rootMargin: '200px 0px' }).observe(row);
        });
    })();
