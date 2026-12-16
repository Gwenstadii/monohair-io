const turn = 36;
const views = { front: 0, side: 9, back: 18 };
const atlasColumns = 10;
const atlasRows = 8;
const wrap = value => (value % turn + turn) % turn;
const previewSizes = '220px';
const switchDuration = 420;

function setupPortrait(root) {
    const display = root.querySelector('.portrait-display');
    const cards = [...display.querySelectorAll('[data-portrait-model]')];
    const activeSizes = cards[0].querySelector('.portrait-poster').sizes;
    const arrows = [...display.querySelectorAll('[data-portrait-step]')];
    const title = root.querySelector('[data-portrait-title]');
    const strands = root.querySelector('[data-portrait-strands]');
    const position = root.querySelector('[data-portrait-position]');
    const stage = root.querySelector('.portrait-stage');
    const status = root.querySelector('.portrait-status');
    const tools = root.querySelector('.portrait-tools');
    const viewButtons = tools.querySelectorAll('[data-view]');
    const spin = root.querySelector('[data-spin]');
    const orbit = root.querySelector('.portrait-orbit');
    const frames = root.querySelector('.portrait-frames');
    const context = frames.getContext('2d', { alpha: true });
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const wideScreen = matchMedia('(min-width: 760px)');
    const useHighResolution = () => wideScreen.matches && !navigator.connection?.saveData;
    let mobileDecode;
    let mobileProbeStarted = false;
    let index = 0;
    let selection = 0;
    let switchTimer = 0;
    let switching = false;
    let autoRotate = true;
    const currentModel = () => cards[index].dataset;
    const shouldRotate = () => autoRotate && !reduceMotion.matches && !navigator.connection?.saveData;
    let preview;
    let rotating = shouldRotate();
    let mode = rotating ? 'orbit' : 'still';
    let visible = false;
    let angle = 1.8;
    let pointer;
    let pending = 0;
    let drawn = -1;
    let atlasReady = false;
    let videoReady = false;
    let videoFailed = false;
    let seekOrbit = true;

    function drawPreview() {
        pending = 0;
        if (mode !== 'scrub' || !atlasReady || document.hidden) return;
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
        if (!pending && !switching && visible && !document.hidden && mode === 'scrub' && atlasReady) {
            pending = requestAnimationFrame(drawPreview);
        }
    }

    function showSurface() {
        const showFrames = !switching && mode === 'scrub' && atlasReady;
        const showVideo = !switching && !showFrames && videoReady && mode !== 'still';
        frames.hidden = !showFrames;
        orbit.hidden = !showVideo;
        root.classList.toggle('portrait-preview', showFrames || showVideo);
        queuePreview();
    }

    function prepareScrub() {
        if (preview || !context) return;
        const image = new Image();
        preview = image;
        image.fetchPriority = 'low';
        image.onload = () => {
            if (preview !== image) return;
            atlasReady = true;
            showSurface();
        };
        image.onerror = () => {
            if (preview !== image) return;
            preview = null;
            selectView();
            if (mode === 'scrub') status.textContent = '手动视角暂时不可用，可以切回自动旋转。';
        };
        const model = currentModel();
        image.src = useHighResolution() ? model.scrubHd : model.scrub;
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

    async function canDecodeMobileOrbit() {
        try {
            const result = await navigator.mediaCapabilities.decodingInfo({
                type: 'file',
                video: {
                    contentType: 'video/mp4; codecs="avc1.640028"',
                    width: 896, height: 896, bitrate: 1400000, framerate: 30
                }
            });
            return result.supported && result.smooth && result.powerEfficient;
        } catch {
            return false;
        }
    }

    function chooseOrbit(model) {
        const connection = navigator.connection;
        if (connection?.saveData || /^(slow-2g|2g|3g)$/.test(connection?.effectiveType)) return model.orbit;
        if (useHighResolution()) return model.orbitHd;
        if (!model.orbitMobile || stage.clientWidth * (devicePixelRatio || 1) <= 640) return model.orbit;
        if (mobileDecode !== undefined) return mobileDecode ? model.orbitMobile : model.orbit;

        if (!mobileProbeStarted) {
            mobileProbeStarted = true;
            const timeout = new Promise(resolve => setTimeout(() => resolve(false), 180));
            Promise.race([canDecodeMobileOrbit(), timeout]).then(supported => {
                mobileDecode = supported;
                syncPlayback();
            });
        }
        return null;
    }

    function syncPlayback() {
        if (switching || !visible || document.hidden || mode !== 'orbit' || !rotating || videoFailed) {
            if (!orbit.paused) orbit.pause();
            return;
        }
        const model = currentModel();
        if (!orbit.hasAttribute('src')) {
            const source = chooseOrbit(model);
            if (!source) return;
            orbit.src = source;
        }
        const request = selection;
        orbit.play().catch(error => {
            if (request === selection && error.name === 'NotAllowedError' && mode === 'orbit') {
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

    function seekToAngle() {
        if (!seekOrbit || !Number.isFinite(orbit.duration)) return;
        orbit.currentTime = wrap(angle) / turn * orbit.duration;
        seekOrbit = false;
    }

    function showPlayingOrbit() {
        if (switching || mode !== 'orbit' || orbit.paused || orbit.readyState < 2) return;
        videoReady = true;
        showSurface();
    }

    orbit.addEventListener('loadedmetadata', seekToAngle);
    orbit.addEventListener('playing', showPlayingOrbit);
    orbit.addEventListener('error', () => {
        if (switching || !orbit.hasAttribute('src')) return;
        const model = currentModel();
        if (orbit.getAttribute('src') !== model.orbit) {
            angle = previewAngle();
            videoReady = false;
            seekOrbit = true;
            orbit.src = model.orbit;
            showSurface();
            syncPlayback();
            return;
        }
        videoFailed = true;
        videoReady = false;
        if (mode === 'orbit') {
            status.textContent = '旋转视频暂时不可用，可以拖动观察。';
            scrubTo(angle);
        }
    });

    function selectModel(step) {
        clearTimeout(switchTimer);
        const outgoing = index;
        index = (index + step + cards.length) % cards.length;
        selection++;
        switching = !reduceMotion.matches;

        orbit.pause();
        if (orbit.hasAttribute('src')) {
            orbit.removeAttribute('src');
            orbit.load();
        }
        if (pointer && stage.hasPointerCapture(pointer.id)) stage.releasePointerCapture(pointer.id);
        pointer = null;
        if (preview && !atlasReady) preview.removeAttribute('src');
        preview = null;
        atlasReady = false;
        videoFailed = false;
        videoReady = false;
        seekOrbit = true;
        angle = 1.8;
        drawn = -1;
        cancelAnimationFrame(pending);
        pending = 0;
        context?.clearRect(0, 0, frames.width, frames.height);
        status.textContent = '';
        rotating = shouldRotate();
        mode = rotating ? 'orbit' : 'still';
        selectView();
        showSpin(rotating);
        showSurface();

        cards.forEach((card, candidate) => {
            const active = candidate === index;
            const next = candidate === (index + 1) % cards.length;
            card.classList.toggle('is-wrapping', candidate !== outgoing && !active);
            card.dataset.position = active ? 'current' : next ? 'next' : 'previous';
            card.setAttribute('aria-hidden', String(!active));
            card.querySelector('.portrait-poster').sizes = active ? activeSizes : previewSizes;
        });
        const model = currentModel();
        title.textContent = model.title;
        strands.textContent = `${model.strands} 根发丝 · 平均 ${model.avg} cm`;
        position.textContent = String(index + 1).padStart(2, '0') + ' / ' + String(cards.length).padStart(2, '0');
        frames.setAttribute('aria-label', model.title + '头模的 360° 预览');

        function settle() {
            switching = false;
            showSurface();
            syncPlayback();
        }
        if (switching) switchTimer = setTimeout(settle, switchDuration);
        else settle();
    }

    for (const card of cards) card.hidden = false;
    for (const arrow of arrows) {
        arrow.hidden = false;
        arrow.addEventListener('click', () => selectModel(Number(arrow.dataset.portraitStep)));
    }
    position.hidden = false;
    display.addEventListener('keydown', event => {
        if (event.ctrlKey || event.metaKey || event.altKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        selectModel(event.key === 'ArrowLeft' ? -1 : 1);
    });

    stage.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, angle: previewAngle(), moving: false };
    });
    stage.addEventListener('pointermove', event => {
        if (pointer?.id !== event.pointerId) return;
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
        scrubTo(view);
        selectView(button);
    }));
    spin.addEventListener('click', () => {
        if (rotating) {
            rotating = false;
            autoRotate = false;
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
            autoRotate = true;
        }
        showSpin(rotating);
        syncPlayback();
    });
    reduceMotion.addEventListener('change', event => {
        if (!event.matches) return;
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
    window.addEventListener('pagehide', () => orbit.pause());
    window.addEventListener('pageshow', syncPlayback);

    tools.hidden = false;
    showSpin(rotating);
}

const portrait = document.querySelector('[data-portrait]');
if (portrait) setupPortrait(portrait);
