// Moved out of index.html so the site's CSP can drop 'unsafe-inline'.
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        // Stat count-up
        function countUp(el) {
            const target = parseInt(el.dataset.target);
            if (reduceMotion) { el.textContent = target; return; }
            const duration = 1000;
            const start = performance.now();
            (function update(now) {
                const p = Math.min((now - start) / duration, 1);
                const eased = 1 - Math.pow(1 - p, 3);
                el.textContent = Math.round(eased * target);
                if (p < 1) requestAnimationFrame(update);
            })(start);
        }
        const statObs = new IntersectionObserver(entries => {
            entries.forEach(e => { if (e.isIntersecting) { countUp(e.target); statObs.unobserve(e.target); } });
        }, { threshold: 0.6 });
        document.querySelectorAll('.stat-number').forEach(el => statObs.observe(el));

        // Magnetic hero buttons
        if (!reduceMotion) document.querySelectorAll('.hero-btn-primary, .hero-btn-secondary').forEach(btn => {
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

        // 3D tilt on screenshot cards
        if (!reduceMotion) document.querySelectorAll('.screenshot-card').forEach(card => {
            card.addEventListener('mousemove', e => {
                const r = card.getBoundingClientRect();
                const rotX = ((e.clientY - r.top - r.height / 2) / (r.height / 2)) * -7;
                const rotY = ((e.clientX - r.left - r.width / 2) / (r.width / 2)) * 7;
                card.style.transition = 'box-shadow 0.1s ease';
                card.style.transform = `perspective(700px) rotateX(${rotX}deg) rotateY(${rotY}deg) translateZ(6px)`;
            });
            card.addEventListener('mouseleave', () => {
                card.style.transition = 'transform 0.4s ease, box-shadow 0.4s ease';
                card.style.transform = '';
            });
        });
