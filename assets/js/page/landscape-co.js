// Moved out of landscape-co.html so the site's CSP can drop 'unsafe-inline'.
        (function () {
            if (typeof gtag !== 'function') return;

            // CTA: "Visit Live Site" button
            document.querySelectorAll('.case-links a').forEach(function (el) {
                el.addEventListener('click', function () {
                    gtag('event', 'cta_click', { label: 'visit_live_site', page: 'landscape-co' });
                });
            });

            // CTA: "Let's talk" in the bottom section
            var inlineCta = document.querySelector('.case-section a[href="contact.html"]');
            if (inlineCta) {
                inlineCta.addEventListener('click', function () {
                    gtag('event', 'cta_click', { label: 'lets_talk_inline', page: 'landscape-co' });
                });
            }

            // CTA: "Let's talk" in the availability band
            var bandCta = document.querySelector('.page-cta a[href="contact.html"]');
            if (bandCta) {
                bandCta.addEventListener('click', function () {
                    gtag('event', 'cta_click', { label: 'lets_talk_band', page: 'landscape-co' });
                });
            }

            // Section views — fires once per section when the heading scrolls into view
            var sectionObserver = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    if (entry.isIntersecting) {
                        gtag('event', 'section_view', { label: entry.target.textContent.trim(), page: 'landscape-co' });
                        sectionObserver.unobserve(entry.target);
                    }
                });
            }, { threshold: 0.5 });
            document.querySelectorAll('.case-section h3').forEach(function (h) {
                sectionObserver.observe(h);
            });

            // Technical Implementation accordion — fires when opened
            var details = document.querySelector('.tech-details');
            if (details) {
                details.addEventListener('toggle', function () {
                    if (details.open) {
                        gtag('event', 'accordion_open', { label: 'technical_implementation', page: 'landscape-co' });
                    }
                });
            }

            // Lightbox opens — uses the img alt text as the label
            document.querySelectorAll('.ss-clickable').forEach(function (el, i) {
                el.addEventListener('click', function () {
                    var img = el.querySelector('img');
                    gtag('event', 'lightbox_open', { label: img ? img.alt : 'screenshot_' + i, page: 'landscape-co' });
                });
            });

            // Video: fire once when the contact form demo reaches 50%
            var video = document.querySelector('.case-video');
            if (video) {
                var fired50 = false;
                video.addEventListener('timeupdate', function () {
                    if (!fired50 && video.duration && (video.currentTime / video.duration) >= 0.5) {
                        fired50 = true;
                        gtag('event', 'video_progress', { label: 'contact_form_demo_50pct', page: 'landscape-co' });
                    }
                });
            }
        })();
