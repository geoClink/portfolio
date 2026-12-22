// Moved out of squishy-butter.html so the site's CSP can drop 'unsafe-inline'.
        const observer = new IntersectionObserver(entries => {
            entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); observer.unobserve(e.target); } });
        }, { threshold: 0.08 });
        document.querySelectorAll('.case-section').forEach(el => { el.classList.add('sb-fade'); observer.observe(el); });

        // Odds bar - animate in when scrolled into view
        const oddsEl = document.getElementById('sb-odds');
        if (oddsEl) {
            new IntersectionObserver((entries, obs) => {
                if (entries[0].isIntersecting) {
                    oddsEl.classList.add('sb-odds--animate');
                    obs.disconnect();
                }
            }, { threshold: 0.3 }).observe(oddsEl);
        }
