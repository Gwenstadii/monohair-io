function initSpecimen(root) {
    if (!root) return;

    const stage = root.querySelector('.specimen-stage');
    const picker = root.querySelector('.view-picker');
    const slider = root.querySelector('input[type="range"]');

    function updateView() {
        const view = picker.querySelector('input:checked');
        const angle = view.parentElement.textContent.trim();
        stage.dataset.view = view.value;
        stage.setAttribute('aria-label', `${angle}正交渲染对比：左侧为剪前波浪长发，右侧为剪后短发`);
    }

    function updateSplit() {
        stage.style.setProperty('--split', `${slider.value}%`);
        slider.setAttribute('aria-valuetext', `剪前占 ${slider.value}%`);
    }

    function dragSplit(event) {
        const bounds = stage.getBoundingClientRect();
        slider.value = Math.round((event.clientX - bounds.left) / bounds.width * 100);
        updateSplit();
    }

    picker.addEventListener('change', updateView);
    slider.addEventListener('input', updateSplit);
    stage.addEventListener('pointerdown', (event) => {
        if (!event.isPrimary || event.button !== 0) return;
        stage.setPointerCapture(event.pointerId);
        dragSplit(event);
    });
    stage.addEventListener('pointermove', (event) => {
        if (stage.hasPointerCapture(event.pointerId)) dragSplit(event);
    });
    stage.classList.add('is-interactive');
    updateView();
    updateSplit();
    picker.hidden = false;
    slider.parentElement.hidden = false;
}

function initPrinciplesFilm(root) {
    const video = root?.querySelector('.principles-film video');
    if (!video) return;

    root.querySelector('.principles-chapters')?.addEventListener('click', (event) => {
        const link = event.target.closest('a');
        if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || video.error) return;

        const start = Number(new URLSearchParams(link.hash.slice(1)).get('t'));
        event.preventDefault();
        video.currentTime = start;
        video.scrollIntoView({ block: 'start' });
        video.focus({ preventScroll: true });
        video.play().catch(() => {});
    });
}
