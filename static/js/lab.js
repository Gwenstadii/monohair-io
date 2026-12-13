(() => {
    const carousel = document.querySelector('.lab-carousel');
    if (!carousel) return;
    const deck = carousel.querySelector('.lab-deck');
    const cards = [...deck.querySelectorAll('.lab-slide')];
    const player = carousel.querySelector('.lab-player');
    const video = player.querySelector('video');
    const prev = carousel.querySelector('.lab-prev');
    const next = carousel.querySelector('.lab-next');
    const dots = carousel.querySelector('.lab-dots');
    const info = carousel.querySelector('.lab-info');
    const error = carousel.querySelector('.lab-error');
    const stops = [0, 62, 100, 128];
    const pad = value => String(value).padStart(2, '0');
    let active = 0;
    let drag;
    let pendingDrag = 0;
    let ignoreClick = false;
    let wheelDelta = 0;
    let wheelAt = -Infinity;
    let wheelCooldown = 0;

    const selectors = cards.map((card, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', `${index + 1}. ${card.dataset.title}`);
        button.addEventListener('click', () => select(index));
        dots.append(button);
        return button;
    });

    function place(shift = 0) {
        cards.forEach((card, index) => {
            const offset = index - active + shift;
            const distance = Math.min(Math.abs(offset), 3);
            const slot = Math.floor(distance);
            const left = Math.sign(offset) * (stops[slot] + (stops[Math.min(slot + 1, 3)] - stops[slot]) * (distance - slot));
            const scale = 1 - .18 * Math.min(distance, 2);
            const tilt = Math.sign(offset) * Math.min(distance, 1) * 10;
            card.style.transform = `translateX(-50%) translateX(${left}%) scale(${scale}) rotateY(${tilt}deg)`;
            // Opaque side cards keep the next cover from bleeding through while sliding.
            card.style.filter = `brightness(${1 - .32 * Math.min(2, distance)})`;
            card.style.opacity = Math.min(1, 3 - distance);
            card.style.zIndex = String(10 - Math.round(distance * 2));
            card.style.pointerEvents = distance >= 3 ? 'none' : '';
        });
    }

    function sync() {
        const card = cards[active];
        cards.forEach((entry, index) => {
            const selected = index === active;
            entry.classList.toggle('is-focus', selected);
            entry.tabIndex = selected && player.hidden ? 0 : -1;
            entry.setAttribute('aria-hidden', String(!selected || !player.hidden));
            selectors[index].setAttribute('aria-current', String(selected));
        });
        prev.disabled = active === 0;
        next.disabled = active === cards.length - 1;
        info.querySelector('.lab-count').textContent = `${pad(active + 1)} / ${pad(cards.length)}`;
        info.querySelector('h4').textContent = card.dataset.title;
        info.querySelector('.lab-summary').textContent = card.dataset.summary;
        info.querySelector('.lab-meta').textContent = card.dataset.meta;
        place();
    }

    function stop() {
        if (player.hidden) return;
        player.hidden = true;
        video.pause();
        video.removeAttribute('src');
        video.load();
    }

    function select(index) {
        const selected = Math.max(0, Math.min(cards.length - 1, index));
        if (selected === active) return place();
        const focus = document.activeElement;
        const restoreFocus = deck.contains(focus) || player.contains(focus);
        stop();
        error.hidden = true;
        active = selected;
        sync();
        if (restoreFocus || focus === prev && prev.disabled || focus === next && next.disabled) {
            cards[active].focus({ preventScroll: true });
        }
    }

    function play() {
        const card = cards[active];
        error.hidden = true;
        player.hidden = false;
        video.poster = card.querySelector('img').src;
        video.src = card.href;
        video.setAttribute('aria-label', card.dataset.title);
        sync();
        video.focus({ preventScroll: true });
        video.play().catch(problem => {
            if (!player.hidden && video.src === card.href && problem.name === 'NotSupportedError') showError();
        });
    }

    function showError() {
        if (player.hidden) return;
        const restoreFocus = player.contains(document.activeElement);
        stop();
        sync();
        const link = error.querySelector('a');
        link.href = cards[active].href;
        error.hidden = false;
        if (restoreFocus) link.focus({ preventScroll: true });
    }

    function closeVideo() {
        stop();
        sync();
        cards[active].focus({ preventScroll: true });
    }

    function displacement(event) {
        const shift = (event.clientX - drag.left) / (drag.width * .62);
        const lower = active - cards.length + 1;
        return shift > active ? active + (shift - active) * .3 : shift < lower ? lower + (shift - lower) * .3 : shift;
    }

    function settle(event, canceled = false) {
        if (drag?.id !== event.pointerId) return;
        cancelAnimationFrame(pendingDrag);
        pendingDrag = 0;
        if (drag.moving) {
            const shift = displacement(event);
            deck.classList.remove('dragging');
            if (!canceled && Math.abs(shift) >= .16) select(active - Math.sign(shift));
            else place();
        }
        drag = null;
    }

    deck.addEventListener('pointerdown', event => {
        if (event.button !== 0 || !event.isPrimary) return;
        ignoreClick = false;
        drag = { id: event.pointerId, left: event.clientX, top: event.clientY, width: cards[active].offsetWidth, moving: false };
    });
    deck.addEventListener('pointermove', event => {
        if (drag?.id !== event.pointerId) return;
        const distance = Math.abs(event.clientX - drag.left);
        if (!drag.moving) {
            if (distance < 6 || distance < Math.abs(event.clientY - drag.top)) return;
            drag.moving = ignoreClick = true;
            deck.setPointerCapture(event.pointerId);
            deck.classList.add('dragging');
        }
        drag.shift = displacement(event);
        if (!pendingDrag) pendingDrag = requestAnimationFrame(() => {
            pendingDrag = 0;
            if (drag?.moving) place(drag.shift);
        });
    });
    deck.addEventListener('pointerup', event => settle(event));
    deck.addEventListener('pointercancel', event => settle(event, true));
    deck.addEventListener('lostpointercapture', event => {
        if (event.target === deck) settle(event, true);
    });
    deck.addEventListener('dragstart', event => event.preventDefault());
    deck.addEventListener('click', event => {
        if (ignoreClick && event.detail) {
            ignoreClick = false;
            event.preventDefault();
            return;
        }
        const index = cards.indexOf(event.target.closest('.lab-slide'));
        if (index < 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        index === active ? play() : select(index);
    });
    deck.addEventListener('wheel', event => {
        if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
        event.preventDefault();
        if (event.timeStamp < wheelCooldown) return;
        if (event.timeStamp - wheelAt > 180) wheelDelta = 0;
        wheelAt = event.timeStamp;
        wheelDelta += event.deltaX * (event.deltaMode === 1 ? 16 : 1);
        if (Math.abs(wheelDelta) >= 40) {
            select(active + Math.sign(wheelDelta));
            wheelDelta = 0;
            wheelCooldown = event.timeStamp + 420;
        }
    }, { passive: false });

    document.addEventListener('keydown', event => {
        if (!carousel.contains(event.target)) {
            if (event.target !== document.body || !carousel.matches(':hover') ||
                !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        }
        if (event.key === 'Escape' && !player.hidden) return closeVideo();
        if (event.target === video || event.metaKey || event.ctrlKey || event.altKey) return;
        const index = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: cards.length - 1 }[event.key];
        if (typeof index !== 'number') return;
        event.preventDefault();
        select(index);
    });
    prev.addEventListener('click', () => select(active - 1));
    next.addEventListener('click', () => select(active + 1));
    player.querySelector('.lab-close').addEventListener('click', closeVideo);
    video.addEventListener('error', showError);
    window.addEventListener('pagehide', () => video.pause());

    deck.classList.add('instant');
    carousel.classList.add('is-ready');
    [prev, next, dots, info].forEach(element => { element.hidden = false; });
    sync();
    requestAnimationFrame(() => deck.classList.remove('instant'));
})();
