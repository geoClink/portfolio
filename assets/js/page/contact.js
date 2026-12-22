// Moved out of contact.html so the site's CSP can drop 'unsafe-inline'.
        // Track intent card selection
        // "What's this about?" sets the inquiry type, a default subject, the heading and the matching note
        document.querySelectorAll('.contact-intent input[name="intent"]').forEach(function(radio) {
            radio.addEventListener('change', function() {
                const type = radio.value;
                document.getElementById('inquiry_type').value = type;
                if (typeof gtag === 'function') {
                    gtag('event', 'intent_select', { label: type, page: 'contact' });
                }
                const subject = document.getElementById('subject');
                const defaults = ['', 'Full-time role inquiry', 'Build inquiry', 'Nonprofit inquiry'];
                if (defaults.includes(subject.value)) {
                    subject.value = type === 'hiring' ? 'Full-time role inquiry' : type === 'nonprofit' ? 'Nonprofit inquiry' : 'Build inquiry';
                }
                document.getElementById('form-label').textContent = type === 'hiring' ? 'Tell me about the role' : type === 'nonprofit' ? 'Tell me about your nonprofit' : 'Tell me about your business';
                document.querySelectorAll('.contact-intent-note').forEach(function(n) { n.hidden = n.dataset.intent !== type; });
                const hiw = document.getElementById('how-it-works');
                if (hiw) hiw.classList.toggle('visible', type === 'client');
            });
        });

        function sanitize(value, maxLength) {
            return value
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#x27;')
                .trim()
                .slice(0, maxLength);
        }

        // Fire once when user first touches the form — lets us calculate abandonment rate vs. generate_lead
        var formStartFired = false;
        document.querySelectorAll('#contactForm input, #contactForm textarea').forEach(function (el) {
            el.addEventListener('focus', function () {
                if (!formStartFired && typeof gtag === 'function') {
                    formStartFired = true;
                    gtag('event', 'form_start', { page: 'contact' });
                }
            }, { once: false });
        });

        const requiredFields = ['email', 'message'];
        requiredFields.forEach(function (id) {
            document.getElementById(id).addEventListener('input', function () {
                this.classList.remove('error');
            });
        });

        document.getElementById('contactForm').addEventListener('submit', async function (e) {
            e.preventDefault();

            let valid = true;
            requiredFields.forEach(function (id) {
                const field = document.getElementById(id);
                if (!field.value.trim()) {
                    field.classList.add('error');
                    valid = false;
                }
            });
            if (!valid) return;

            const submitBtn = document.getElementById('form-submit');
            const errorEl = document.getElementById('form-error');
            submitBtn.disabled = true;
            submitBtn.value = 'Sending…';
            errorEl.textContent = '';

            const data = {
                name:         sanitize(document.getElementById('name').value, 100),
                email:        sanitize(document.getElementById('email').value, 200),
                subject:      sanitize(document.getElementById('subject').value, 200),
                message:      sanitize(document.getElementById('message').value, 2000),
                inquiry_type: document.getElementById('inquiry_type').value || 'unspecified'
            };
            try {
                const res = await fetch('https://webplatform-api.vercel.app/api/platform/contact', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                    body: JSON.stringify(data)
                });
                if (res.ok) {
                    gtag('event', 'generate_lead', { event_category: 'contact', event_label: data.inquiry_type });
                    const form = e.target;
                    const still = matchMedia('(prefers-reduced-motion: reduce)').matches; // no fades for people who asked for less motion
                    const successMsg = document.getElementById('form-success');
                    form.style.transition = still ? 'none' : 'opacity 0.3s ease';
                    form.style.opacity = '0';
                    setTimeout(() => {
                        form.style.display = 'none';
                        document.querySelector('.contact-form-label').style.display = 'none';
                        const hiwEl = document.getElementById('how-it-works');
                        if (hiwEl) hiwEl.style.display = 'none';
                        successMsg.style.display = 'block';
                        successMsg.style.opacity = '0';
                        successMsg.style.transition = still ? 'none' : 'opacity 0.4s ease';
                        requestAnimationFrame(() => { successMsg.style.opacity = '1'; });
                    }, still ? 0 : 300);
                } else {
                    const body = await res.json().catch(() => ({}));
                    errorEl.textContent = body.error || "Your message didn't send. Press Send Message to try again.";
                    submitBtn.disabled = false;
                    submitBtn.value = 'Send Message';
                }
            } catch (err) {
                errorEl.textContent = navigator.onLine === false
                    ? "Your message didn't send because you seem to be offline. Check your connection, then press Send Message again."
                    : "Your message didn't send. Check your connection and press Send Message to try again.";
                submitBtn.disabled = false;
                submitBtn.value = 'Send Message';
            }
        });
