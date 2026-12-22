// Moved out of styleguide.html so the site's CSP can drop 'unsafe-inline'.
    // List every icon in the sprite, so new ones show up here automatically.
    fetch('/assets/images/site/icons.svg').then(r => r.text()).then(svg => {
        const ids = [...svg.matchAll(/<symbol id="([^"]+)" viewBox="0 -448 (\d+) 512"/g)];
        document.getElementById('sg-icons').innerHTML = ids.map(([, id, w]) =>
            `<div><svg class="icon-svg" width="${(w / 512).toFixed(3)}em" height="1em" aria-hidden="true"><use href="/assets/images/site/icons.svg#${id}"></use></svg>${id}</div>`).join('');
    });
