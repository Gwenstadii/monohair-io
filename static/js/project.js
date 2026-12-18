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

    panels.forEach(initWorkbenchPreview);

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
    const picker = root.querySelector('.view-picker:not(.case-picker)');
    const plans = root.querySelector('.case-picker');
    const note = root.querySelector('[data-cut-note]');
    const slider = root.querySelector('input[type="range"]');
    const message = root.querySelector('.specimen-message');
    const layers = [...stage.querySelectorAll('.specimen-layer')];
    let viewRequest = 0;

    async function updateView() {
        const view = picker.querySelector('input:checked');
        const plan = plans.querySelector('input:checked').value;
        const request = ++viewRequest;
        message.textContent = '';
        if (view.value === stage.dataset.view && plan === stage.dataset.plan) return;

        const sources = layers.map(layer => layer.dataset[view.value]);
        if (plan === 'outline') sources[0] = `static/assets/monohair/outline-${view.value}.webp`;
        message.textContent = '正在加载对照…';
        try {
            await Promise.all(sources.map(source => {
                const preview = new Image();
                preview.src = source;
                return preview.decode();
            }));
        } catch {
            if (request !== viewRequest) return;
            picker.querySelector('input[value="' + stage.dataset.view + '"]').checked = true;
            plans.querySelector(`input[value="${stage.dataset.plan}"]`).checked = true;
            message.textContent = '加载失败，请再试一次。';
            return;
        }
        if (request !== viewRequest) return;
        layers.forEach((layer, index) => { layer.src = sources[index]; });
        stage.dataset.view = view.value;
        stage.dataset.plan = plan;
        note.textContent = plan === 'outline'
            ? '修外轮廓 · 前 2 步有 30,009 根发丝剪短超过 2 cm'
            : '分层锁骨发 · 完成全部 6 步';
        const angle = view.parentElement.textContent.trim();
        stage.setAttribute('aria-label', `${angle}对照，左侧为剪前波浪长发，右侧为${note.textContent}`);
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

    plans.addEventListener('change', updateView);
    picker.addEventListener('change', updateView);
    slider.addEventListener('input', updateSplit);
    stage.addEventListener('pointerdown', (event) => {
        if (!event.isPrimary || event.button !== 0) return;
        event.preventDefault();
        slider.focus({ preventScroll: true });
        stage.setPointerCapture(event.pointerId);
        dragSplit(event);
    });
    stage.addEventListener('pointermove', (event) => {
        if (stage.hasPointerCapture(event.pointerId)) dragSplit(event);
    });
    stage.classList.add('is-interactive');
    updateSplit();
    plans.hidden = false;
    picker.hidden = false;
    slider.parentElement.hidden = false;
}

function initScoreComparison(chart) {
    const rows = [...(chart?.querySelectorAll('.planning-bars li') || [])];
    const reference = chart?.querySelector('.planning-full meter');
    if (!reference || !rows.length) return;

    const readout = document.createElement('p');
    readout.className = 'score-comparison';
    readout.setAttribute('role', 'status');
    const bars = chart.querySelector('.planning-bars');
    bars.after(readout);
    chart.style.setProperty('--reference', reference.value * 100 + '%');

    function compare(row) {
        const name = row.querySelector('.planning-bar-label').firstChild.textContent.trim();
        const gap = reference.value - row.querySelector('meter').value;
        readout.textContent = gap === 0
            ? '完整方案包括剪发、烫发、定型和干剪。'
            : `${name}比完整方案${gap > 0 ? '低' : '高'} ${Math.abs(gap).toFixed(3)}`;
        rows.forEach(item => item.classList.toggle('is-compared', item === row));
    }

    function reset() {
        rows.forEach(row => row.classList.remove('is-compared'));
        readout.textContent = '悬停或点选一行，查看与完整方案的得分差。';
    }
    rows.forEach(row => {
        const label = row.querySelector('.planning-bar-label');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'score-action';
        button.setAttribute('aria-label', '比较' + label.firstChild.textContent.trim() + '和完整方案');
        label.append(button);
        row.addEventListener('pointerenter', () => compare(row));
        button.addEventListener('focus', () => compare(row));
        button.addEventListener('click', () => compare(row));
    });
    bars.addEventListener('pointerleave', () => {
        const focused = bars.querySelector(':focus')?.closest('li');
        if (focused) compare(focused);
        else reset();
    });
    bars.addEventListener('focusout', reset);
    reset();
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

// Leave the original media links usable when native dialogs are unavailable.
const mediaDialog = document.getElementById('media-dialog');
const mediaContent = mediaDialog.querySelector('.media-content');
const zoomButton = mediaDialog.querySelector('.media-zoom');

function setMediaZoom(zoomed, x = 50, y = 50) {
    mediaContent.classList.toggle('actual-size', zoomed);
    zoomButton.textContent = zoomed ? '适应窗口' : '原始尺寸';
    if (zoomed) {
        mediaContent.scrollLeft = mediaContent.scrollWidth * x / 100 - mediaContent.clientWidth / 2;
        mediaContent.scrollTop = mediaContent.scrollHeight * y / 100 - mediaContent.clientHeight / 2;
    }
}

function openMedia(title, media) {
    mediaDialog.querySelector('#media-title').textContent = title;
    mediaContent.replaceChildren(media);
    zoomButton.hidden = media.tagName !== 'IMG';
    setMediaZoom(false);
    mediaDialog.showModal();
}

mediaDialog.querySelector('.media-close').addEventListener('click', () => mediaDialog.close());
mediaDialog.addEventListener('click', event => {
    if (event.target === mediaDialog) mediaDialog.close();
});
mediaDialog.addEventListener('close', () => {
    const video = mediaContent.querySelector('video');
    if (video) {
        video.pause();
        video.removeAttribute('src');
        video.load();
    }
    mediaContent.replaceChildren();
});
zoomButton.addEventListener('click', () => setMediaZoom(!mediaContent.classList.contains('actual-size')));

function plainClick(event) {
    return !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
}

document.addEventListener('click', event => {
    const link = event.target.closest('.planning-agent-case a[href$=".mp4"]');
    if (!link || !plainClick(event) || !mediaDialog.showModal) return;
    event.preventDefault();
    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.src = link.href;
    openMedia('发型互换 A → B · Agent 规划', video);
    video.play().catch(() => {});
});

document.addEventListener('play', event => {
    if (!event.target.matches('video:not(.portrait-orbit)')) return;
    document.querySelectorAll('video:not(.portrait-orbit)').forEach(video => {
        if (video !== event.target) video.pause();
    });
}, true);

const workbenchPoints = {
    'workbench-edit': [[13, 27, '选择操作步骤'], [43, 37, '查看选中发束'], [94, 38, '调整修剪参数']],
    'workbench-process': [[42, 52, '观察剪发动作'], [36, 91, '拖动回放时间线'], [64, 91, '切换剪烫染步骤']],
    'workbench-compare': [[18, 37, '原始发型'], [82, 37, '阶段结果'], [40, 91, '选择对比阶段']]
};

function initWorkbenchPreview(panel) {
    const image = panel.querySelector('img');
    const link = panel.querySelector('figcaption a');
    if (!image || !link || !mediaDialog.showModal) return;
    const title = panel.querySelector('h4').textContent;
    const frame = document.createElement('div');
    frame.className = 'preview-frame';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'preview-trigger';
    trigger.setAttribute('aria-label', '放大截图：' + image.alt);
    trigger.setAttribute('aria-haspopup', 'dialog');
    image.replaceWith(frame);
    frame.append(trigger);
    trigger.append(image);

    function showImage(point) {
        const preview = image.cloneNode();
        preview.loading = 'eager';
        openMedia(point ? title + ' · ' + point[2] : title, preview);
        if (point) setMediaZoom(true, point[0], point[1]);
    }

    trigger.addEventListener('click', () => showImage());
    link.textContent = '放大截图';
    link.setAttribute('aria-label', '放大截图：' + title);
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
        if (!plainClick(event)) return;
        event.preventDefault();
        showImage();
    });
    workbenchPoints[panel.id]?.forEach((point, index) => {
        const pin = document.createElement('button');
        pin.type = 'button';
        pin.className = 'preview-pin';
        pin.style.left = point[0] + '%';
        pin.style.top = point[1] + '%';
        pin.textContent = index + 1;
        pin.setAttribute('aria-label', point[2]);
        pin.setAttribute('aria-haspopup', 'dialog');
        pin.addEventListener('click', () => showImage(point));
        frame.append(pin);
    });
}

const citation = document.querySelector('.citation');
citation.querySelector('[data-cite-url]').textContent = 'https://gwenstadii.github.io/monohair-io/';
citation.querySelector('button').addEventListener('click', async () => {
    const source = citation.querySelector('pre');
    const status = citation.querySelector('[role="status"]');
    try {
        await navigator.clipboard.writeText(source.textContent);
        status.textContent = '已复制';
    } catch {
        window.getSelection().selectAllChildren(source);
        status.textContent = '已选中，请手动复制';
    }
});
