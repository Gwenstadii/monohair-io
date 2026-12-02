const frameCount = 36;
const gridSize = 6;
const tickMs = 180;
const views = { front: 0, side: 9, back: 18 };
const turntable = new URL('../assets/monohair/portrait-turntable.webp', import.meta.url);

function setupPortrait(root) {
    const stage = root.querySelector('.portrait-stage');
    const status = root.querySelector('.portrait-status');
    const load = root.querySelector('.portrait-load');
    const tools = root.querySelector('.portrait-tools');
    const spin = root.querySelector('[data-spin]');
    const viewButtons = [...root.querySelectorAll('.portrait-views button')];
    const frames = root.querySelector('.portrait-frames');
    const context = frames.getContext('2d', { alpha: true });
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let live;
    let ready = false;
    let visible = false;
    let angle = 2;
    let rotating = !reduceMotion.matches && !navigator.connection?.saveData;
    let pointerStart;
    let timer;
    let pending = 0;
    let displayed = -1;
    const preview = new Image();

    function drawPreview() {
        pending = 0;
        if (!ready || live) return;
        const frame = (Math.round(angle) % frameCount + frameCount) % frameCount;
        const size = Math.max(1, Math.min(preview.naturalWidth / gridSize, Math.round(frames.clientWidth * Math.min(devicePixelRatio || 1, 1.5))));
        if (frame === displayed && frames.width === size) return;
        if (frames.width !== size) frames.width = frames.height = size;
        displayed = frame;
        const tile = preview.naturalWidth / gridSize;
        context.clearRect(0, 0, size, size);
        context.drawImage(preview, (frame % gridSize) * tile, Math.floor(frame / gridSize) * tile, tile, tile, 0, 0, size, size);
    }

    function queuePreview() {
        if (!pending && visible && !document.hidden && !live && ready) pending = requestAnimationFrame(drawPreview);
    }

    function syncTimer() {
        clearInterval(timer);
        if (rotating && visible && !document.hidden && !live && ready) {
            timer = setInterval(() => { angle = (angle + 1) % frameCount; queuePreview(); }, tickMs);
        }
    }

    function showSpin(value) {
        spin.setAttribute('aria-pressed', String(value));
        spin.textContent = value ? '暂停旋转' : '自动旋转';
    }

    function setPreviewSpin(value) {
        rotating = value;
        showSpin(value);
        syncTimer();
    }

    function showPreview(message = '') {
        live?.dispose();
        live = null;
        root.classList.remove('portrait-ready');
        root.classList.toggle('portrait-preview', ready);
        frames.hidden = !ready;
        viewButtons.forEach(button => { button.disabled = !ready; });
        spin.disabled = !ready;
        status.textContent = message;
        load.textContent = '全量实时 3D';
        load.disabled = false;
        load.setAttribute('aria-pressed', 'false');
        setPreviewSpin(rotating);
        queuePreview();
    }

    preview.onload = () => {
        ready = Boolean(context);
        if (!live && !load.disabled) showPreview(ready ? '' : '预览画布不可用。');
        else if (!live && ready) {
            frames.hidden = false;
            root.classList.add('portrait-preview');
            viewButtons.forEach(button => { button.disabled = false; });
            spin.disabled = false;
            queuePreview();
            syncTimer();
        }
    };
    preview.onerror = () => {
        if (!live && !load.disabled) showPreview('360° 预览未能加载，可尝试全量实时 3D。');
    };
    preview.fetchPriority = 'low';
    preview.src = turntable;

    frames.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        frames.setPointerCapture(event.pointerId);
        pointerStart = [event.clientX, angle];
        setPreviewSpin(false);
    });
    frames.addEventListener('pointermove', event => {
        if (!pointerStart || !frames.hasPointerCapture(event.pointerId)) return;
        angle = pointerStart[1] + (event.clientX - pointerStart[0]) / 9;
        queuePreview();
    });
    viewButtons.forEach(button => button.addEventListener('click', () => {
        angle = views[button.dataset.view];
        if (live) return live.view(angle);
        setPreviewSpin(false);
        queuePreview();
    }));
    spin.addEventListener('click', () => {
        if (live) return live.setSpin(spin.getAttribute('aria-pressed') !== 'true');
        setPreviewSpin(!rotating);
    });
    reduceMotion.addEventListener('change', event => {
        if (event.matches) live ? live.setSpin(false) : setPreviewSpin(false);
    });
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        queuePreview();
        syncTimer();
    }).observe(stage);
    new ResizeObserver(queuePreview).observe(stage);
    document.addEventListener('visibilitychange', () => {
        queuePreview();
        syncTimer();
    });
    window.addEventListener('pagehide', event => { if (!event.persisted) live?.dispose(); });

    load.addEventListener('click', async () => {
        if (live) return showPreview();
        load.disabled = true;
        status.textContent = '正在加载全量发丝…';
        let phase = 'module';
        try {
            const { openPortrait } = await import('./portrait-live.js');
            live = await openPortrait(stage, {
                onPhase: value => { phase = value; },
                onSpin: showSpin,
                onLost: () => showPreview('实时渲染中断，已切回轻量预览。')
            });
            root.classList.add('portrait-ready');
            frames.hidden = true;
            live.view(angle);
            syncTimer();
            viewButtons.forEach(button => { button.disabled = false; });
            spin.disabled = false;
            status.textContent = '';
            load.textContent = '返回轻量预览';
            load.setAttribute('aria-pressed', 'true');
        } catch (error) {
            console.warn('Portrait:', phase, error);
            const message = phase === 'webgl' ? '浏览器未提供 WebGL 2。' : phase === 'render' ? '实时渲染失败。' : '实时模型未能下载或解码。';
            showPreview(message);
        } finally {
            load.disabled = false;
        }
    });
    load.hidden = false;
    tools.hidden = false;
    showPreview();
}

const portrait = document.querySelector('[data-portrait]');
if (portrait) setupPortrait(portrait);
