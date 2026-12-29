// Original images remain direct links; where supported, open them at full available size.
if (typeof HTMLDialogElement !== 'undefined') {
    const dialog = document.createElement('dialog');
    dialog.className = 'lightbox';
    dialog.setAttribute('aria-label', 'Photograph viewer');
    dialog.innerHTML = '<div class="lightbox-head"><button type="button" class="button">Close</button></div><figure><img alt=""><figcaption></figcaption></figure>';
    document.body.append(dialog);
    const image = dialog.querySelector('img');
    const caption = dialog.querySelector('figcaption');
    dialog.querySelector('button').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    document.querySelectorAll('a.image-link').forEach(a => a.addEventListener('click', e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || typeof dialog.showModal !== 'function') return;
        e.preventDefault();
        const original = a.querySelector('img');
        image.src = a.href; image.alt = original.alt;
        caption.textContent = a.closest('figure')?.querySelector('figcaption')?.textContent || original.alt;
        dialog.showModal();
    }));
}
