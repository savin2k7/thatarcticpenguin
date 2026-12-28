document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.querySelector('.plain-mode-toggle');
    if (!toggle) return;

    const storageKey = 'blog-plain-mode';
    const applyMode = enabled => {
        document.documentElement.classList.toggle('plain-mode', enabled);
        toggle.setAttribute('aria-pressed', String(enabled));
        toggle.textContent = enabled ? 'Turn off plain mode' : 'Use plain mode';
    };

    applyMode(localStorage.getItem(storageKey) === 'true');
    toggle.addEventListener('click', () => {
        const enabled = !document.documentElement.classList.contains('plain-mode');
        localStorage.setItem(storageKey, String(enabled));
        applyMode(enabled);
    });

    const links = [...document.querySelectorAll('.post-toc a[href^="#"]')];
    const headings = links
        .map(link => document.getElementById(decodeURIComponent(link.hash.slice(1))))
        .filter(Boolean);

    if (!('IntersectionObserver' in window) || !headings.length) return;

    const observer = new IntersectionObserver(entries => {
        const visible = entries
            .filter(entry => entry.isIntersecting)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (!visible) return;
        links.forEach(link => {
            const active = link.hash === `#${visible.target.id}`;
            if (active) link.setAttribute('aria-current', 'location');
            else link.removeAttribute('aria-current');
        });
    }, { rootMargin: '-12% 0px -72% 0px' });

    headings.forEach(heading => observer.observe(heading));
});
