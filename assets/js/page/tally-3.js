// Moved out of tally.html so the site's CSP can drop 'unsafe-inline'.
        // One-minute tour - click-to-load facade. Nothing loads from YouTube until the visitor presses play.
        (function () {
            const tour = document.getElementById('tally-tour');
            if (!tour) return;
            tour.querySelector('button').addEventListener('click', function () {
                const iframe = document.createElement('iframe');
                iframe.src = 'https://www.youtube-nocookie.com/embed/kJhwJgikHIs?autoplay=1&rel=0';
                iframe.referrerPolicy = 'strict-origin-when-cross-origin';
                iframe.title = 'A one-minute tour of Tally on the web';
                iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
                iframe.allowFullscreen = true;
                tour.replaceChildren(iframe);
                iframe.focus({ preventScroll: true });
            });
        })();
