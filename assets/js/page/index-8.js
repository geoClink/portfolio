// Moved out of index.html so the site's CSP can drop 'unsafe-inline'.
        window.addEventListener('message', function (e) {
            if (e.data && e.data.type === 'sb-embed-upgrade') {
                const modal = document.getElementById('sb-upgrade-modal');
                if (modal) modal.style.display = 'flex';
            }
        });
        document.getElementById('sb-upgrade-modal').addEventListener('click', function (e) {
            if (e.target === this) this.style.display = 'none';
        });
