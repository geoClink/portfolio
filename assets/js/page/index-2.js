// Moved out of index.html so the site's CSP can drop 'unsafe-inline'.
        // Stamped clip: loads when scrolled to, pauses off screen, stays a still for reduced motion
        (function () {
            const video = document.getElementById('stamped-feature-video');
            if (!video || !('IntersectionObserver' in window)) return;
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            new IntersectionObserver(function (entries) {
                if (entries[0].isIntersecting) {
                    if (!video.src) video.src = video.dataset.src;
                    video.play().catch(function () {});
                } else {
                    video.pause();
                }
            }, { threshold: 0.25 }).observe(video);
        })();
