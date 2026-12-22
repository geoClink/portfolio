// Moved out of resume.html so the site's CSP can drop 'unsafe-inline'.
        // A header is either the toggle button itself, or (when its title is a link) a row whose "+" is the button,
        // so a link never sits inside a button.
        const toggleOf = function (header) { return header.matches('button') ? header : header.querySelector('.resume-accordion-toggle'); };
        document.querySelectorAll('.resume-accordion-header').forEach(function (header) {
            toggleOf(header).setAttribute('aria-expanded', 'false');
            header.addEventListener('click', function (e) {
                if (e.target.closest('a')) return;
                const body = this.closest('li').querySelector('.resume-accordion-body');
                const isOpen = this.classList.toggle('open');

                toggleOf(this).setAttribute('aria-expanded', isOpen ? 'true' : 'false');

                if (isOpen) {
                    document.querySelectorAll('.resume-accordion-header.open').forEach(function (other) {
                        if (other !== header) {
                            other.classList.remove('open');
                            toggleOf(other).setAttribute('aria-expanded', 'false');
                            other.closest('li').querySelector('.resume-accordion-body').style.maxHeight = '0';
                        }
                    });
                }

                body.style.maxHeight = isOpen ? body.scrollHeight + 'px' : '0';
            });
        });
