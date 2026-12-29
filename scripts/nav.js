// Enhance the already-present HTML navigation without hiding it when JS is disabled.
const nav = document.querySelector('.site-nav');
if (nav) {
    const toggle = nav.querySelector('.nav-toggle');
    const links = nav.querySelector('.nav-links');
    nav.dataset.enhanced = 'true';
    const setOpen = open => {
        links.classList.toggle('active', open);
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    nav.addEventListener('keydown', e => {
        if (e.key === 'Escape' && links.classList.contains('active')) {
            setOpen(false); toggle.focus();
        }
    });
    links.addEventListener('click', () => setOpen(false));
    const desktop = matchMedia('(min-width: 801px)');
    desktop.addEventListener('change', () => setOpen(false));
    const current = location.pathname.split('/').pop() || 'index.html';
    nav.querySelectorAll('a').forEach(a => {
        if (a.getAttribute('href') === current) a.setAttribute('aria-current', 'page');
    });
}
