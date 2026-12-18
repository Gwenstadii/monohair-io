(() => {
    const root = document.querySelector('[data-like-counter]');
    if (!root) return;

    const button = root.querySelector('[data-like-button]');
    const value = root.querySelector('[data-like-value]');
    const status = root.querySelector('[data-like-status]');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const namespace = 'gwenstadii.github.io';
    const key = 'monohair-io-homepage';
    const readEndpoint = 'https://tallywire.cronpulse.workers.dev/badge/' + namespace + '/' + key + '.svg';
    const voteEndpoint = 'https://tallywire.cronpulse.workers.dev/hit/' + namespace + '/' + key;
    let visibleCount = 0;
    let pending = 0;
    let burstFrame = 0;
    let particles = [];

    function showCount(next) {
        if (!Number.isFinite(next)) return;
        visibleCount = Math.max(visibleCount, next);
        value.textContent = visibleCount.toLocaleString('zh-CN');
    }

    async function fetchWithTimeout(url) {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 7000);
        try {
            const response = await fetch(url + '?t=' + Date.now(), {
                signal: controller.signal,
                cache: 'no-store',
                mode: 'cors'
            });
            if (!response.ok) throw new Error('counter ' + response.status);
            return response;
        } finally {
            window.clearTimeout(timeout);
        }
    }

    async function readCount() {
        const response = await fetchWithTimeout(readEndpoint);
        const badge = await response.text();
        const match = badge.match(/aria-label="[^"]*:\s*([\d,]+)/i);
        if (!match) throw new Error('counter value missing');
        return Number(match[1].replace(/,/g, ''));
    }

    async function vote() {
        const response = await fetchWithTimeout(voteEndpoint);
        const result = await response.json();
        const next = Number(result.value);
        if (!Number.isFinite(next)) throw new Error('counter value missing');
        return next;
    }

    function setStatus(message) {
        status.textContent = message;
    }

    function createFireworks() {
        const canvas = root.querySelector('.like-fireworks');
        if (!canvas || reducedMotion.matches) return;
        const bounds = root.getBoundingClientRect();
        const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
        const width = Math.max(1, bounds.width);
        const height = Math.max(1, bounds.height);
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';
        const context = canvas.getContext('2d');
        if (!context) return;
        context.setTransform(ratio, 0, 0, ratio, 0, 0);

        const buttonBounds = button.getBoundingClientRect();
        const originX = Math.min(width - 12, Math.max(12, buttonBounds.left - bounds.left + buttonBounds.width * .5));
        const originY = Math.min(height - 12, Math.max(12, buttonBounds.top - bounds.top + buttonBounds.height * .48));
        const colors = ['#efb784', '#f4d6ad', '#b7c9df', '#ffffff'];
        for (let i = 0; i < 24; i++) {
            const angle = (Math.PI * 2 * i) / 24 + (Math.random() - .5) * .2;
            const speed = 1.4 + Math.random() * 2.4;
            particles.push({
                x: originX, y: originY,
                vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
                life: 1, decay: .018 + Math.random() * .016,
                size: 1 + Math.random() * 1.6,
                color: colors[i % colors.length]
            });
        }
        for (let i = 0; i < 8; i++) {
            const angle = (Math.PI * 2 * i) / 8;
            particles.push({
                x: originX, y: originY,
                vx: Math.cos(angle) * (3.2 + Math.random()),
                vy: Math.sin(angle) * (3.2 + Math.random()),
                life: 1, decay: .028, size: 1.8, color: '#efb784', ring: true
            });
        }
        if (!burstFrame) burstFrame = requestAnimationFrame(animateFireworks);
    }

    function animateFireworks() {
        burstFrame = 0;
        const canvas = root.querySelector('.like-fireworks');
        const context = canvas && canvas.getContext('2d');
        if (!canvas || !context || !particles.length) return;
        const ratio = canvas.width / Math.max(1, root.getBoundingClientRect().width);
        const width = canvas.width / ratio;
        const height = canvas.height / ratio;
        context.clearRect(0, 0, width, height);
        particles = particles.filter(particle => {
            particle.x += particle.vx;
            particle.y += particle.vy;
            particle.vx *= .985;
            particle.vy = particle.vy * .985 + .035;
            particle.life -= particle.decay;
            if (particle.life <= 0) return false;
            context.globalAlpha = Math.max(0, particle.life);
            context.fillStyle = particle.color;
            context.beginPath();
            context.arc(particle.x, particle.y, particle.size * (particle.ring ? particle.life : 1), 0, Math.PI * 2);
            context.fill();
            return particle.x > -10 && particle.x < width + 10 && particle.y > -10 && particle.y < height + 10;
        });
        context.globalAlpha = 1;
        if (particles.length) burstFrame = requestAnimationFrame(animateFireworks);
    }

    button.addEventListener('click', async () => {
        pending++;
        setStatus('正在记录这次点赞…');
        createFireworks();
        button.classList.remove('is-tapped');
        void button.offsetWidth;
        button.classList.add('is-tapped');
        try {
            const serverCount = await vote();
            showCount(Math.max(serverCount, visibleCount + 1));
            setStatus('已记录。每次点击都会计入公开总数。');
        } catch (error) {
            setStatus('点赞暂时无法连接，请稍后再试。');
        } finally {
            pending = Math.max(0, pending - 1);
            if (pending) setStatus('正在记录其他点赞…');
        }
    });

    readCount().then(count => {
        showCount(count);
        setStatus('每次点击都会计入公开总数。');
    }).catch(() => {
        setStatus('公开点赞数暂时无法读取，仍可继续点赞。');
    });
})();
