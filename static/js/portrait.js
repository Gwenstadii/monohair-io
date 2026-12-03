const turn = 36;
const views = { front: 0, side: 9, back: 18 };
const atlasColumns = 10;
const atlasRows = 8;
const atlas = new URL('../assets/monohair/portrait-scrub.webp', import.meta.url);
const atlasHD = new URL('../assets/monohair/portrait-scrub-hd.webp', import.meta.url);
const wrap = value => (value % turn + turn) % turn;

function setupPortrait(root) {
    const stage = root.querySelector('.portrait-stage');
    const status = root.querySelector('.portrait-status');
    const load = root.querySelector('.portrait-load');
    const tools = root.querySelector('.portrait-tools');
    const viewButtons = tools.querySelectorAll('[data-view]');
    const spin = root.querySelector('[data-spin]');
    const orbit = root.querySelector('.portrait-orbit');
    const frames = root.querySelector('.portrait-frames');
    const context = frames.getContext('2d', { alpha: true });
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const useHighResolution = matchMedia('(min-width: 760px)').matches && !navigator.connection?.saveData;
    const preview = new Image();
    let live;
    let mode = reduceMotion.matches || navigator.connection?.saveData ? 'still' : 'orbit';
    let rotating = mode === 'orbit';
    let visible = false;
    let angle = 1.8;
    let pointer;
    let pending = 0;
    let drawn = -1;
    let atlasRequested = false;
    let atlasReady = false;
    let videoReady = false;
    let videoFailed = false;
    let seekOrbit = false;

    function drawPreview() {
        pending = 0;
        if (live || mode !== 'scrub' || !atlasReady || document.hidden) return;
        const count = atlasColumns * atlasRows;
        const frame = Math.round(wrap(angle) / turn * count) % count;
        const tile = preview.naturalWidth / atlasColumns;
        const size = Math.min(tile, Math.round(stage.clientWidth * Math.min(devicePixelRatio || 1, 1.5)));
        if (!size || frame === drawn && frames.width === size) return;
        if (frames.width !== size) frames.width = frames.height = size;
        drawn = frame;
        context.clearRect(0, 0, size, size);
        context.drawImage(preview, (frame % atlasColumns) * tile, Math.floor(frame / atlasColumns) * tile, tile, tile, 0, 0, size, size);
    }

    function queuePreview() {
        if (!pending && visible && !document.hidden && !live && mode === 'scrub' && atlasReady) {
            pending = requestAnimationFrame(drawPreview);
        }
    }

    function showSurface() {
        const showFrames = !live && mode === 'scrub' && atlasReady;
        const showVideo = !live && !showFrames && videoReady && mode !== 'still';
        frames.hidden = !showFrames;
        orbit.hidden = !showVideo;
        root.classList.toggle('portrait-preview', showFrames || showVideo);
        queuePreview();
    }

    function prepareScrub() {
        if (atlasRequested || !context) return;
        atlasRequested = true;
        preview.fetchPriority = 'low';
        preview.src = useHighResolution ? atlasHD : atlas;
    }

    function selectView(current) {
        for (const button of viewButtons) {
            if (button === current) button.setAttribute('aria-current', 'true');
            else button.removeAttribute('aria-current');
        }
    }

    function showSpin(value) {
        if (value) selectView();
        spin.setAttribute('aria-pressed', String(value));
        spin.textContent = value ? '暂停旋转' : '自动旋转';
    }

    function syncPlayback() {
        if (live || load.disabled || !visible || document.hidden || mode !== 'orbit' || !rotating || videoFailed) {
            if (!orbit.paused) orbit.pause();
            return;
        }
        if (!orbit.hasAttribute('src')) orbit.src = useHighResolution ? orbit.dataset.srcHd : orbit.dataset.src;
        orbit.play().catch(error => {
            if (error.name === 'NotAllowedError' && mode === 'orbit') {
                rotating = false;
                showSpin(false);
            }
        });
    }

    function previewAngle() {
        if (mode === 'orbit' && videoReady && Number.isFinite(orbit.duration)) return orbit.currentTime / orbit.duration * turn;
        return angle;
    }

    function scrubTo(nextAngle) {
        angle = wrap(nextAngle);
        mode = 'scrub';
        rotating = false;
        showSpin(false);
        syncPlayback();
        prepareScrub();
        showSurface();
    }

    function resetLive(message = '') {
        live?.dispose();
        live = null;
        selectView();
        root.classList.remove('portrait-ready');
        load.textContent = '全量实时 3D';
        load.disabled = false;
        load.setAttribute('aria-pressed', 'false');
        status.textContent = message;
        showSpin(rotating);
        showSurface();
        syncPlayback();
    }

    function seekToAngle() {
        if (!seekOrbit || !Number.isFinite(orbit.duration)) return;
        orbit.currentTime = wrap(angle) / turn * orbit.duration;
        seekOrbit = false;
    }

    function showPlayingOrbit() {
        if (mode !== 'orbit' || live) return;
        videoReady = true;
        showSurface();
    }

    orbit.addEventListener('loadedmetadata', seekToAngle);
    orbit.addEventListener('playing', showPlayingOrbit);
    orbit.addEventListener('error', () => {
        if (orbit.getAttribute('src') === orbit.dataset.srcHd) {
            orbit.src = orbit.dataset.src;
            syncPlayback();
            return;
        }
        videoFailed = true;
        videoReady = false;
        if (!live && mode === 'orbit') {
            status.textContent = '旋转视频暂时不可用，可以拖动观察。';
            scrubTo(angle);
        }
    });
    preview.onload = () => {
        atlasReady = true;
        showSurface();
    };
    preview.onerror = () => {
        atlasRequested = false;
        selectView();
        if (!live && mode === 'scrub') status.textContent = '手动视角暂时不可用，可尝试全量实时 3D。';
    };

    stage.addEventListener('pointerdown', event => {
        if (live || !event.isPrimary || event.button !== 0) return;
        pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, angle: previewAngle(), moving: false };
    });
    stage.addEventListener('pointermove', event => {
        if (live || pointer?.id !== event.pointerId) return;
        const dx = event.clientX - pointer.x;
        if (!pointer.moving) {
            if (Math.abs(dx) < 4 || Math.abs(dx) < Math.abs(event.clientY - pointer.y)) return;
            pointer.moving = true;
            selectView();
            stage.setPointerCapture(event.pointerId);
        }
        scrubTo(pointer.angle + dx / 9);
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        stage.addEventListener(event, () => { pointer = null; });
    }
    viewButtons.forEach(button => button.addEventListener('click', () => {
        const view = views[button.dataset.view];
        if (live) live.view(view);
        else scrubTo(view);
        selectView(button);
    }));
    spin.addEventListener('click', () => {
        if (live) return live.setSpin(spin.getAttribute('aria-pressed') !== 'true');
        if (rotating) {
            rotating = false;
        } else {
            if (videoFailed) {
                videoFailed = false;
                status.textContent = '';
                orbit.removeAttribute('src');
            }
            if (mode !== 'orbit') {
                seekOrbit = true;
                seekToAngle();
                mode = 'orbit';
            }
            rotating = true;
        }
        showSpin(rotating);
        syncPlayback();
    });
    reduceMotion.addEventListener('change', event => {
        if (!event.matches) return;
        if (live) return live.setSpin(false);
        rotating = false;
        showSpin(false);
        syncPlayback();
    });
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        queuePreview();
        syncPlayback();
    }, { threshold: .08 }).observe(stage);
    new ResizeObserver(queuePreview).observe(stage);
    document.addEventListener('visibilitychange', () => {
        queuePreview();
        syncPlayback();
    });
    window.addEventListener('pagehide', event => {
        orbit.pause();
        if (!event.persisted) live?.dispose();
    });
    window.addEventListener('pageshow', syncPlayback);

    load.addEventListener('click', async () => {
        if (live) return resetLive();
        angle = previewAngle();
        load.disabled = true;
        syncPlayback();
        status.textContent = '正在加载全量发丝…';
        let phase = 'module';
        try {
            const { openPortrait } = await import('./portrait-live.js');
            live = await openPortrait(stage, {
                onPhase: value => { phase = value; },
                onSpin: showSpin,
                onInteract: () => selectView(),
                onLost: () => resetLive('实时渲染中断，已切回轻量预览。')
            });
            selectView();
            root.classList.add('portrait-ready');
            showSurface();
            live.view(angle);
            status.textContent = '';
            load.textContent = '返回轻量预览';
            load.setAttribute('aria-pressed', 'true');
        } catch (error) {
            console.warn('Portrait:', phase, error);
            const message = phase === 'webgl' ? '浏览器未提供 WebGL 2。' : phase === 'render' ? '实时渲染失败。' : '实时模型未能下载或解码。';
            resetLive(message);
        } finally {
            load.disabled = false;
        }
    });
    load.hidden = false;
    tools.hidden = false;
    showSpin(rotating);
}

const portrait = document.querySelector('[data-portrait]');
if (portrait) setupPortrait(portrait);
