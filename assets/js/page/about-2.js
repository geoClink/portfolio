// Moved out of about.html so the site's CSP can drop 'unsafe-inline'.
        function toggleTimelineCard(card) {
            const details = card.querySelector('.timeline-details');
            const arrow = card.querySelector('.timeline-arrow');
            const isOpen = details.classList.contains('open');

            document.querySelectorAll('.timeline-card').forEach(function (other) {
                if (other !== card) {
                    other.querySelector('.timeline-details').classList.remove('open');
                    other.querySelector('.timeline-arrow').classList.remove('open');
                    other.querySelector('.timeline-toggle').setAttribute('aria-expanded', 'false');
                }
            });

            details.classList.toggle('open', !isOpen);
            arrow.classList.toggle('open', !isOpen);
            card.querySelector('.timeline-toggle').setAttribute('aria-expanded', !isOpen ? 'true' : 'false');
        }

        // Clicks anywhere on the card (and Enter/Space on its button) reach the card
        document.querySelectorAll('.timeline-card').forEach(function (card) {
            card.addEventListener('click', function () { toggleTimelineCard(card); });
        });

        // Open the timeline card a link points at (e.g. about.html#claris-certifications)
        (function () {
            const target = location.hash && document.querySelector('.timeline-card' + location.hash);
            if (target) {
                toggleTimelineCard(target);
                target.scrollIntoView({ block: 'start' });
            }
        })();
