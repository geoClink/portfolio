// Moved out of stamped.html so the site's CSP can drop 'unsafe-inline'.
    // The Mac and Vision Pro App Previews: fetch each video when it scrolls near, so its play
    // button works. They have controls and don't autoplay. (Without this they never got a source.)
    document.querySelectorAll('.appstore-previews video.lazy-video').forEach((video) => {
        const load = () => { if (!video.src) { video.src = video.dataset.src; video.preload = 'metadata'; } };
        if ('IntersectionObserver' in window) {
            const observer = new IntersectionObserver((entries) => {
                if (entries.some((entry) => entry.isIntersecting)) { load(); observer.disconnect(); }
            }, { rootMargin: '300px 0px' });
            observer.observe(video);
        } else {
            load();
        }
    });

    // Load and play each demo video only when it scrolls into view (keeps the page fast on mobile).
    document.querySelectorAll('.stamped-demo').forEach((demo) => {
        const video = demo.querySelector('.stamped-demo-video');
        if (!video) return;
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        const loadVideo = () => {
            if (!video.src) { video.src = video.dataset.src; video.load(); }
        };

        if ('IntersectionObserver' in window) {
            const observer = new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        loadVideo();
                        if (!reduceMotion) video.play().catch(() => {});
                    } else if (!video.paused) {
                        video.pause();
                    }
                });
            }, { rootMargin: '200px 0px' });
            observer.observe(video);
        } else {
            loadVideo();
        }

        // Safari ignores a jump before the video has loaded its metadata, so wait for it.
        const seek = (t) => {
            const go = () => { video.currentTime = t; video.play().catch(() => {}); };
            if (video.readyState >= 1) { go(); return; }
            video.addEventListener('loadedmetadata', go, { once: true });
            video.play().catch(() => {}); // starts loading even when preload is none
        };
        // Chapter buttons jump the video to their start time.
        const chapters = Array.from(demo.querySelectorAll('.stamped-demo-chapters button'));
        let lastChapter = null;
        chapters.forEach((button) => {
            button.addEventListener('click', () => {
                loadVideo();
                seek(Number(button.dataset.time));
            });
        });

        // Highlight whichever chapter is playing right now.
        video.addEventListener('timeupdate', () => {
            const current = chapters.filter((button) => Number(button.dataset.time) <= video.currentTime).pop();
            chapters.forEach((button) => {
                button.setAttribute('aria-current', button === current ? 'true' : 'false');
            });
            // On phones the chapters are a sideways row: slide it so the playing chapter stays in view.
            if (current && current !== lastChapter) {
                lastChapter = current;
                const row = current.parentElement;
                if (row.scrollWidth > row.clientWidth) row.scrollTo({ left: row.scrollLeft + current.getBoundingClientRect().left - row.getBoundingClientRect().left - 8, behavior: 'smooth' });
            }
        });
    });
