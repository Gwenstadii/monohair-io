function initSectionTransitions(root) {
    if (!root || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const observer = new IntersectionObserver(entries => {
        for (const { target, isIntersecting } of entries) {
            if (!isIntersecting) continue;
            target.classList.add('section-intro-entered');
            target.closest('.section-transition')?.classList.add('section-entered');
            observer.unobserve(target);
        }
    }, { rootMargin: '0px 0px -10% 0px' });

    root.querySelectorAll('[data-section-intro]').forEach(intro => observer.observe(intro));
}

function initWorkbenchTour(root) {
    const tabList = root?.querySelector('[data-workbench-tabs]');
    if (!tabList) return;

    const tabs = [...tabList.querySelectorAll('a')];
    const panels = tabs.map(tab => document.getElementById(tab.hash.slice(1)));
    if (!tabs.length || panels.some(panel => !root.contains(panel))) return;

    function selectTab(index) {
        tabs.forEach((tab, position) => {
            const selected = position === index;
            tab.setAttribute('aria-selected', String(selected));
            tab.tabIndex = selected ? 0 : -1;
            panels[position].hidden = !selected;
        });
    }

    const wideLayout = window.matchMedia('(min-width: 850px)');
    const updateOrientation = () => tabList.setAttribute('aria-orientation', wideLayout.matches ? 'vertical' : 'horizontal');
    tabList.setAttribute('role', 'tablist');
    updateOrientation();
    wideLayout.addEventListener('change', updateOrientation);
    tabs.forEach((tab, index) => {
        const panel = panels[index];
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-controls', panel.id);
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', tab.id);
        panel.tabIndex = 0;

        tab.addEventListener('click', event => {
            if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
            event.preventDefault();
            selectTab(index);
        });

        tab.addEventListener('keydown', event => {
            if (!wideLayout.matches && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) return;
            let nextIndex;
            switch (event.key) {
                case 'ArrowUp':
                case 'ArrowLeft': nextIndex = (index + tabs.length - 1) % tabs.length; break;
                case 'ArrowDown':
                case 'ArrowRight': nextIndex = (index + 1) % tabs.length; break;
                case 'Home': nextIndex = 0; break;
                case 'End': nextIndex = tabs.length - 1; break;
                case ' ': nextIndex = index; break;
                default: return;
            }
            event.preventDefault();
            selectTab(nextIndex);
            tabs[nextIndex].focus({ preventScroll: true });
        });
    });

    selectTab(Math.max(0, tabs.findIndex(tab => tab.hash === window.location.hash)));
}

function initSpecimen(root) {
    if (!root) return;

    const stage = root.querySelector('.specimen-stage');
    const picker = root.querySelector('.view-picker');
    const slider = root.querySelector('input[type="range"]');
    const message = root.querySelector('.specimen-message');
    const layers = [...stage.querySelectorAll('.specimen-layer')];
    let viewRequest = 0;

    async function updateView() {
        const view = picker.querySelector('input:checked');
        const request = ++viewRequest;
        message.textContent = '';
        if (view.value === stage.dataset.view) return;

        const sources = layers.map(layer => layer.dataset[view.value]);
        message.textContent = '正在加载视角…';
        try {
            await Promise.all(sources.map(source => {
                const preview = new Image();
                preview.src = source;
                return preview.decode();
            }));
        } catch {
            if (request !== viewRequest) return;
            picker.querySelector('input[value="' + stage.dataset.view + '"]').checked = true;
            message.textContent = '视角加载失败，请再试一次。';
            return;
        }
        if (request !== viewRequest) return;
        layers.forEach((layer, index) => { layer.src = sources[index]; });
        stage.dataset.view = view.value;
        const angle = view.parentElement.textContent.trim();
        stage.setAttribute('aria-label', `${angle}对照，左侧为剪前波浪长发，右侧为剪后的分层锁骨发`);
        message.textContent = '';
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
    updateSplit();
    picker.hidden = false;
    slider.parentElement.hidden = false;
}

function initPrinciplesFilm(root) {
    const video = root?.querySelector('.principles-film video');
    if (!video) return;

    const links = [...root.querySelectorAll('.principles-chapters a')];
    const starts = links.map(link => Number(new URLSearchParams(link.hash.slice(1)).get('t')));
    let active = -1;

    function updateChapter() {
        const next = starts.findLastIndex(start => start <= video.currentTime);
        if (next === active) return;
        links[active]?.removeAttribute('aria-current');
        links[next]?.setAttribute('aria-current', 'time');
        active = next;
    }

    video.addEventListener('timeupdate', updateChapter);
    video.addEventListener('seeked', updateChapter);
    links.forEach((link, index) => {
        link.addEventListener('click', event => {
            if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || video.error) return;
            event.preventDefault();
            video.currentTime = starts[index];
            video.scrollIntoView({ block: 'center' });
            video.focus({ preventScroll: true });
            video.play().catch(() => {});
        });
    });
}
