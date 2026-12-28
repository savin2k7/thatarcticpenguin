let searchScriptPromise;
let searchScriptLoaded = false;

function loadSearchScript() {
    if (searchScriptLoaded) return Promise.resolve();
    if (searchScriptPromise) return searchScriptPromise;

    searchScriptPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = window.SEARCH_SCRIPT_URL || '/js/search.js';
        script.onload = () => {
            searchScriptLoaded = true;
            resolve();
        };
        script.onerror = reject;
        document.head.appendChild(script);
    }).catch(error => {
        searchScriptPromise = null;
        throw error;
    });

    return searchScriptPromise;
}

document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('mobile-menu-btn');
    const menu = document.getElementById('mobile-menu-overlay');

    if (button && menu) {
        const setOpen = open => {
            button.classList.toggle('open', open);
            menu.classList.toggle('open', open);
            button.setAttribute('aria-expanded', String(open));
        };

        button.addEventListener('click', () => {
            setOpen(button.getAttribute('aria-expanded') !== 'true');
        });

        menu.addEventListener('click', event => {
            if (event.target.closest('a, .search-trigger')) setOpen(false);
        });

        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') setOpen(false);
        });
    }
});

document.addEventListener('click', event => {
    const trigger = event.target.closest('.search-trigger');
    if (!trigger || searchScriptLoaded) return;

    event.preventDefault();
    loadSearchScript().then(() => {
        trigger.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }).catch(() => {});
});

document.addEventListener('keydown', event => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k' || searchScriptLoaded) return;

    event.preventDefault();
    loadSearchScript().then(() => {
        document.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'k',
            ctrlKey: event.ctrlKey,
            metaKey: event.metaKey,
            bubbles: true
        }));
    }).catch(() => {});
});
