// Static strands and a lighter particle layer share the same flow field.
(() => {
    const field = document.querySelector('.strand-field');
    if (!field || !window.ResizeObserver) return;
    const strands = field.querySelector('.strand-lines');
    const particles = field.querySelector('.strand-particles');
    const lines = strands.getContext('2d');
    const dots = particles.getContext('2d');
    if (!lines || !dots) return;

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const copper = '#efb784';
    const pearl = '#b7c9df';
    const points = [];
    const pointer = { x: 0, y: 0, strength: 0, active: false };
    let width, height, radius, scale;
    let frame = 0;
    let lastTime = 0;
    let lastMove = 0;

    // Keep the distribution stable across resizes and mobile browser toolbar changes.
    function compose() {
        const bounds = field.getBoundingClientRect();
        width = bounds.width;
        height = bounds.height;
        if (!width || !height) return;
        radius = Math.min(235, width * .3);
        scale = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2100000 / (width * height)));
        for (const ctx of [lines, dots]) {
            ctx.canvas.width = Math.round(width * scale);
            ctx.canvas.height = Math.round(height * scale);
            ctx.setTransform(scale, 0, 0, scale, 0, 0);
        }
        let seed = 129;
        const random = () => {
            seed = (1664525 * seed + 1013904223) >>> 0;
            return seed / 4294967296;
        };
        points.length = 0;
        const count = Math.min(410, Math.round(width * height / 3700));
        for (let i = 0; i < count; i++) {
            points.push({
                x: random() * width, y: random() * height,
                size: .45 + random() ** 3 * 1.2, opacity: .16 + random() * .46,
                color: random() < .65 ? copper : pearl
            });
        }

        // Each bend is a family of related cubic curves, with flecks along the fibers.
        function bundle(right, color, y0, y1, y2, y3) {
            const span = width * (width < 700 ? .78 : .64);
            const origin = right ? width : 0;
            const direction = right ? -1 : 1;
            const x = t => origin + direction * span * t;
            const ink = lines.createLinearGradient(x(0), 0, x(1), 0);
            ink.addColorStop(0, color);
            ink.addColorStop(.38, color + '88');
            ink.addColorStop(1, color + '00');
            lines.strokeStyle = ink;
            const threads = width < 700 ? 12 : 24;
            for (let i = 0; i < threads; i++) {
                const spread = (i + random()) / threads - .5;
                const a = height * (y0 + .26 * spread);
                const b = height * (y1 - .47 * spread + (random() - .5) * .09);
                const c = height * (y2 + .36 * spread + (random() - .5) * .12);
                const d = height * (y3 + .11 * spread);
                lines.globalAlpha = .06 + .17 * random();
                lines.lineWidth = .45 + random() * .65;
                lines.beginPath();
                lines.moveTo(origin, a);
                lines.bezierCurveTo(x(1 / 3), b, x(2 / 3), c, x(1), d);
                lines.stroke();
                for (let n = 0; n < 7; n++) {
                    const t = random() * .86;
                    const u = 1 - t;
                    const y = u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d;
                    points.push({
                        x: x(t), y: y + (random() - .5) * 36,
                        size: .45 + random() ** 3 * 1.15, opacity: (.25 + .65 * random()) * u, color
                    });
                }
            }
        }

        bundle(false, copper, .31, .21, .81, .53);
        bundle(true, copper, .69, .93, .2, .54);
        bundle(true, pearl, .23, .18, .69, .47);
        paint();
    }

    function paint(left = 0, top = 0, areaWidth = width, areaHeight = height) {
        const { x, y, strength } = pointer;
        const right = left + areaWidth;
        const bottom = top + areaHeight;
        dots.save();
        dots.beginPath();
        dots.rect(left, top, areaWidth, areaHeight);
        dots.clip();
        dots.clearRect(left, top, areaWidth, areaHeight);
        if (strength > 0) {
            const glow = dots.createRadialGradient(x, y, 0, x, y, radius);
            glow.addColorStop(0, '#ffb67224');
            glow.addColorStop(1, '#ffb67200');
            dots.fillStyle = glow;
            dots.globalAlpha = strength;
            dots.fillRect(x - radius, y - radius, radius * 2, radius * 2);
        }
        for (const point of points) {
            if (point.x < left - 4 || point.x > right + 4 || point.y < top - 4 || point.y > bottom + 4) continue;
            const dx = point.x - x;
            const dy = point.y - y;
            const distance = dx * dx + dy * dy;
            const pull = strength * Math.max(0, 1 - distance / (radius * radius)) ** 2;
            // A slight twist draws nearby specks into the wake of the pointer.
            const px = point.x - (dx * .5 + dy * .55) * pull;
            const py = point.y - (dy * .5 - dx * .55) * pull;
            dots.fillStyle = pull > .35 ? '#ffe0b9' : point.color;
            dots.globalAlpha = Math.min(1, point.opacity + .64 * pull);
            dots.beginPath();
            dots.arc(px, py, point.size + pull * 1.25, 0, Math.PI * 2);
            dots.fill();
        }
        dots.restore();
    }

    function animate(now) {
        frame = 0;
        const elapsed = now - lastTime;
        if (elapsed >= 1000 / 32) {
            lastTime = now;
            const target = pointer.active && now - lastMove < 650 ? 1 : 0;
            const ease = 1 - Math.exp(-Math.min(elapsed, 60) / (target ? 90 : 210));
            const previousX = pointer.x;
            const previousY = pointer.y;
            pointer.strength += (target - pointer.strength) * ease;
            pointer.x += (pointer.toX - pointer.x) * ease;
            pointer.y += (pointer.toY - pointer.y) * ease;
            if (!target && pointer.strength < .01) pointer.strength = 0;
            // Repaint only the previous and current influence area, aligned to device pixels.
            const padding = radius + 5;
            const left = Math.floor((Math.min(pointer.x, previousX) - padding) * scale);
            const top = Math.floor((Math.min(pointer.y, previousY) - padding) * scale);
            const right = Math.ceil((Math.max(pointer.x, previousX) + padding) * scale);
            const bottom = Math.ceil((Math.max(pointer.y, previousY) + padding) * scale);
            paint(left / scale, top / scale, (right - left) / scale, (bottom - top) / scale);
        }
        if (pointer.strength || (pointer.active && now - lastMove < 650)) frame = requestAnimationFrame(animate);
    }

    window.addEventListener('pointermove', event => {
        if (event.pointerType === 'touch' || event.buttons || reduced.matches || document.hidden) return;
        if (document.fullscreenElement || event.target.closest('dialog, video, .portrait-stage')) return;
        if (!frame) {
            pointer.x = event.clientX;
            pointer.y = event.clientY;
            frame = requestAnimationFrame(animate);
        }
        pointer.active = true;
        pointer.toX = event.clientX;
        pointer.toY = event.clientY;
        lastMove = performance.now();
    }, { passive: true });

    function reset() {
        cancelAnimationFrame(frame);
        frame = 0;
        pointer.active = false;
        pointer.strength = 0;
        if (!document.hidden && width && height) paint();
    }

    document.documentElement.addEventListener('pointerleave', () => { pointer.active = false; });
    document.addEventListener('visibilitychange', reset);
    reduced.addEventListener('change', reset);
    new ResizeObserver(compose).observe(field);
})();
