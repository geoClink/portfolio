// Moved out of index.html so the site's CSP can drop 'unsafe-inline'.
        // Squishy Butter live stats
        (function () {
            const URL = 'https://bxdhxedvcqfpkrefxmfl.supabase.co';
            const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ4ZGh4ZWR2Y3FmcGtyZWZ4bWZsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU2OTk5MjEsImV4cCI6MjEwMTI3NTkyMX0.aq76gAi69dAgRHzesf07BwmKWWDfGDIoyzFVQC83hOg';
            const h = { 'apikey': KEY, 'Authorization': 'Bearer ' + KEY };

            function fmt(n) { return Number(n).toLocaleString(); }
            function fmtTime(ms) {
                if (!ms) return null;
                const hrs = ms / 3600000;
                if (hrs >= 1) return hrs.toFixed(1) + ' hrs squished';
                return Math.round(ms / 60000) + ' min squished';
            }

            Promise.all([
                fetch(URL + '/rest/v1/global_stats?id=eq.main&select=total_squishes', { headers: h }).then(r => r.json()),
                fetch(URL + '/rest/v1/global_stats?id=eq.main&select=total_squish_ms', { headers: h }).then(r => r.json()),
                fetch(URL + '/rest/v1/rpc/public_account_count', { method: 'POST', headers: { ...h, 'Content-Type': 'application/json' }, body: '{}' }).then(r => r.json())
            ]).then(function ([sq, tm, col]) {
                const parts = [];
                if (sq[0]?.total_squishes != null) parts.push(fmt(sq[0].total_squishes) + ' squishes');
                const t = fmtTime(tm[0]?.total_squish_ms);
                if (t) parts.push(t);
                const c = typeof col === 'number' ? col : col?.count;
                if (c != null) parts.push(fmt(c) + ' player accounts');
                const el = document.getElementById('sb-live-stats');
                if (el && parts.length) el.textContent = parts.join(' · ');
            }).catch(function () {});
        })();
