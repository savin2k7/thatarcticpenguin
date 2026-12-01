function setupThresholdImages() {
    const images = document.querySelectorAll('.threshold-hover');

    images.forEach(img => {
        if (img.dataset.initialized) return;
        img.dataset.initialized = 'true';

        const grid = img.parentNode;
        const wrapper = document.createElement('div');
        wrapper.className = 'threshold-hover-wrapper';
        wrapper.dataset.category = img.dataset.category || '';
        if (img.dataset.score) wrapper.dataset.score = img.dataset.score;
        wrapper.style.aspectRatio = `${img.width || 220} / ${img.height || 350}`;

        grid.insertBefore(wrapper, img);
        wrapper.appendChild(img);
        img.classList.add('processed');
        img.loading = 'eager';
        img.decoding = 'async';

        const original = document.createElement('img');
        original.className = 'original-hover';
        original.alt = '';
        original.src = img.dataset.src;
        original.loading = 'eager';
        original.decoding = 'async';
        original.fetchPriority = 'low';
        original.dataset.cached = 'true';
        wrapper.appendChild(original);

        if (img.dataset.note) {
            const note = document.createElement('div');
            note.className = 'garden-note';
            note.textContent = img.dataset.note;
            wrapper.appendChild(note);
        }

        if (img.dataset.rating) {
            const ratingBar = document.createElement('div');
            ratingBar.textContent = img.dataset.rating;
            ratingBar.className = 'rating-bar';
            wrapper.appendChild(ratingBar);
        }

        wrapper.addEventListener('click', event => {
            if ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 768) {
                document.querySelectorAll('.threshold-hover-wrapper.active').forEach(item => {
                    if (item !== wrapper) item.classList.remove('active');
                });
                wrapper.classList.toggle('active');
                event.stopPropagation();
            }
        });
    });

    document.addEventListener('click', () => {
        document.querySelectorAll('.threshold-hover-wrapper.active').forEach(wrapper => wrapper.classList.remove('active'));
    });
}

document.addEventListener('DOMContentLoaded', setupThresholdImages);
