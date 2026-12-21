// Click-to-load live site embeds.
// An <iframe data-src="..." data-poster="..."> shows a screenshot and a
// "Try it live" button; the real site only loads when the visitor asks for it.
// Keeps case-study pages fast, keeps portfolio visits out of client analytics,
// and avoids phone scroll getting trapped inside an embed.
(function () {
    const frames = document.querySelectorAll('iframe[data-src]');
    frames.forEach(function (iframe) {
        // Wrap so the overlay matches the iframe exactly.
        const host = document.createElement('div');
        host.className = 'embed-wrap';
        iframe.parentNode.insertBefore(host, iframe);
        host.appendChild(iframe);
        host.classList.add('has-embed-facade');

        const facade = document.createElement('div');
        facade.className = 'embed-facade';
        facade.style.borderRadius = getComputedStyle(iframe).borderRadius;

        if (iframe.dataset.poster) {
            const img = document.createElement('img');
            img.src = iframe.dataset.poster;
            img.alt = '';
            img.loading = 'lazy';
            img.decoding = 'async';
            facade.appendChild(img);
        }

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'embed-facade-btn';
        btn.setAttribute('aria-label', 'Try it live: load ' + (iframe.title || 'the site') + ' here');
        btn.innerHTML = '<span class="embed-facade-icon" aria-hidden="true"></span><span class="embed-facade-label">Try it live</span>';
        facade.appendChild(btn);
        host.appendChild(facade);

        btn.addEventListener('click', function () {
            if (facade.classList.contains('is-loading')) return;
            // Offline: say so and keep the screenshot, instead of a browser error page inside the frame.
            if (navigator.onLine === false) {
                btn.querySelector('.embed-facade-label').textContent = "You're offline. Connect, then try again";
                return;
            }
            btn.querySelector('.embed-facade-label').textContent = 'Try it live';
            facade.classList.add('is-loading');
            btn.disabled = true;
            btn.setAttribute('aria-busy', 'true');
            btn.querySelector('.embed-facade-label').textContent = 'Loading…';

            let done = false;
            const reveal = function () {
                if (done) return;
                done = true;
                facade.remove();
                host.classList.remove('has-embed-facade');
            };
            iframe.addEventListener('load', reveal, { once: true });
            // Show the embed anyway if the site is slow to fire load.
            setTimeout(reveal, 10000);
            iframe.src = iframe.dataset.src;
        });
    });
})();

// Phone previews are screenshots. Under each phone: "Open on your phone".
// On a touch phone it simply opens the site in a new tab; on desktop it shows
// a QR code so the visitor can try the real site on their own phone.
(function () {
    const shots = document.querySelectorAll('img.phone-demo-shot[data-site]');
    if (!shots.length) return;
    const desktop = window.matchMedia('(hover: hover) and (pointer: fine)');
    let openPop = null;

    function closePop() {
        if (!openPop) return;
        openPop.pop.hidden = true;
        openPop.btn.setAttribute('aria-expanded', 'false');
        openPop = null;
    }

    shots.forEach(function (img, i) {
        const url = img.dataset.site;
        let host = '';
        try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (e) {}

        const box = document.createElement('div');
        box.className = 'phone-open';

        const btn = document.createElement('a');
        btn.className = 'phone-open-btn';
        btn.href = url;
        btn.target = '_blank';
        btn.rel = 'noopener noreferrer';
        btn.textContent = desktop.matches ? 'Open on your phone' : 'Open the mobile site ↗';
        box.appendChild(btn);

        if (img.dataset.qr) {
            const pop = document.createElement('div');
            pop.className = 'phone-open-pop';
            pop.id = 'phone-open-pop-' + i;
            pop.hidden = true;
            pop.innerHTML = '<img alt="QR code for ' + host + '" width="132" height="132">' +
                '<p>Scan with your phone camera to open <strong>' + host + '</strong>.</p>' +
                '<a target="_blank" rel="noopener noreferrer">Or open it here ↗</a>';
            pop.querySelector('img').src = img.dataset.qr;
            pop.querySelector('a').href = url;
            box.appendChild(pop);
            btn.setAttribute('aria-controls', pop.id);

            btn.addEventListener('click', function (e) {
                if (!desktop.matches) return; // phones: follow the link
                e.preventDefault();
                const wasOpen = openPop && openPop.pop === pop;
                closePop();
                if (wasOpen) return;
                pop.hidden = false;
                btn.setAttribute('aria-expanded', 'true');
                openPop = { pop: pop, btn: btn };
            });
            btn.setAttribute('aria-expanded', 'false');
        }

        const mockup = img.closest('.phone-mockup');
        const anchor = mockup || img;
        const label = anchor.nextElementSibling;
        const after = label && label.classList.contains('phone-item-label') ? label : anchor;
        after.insertAdjacentElement('afterend', box);
    });

    document.addEventListener('click', function (e) {
        if (openPop && !openPop.pop.parentElement.contains(e.target)) closePop();
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && openPop) { const b = openPop.btn; closePop(); b.focus(); }
    });
})();
