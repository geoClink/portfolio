// Moved out of shopalong.html so the site's CSP can drop 'unsafe-inline'.
    // Chapter buttons jump the demo video to their start time and follow along as it plays.
    document.querySelectorAll('.sa-demo').forEach((demo) => {
        const video = demo.querySelector('video');
        const chapters = Array.from(demo.querySelectorAll('.sa-demo-chapters button'));
        let lastChapter = null;
        // Safari ignores a jump before the video has loaded its metadata, so wait for it.
        const seek = (t) => {
            const go = () => { video.currentTime = t; video.play().catch(() => {}); };
            if (video.readyState >= 1) { go(); return; }
            video.addEventListener('loadedmetadata', go, { once: true });
            video.play().catch(() => {}); // starts loading even when preload is none
        };
        chapters.forEach((button) => button.addEventListener('click', () => {
            seek(Number(button.dataset.time));
        }));
        video.addEventListener('timeupdate', () => {
            const current = chapters.filter((b) => Number(b.dataset.time) <= video.currentTime).pop();
            chapters.forEach((b) => b.setAttribute('aria-current', b === current ? 'true' : 'false'));
            // On phones the chapters are a sideways row: slide it so the playing chapter stays in view.
            if (current && current !== lastChapter) {
                lastChapter = current;
                const row = current.parentElement;
                if (row.scrollWidth > row.clientWidth) row.scrollTo({ left: row.scrollLeft + current.getBoundingClientRect().left - row.getBoundingClientRect().left - 8, behavior: 'smooth' });
            }
        });
    });
