// Moved out of case-studies.html so the site's CSP can drop 'unsafe-inline'.
        // Magnetic buttons
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) document.querySelectorAll('.cs-cta').forEach(btn => {
            btn.addEventListener('mousemove', e => {
                const r = btn.getBoundingClientRect();
                const dx = (e.clientX - (r.left + r.width / 2)) * 0.28;
                const dy = (e.clientY - (r.top + r.height / 2)) * 0.28;
                btn.style.transition = 'transform 0.1s ease';
                btn.style.transform = `translate(${dx}px, ${dy}px)`;
            });
            btn.addEventListener('mouseleave', () => {
                btn.style.transition = 'transform 0.45s ease';
                btn.style.transform = '';
            });
        });
