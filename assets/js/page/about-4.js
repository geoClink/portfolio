// Moved out of about.html so the site's CSP can drop 'unsafe-inline'.
    (function () {
        var list = document.querySelector('.timeline-list');
        if (!list) return;
        var cards = list.querySelectorAll(':scope > .timeline-card');
        var SHOWN = 8;
        if (cards.length <= SHOWN) return;
        function expand(focusFirst) {
            list.classList.remove('timeline-list--collapsed');
            if (btn.parentNode) btn.parentNode.removeChild(btn);
            if (focusFirst) cards[SHOWN].querySelector('.timeline-toggle').focus();
        }
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'timeline-more';
        btn.textContent = 'Show ' + (cards.length - SHOWN) + ' earlier milestones';
        btn.addEventListener('click', function () { expand(true); });
        list.classList.add('timeline-list--collapsed');
        list.insertAdjacentElement('afterend', btn);
        function checkHash() {
            if (!location.hash) return;
            var t;
            try { t = document.querySelector(location.hash); } catch (e) { return; }
            if (t && list.contains(t) && t.offsetParent === null) { expand(false); t.scrollIntoView(); }
        }
        checkHash();
        window.addEventListener('hashchange', checkHash);
    })();
