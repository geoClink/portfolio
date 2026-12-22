// Moved out of knotemployee.html so the site's CSP can drop 'unsafe-inline'.
        const fromParam = new URLSearchParams(window.location.search).get('from');
        if (fromParam === 'suite' || fromParam === 'knot') {
            const backLink = document.querySelector('.back-link');
            if (backLink) { backLink.href = 'case-studies.html'; backLink.textContent = '← Case Studies'; }
        }
