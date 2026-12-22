// Moved out of squishy-butter.html so the site's CSP can drop 'unsafe-inline'.
        // Squishy Butter live stats
        (function () {
            const URL = 'https://bxdhxedvcqfpkrefxmfl.supabase.co';
            const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ4ZGh4ZWR2Y3FmcGtyZWZ4bWZsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU2OTk5MjEsImV4cCI6MjEwMTI3NTkyMX0.aq76gAi69dAgRHzesf07BwmKWWDfGDIoyzFVQC83hOg';
            const h = { 'apikey': KEY, 'Authorization': 'Bearer ' + KEY };

            function fmt(n) { return Number(n).toLocaleString(); }
            function fmtTime(ms) {
                if (!ms) return null;
                const days = Math.floor(ms / 86400000);
                const hrs = Math.floor(ms / 3600000) % 24;
                if (days >= 1) return days + 'd ' + hrs + 'h played';
                if (hrs >= 1) return hrs + 'h played';
                return Math.round(ms / 60000) + ' min played';
            }

            Promise.all([
                fetch(URL + '/rest/v1/global_stats?id=eq.main&select=total_squishes', { headers: h }).then(r => r.json()),
                fetch(URL + '/rest/v1/global_stats?id=eq.main&select=total_play_ms', { headers: h }).then(r => r.json()),
                fetch(URL + '/rest/v1/rpc/count_collectors', { method: 'POST', headers: { ...h, 'Content-Type': 'application/json' }, body: '{}' }).then(r => r.json())
            ]).then(function ([sq, tm, col]) {
                const parts = [];
                if (sq[0]?.total_squishes != null) parts.push(fmt(sq[0].total_squishes) + ' squishes');
                const t = fmtTime(tm[0]?.total_play_ms);
                if (t) parts.push(t);
                const c = typeof col === 'number' ? col : col?.count;
                if (c != null) parts.push(fmt(c) + ' collectors');
                const el = document.getElementById('sb-live-bar');
                if (el && parts.length) {
                    el.innerHTML = '<span class="sb-live-dot"></span><span style="font-weight:600;color:var(--color-text);">Live -</span> ' + parts.join(' &middot; ');
                }
                const glance = document.getElementById('sb-glance-engagement');
                if (glance) {
                    const gParts = [];
                    if (sq[0]?.total_squishes != null) gParts.push(fmt(sq[0].total_squishes) + ' squishes');
                    const c = typeof col === 'number' ? col : col?.count;
                    if (c != null) gParts.push(fmt(c) + ' collectors');
                    if (gParts.length) glance.textContent = gParts.join(' · ');
                }
            }).catch(function () {});
        })();
