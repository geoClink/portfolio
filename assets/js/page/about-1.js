// Moved out of about.html so the site's CSP can drop 'unsafe-inline'.
        function openLightbox(el) {
            const img = el.querySelector('img');
            document.getElementById('lightbox-img').src = img.src;
            document.getElementById('lightbox-img').alt = img.alt;
            const cap = el.querySelector('figcaption');
            document.getElementById('lightbox-cap').textContent = cap && el.closest('.photo-mosaic') ? cap.textContent : '';
            document.getElementById('lightbox').classList.add('open');
            document.body.style.overflow = 'hidden';
        }
        function closeLightbox() {
            document.getElementById('lightbox').classList.remove('open');
            document.body.style.overflow = '';
        }
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') closeLightbox();
        });
        // Long mosaics show their first row; a button reveals the rest. Without JS every photo shows.
        document.querySelectorAll('.photo-mosaic[data-collapse-after]').forEach(function (grid) {
            var figs = grid.querySelectorAll(':scope > figure'), total = figs.length, keep = +grid.dataset.collapseAfter;
            if (total <= keep) return;
            for (var i = keep; i < total; i++) figs[i].classList.add('is-extra');
            grid.classList.add('is-collapsed');
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'button about-btn photo-more';
            btn.setAttribute('aria-controls', grid.id);
            btn.setAttribute('aria-expanded', 'false');
            btn.textContent = 'Show all ' + total + ' photos';
            btn.addEventListener('click', function () {
                var open = grid.classList.toggle('is-collapsed') === false;
                btn.setAttribute('aria-expanded', String(open));
                btn.textContent = open ? 'Show fewer photos' : 'Show all ' + total + ' photos';
                if (!open) grid.previousElementSibling.scrollIntoView({ block: 'start' });
            });
            grid.after(btn);
        });
        // Grid photos are cropped to fit their tiles; clicking (or Enter/Space) opens the whole photo.
        document.querySelectorAll('.photo-mosaic figure').forEach(function (fig) {
            fig.classList.add('u-zoom-in');
            fig.setAttribute('tabindex', '0');
            fig.setAttribute('role', 'button');
            // The caption is the visible text, so the name starts with it (WCAG 2.5.3 label in name).
            var cap = fig.querySelector('figcaption');
            fig.setAttribute('aria-label', (cap ? cap.textContent.trim() + ' ' : '') + 'Open full photo: ' + fig.querySelector('img').alt);
            fig.addEventListener('click', function () { openLightbox(fig); });
            fig.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLightbox(fig); }
            });
        });
