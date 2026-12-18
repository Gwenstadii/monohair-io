(() => {
    const root = document.querySelector('[data-like-counter]');
    if (!root) return;

    const button = root.querySelector('[data-like-button]');
    const value = root.querySelector('[data-like-value]');
    const status = root.querySelector('[data-like-status]');
    const endpoint = 'https://counterapi.com/api/gwenstadii.github.io/vote/monohair-io-homepage';
    let visibleCount = 0;
    let pending = 0;
    let callbackId = 0;

    function showCount(next) {
        if (!Number.isFinite(next)) return;
        visibleCount = Math.max(visibleCount, next);
        value.textContent = visibleCount.toLocaleString('zh-CN');
    }

    function callCounter(params, onSuccess) {
        const callbackName = 'hairLabCounter' + (++callbackId);
        const script = document.createElement('script');
        const query = new URLSearchParams({
            ...params,
            noFormatting: 'true',
            callback: callbackName
        });
        const cleanup = () => {
            delete window[callbackName];
            script.remove();
        };
        const timeout = window.setTimeout(() => {
            cleanup();
            pending = Math.max(0, pending - 1);
            if (!pending) status.textContent = '连接计数服务超时，请稍后再试。';
        }, 9000);

        window[callbackName] = response => {
            window.clearTimeout(timeout);
            cleanup();
            pending = Math.max(0, pending - 1);
            if (response && Number.isFinite(Number(response.value))) onSuccess(Number(response.value));
            if (!pending) status.textContent = '每次点击都会计入公开总数。';
        };
        script.onerror = () => {
            window.clearTimeout(timeout);
            cleanup();
            pending = Math.max(0, pending - 1);
            status.textContent = '点赞暂时无法连接，请稍后再试。';
        };
        script.src = endpoint + '?' + query;
        document.head.append(script);
    }

    button.addEventListener('click', () => {
        pending++;
        status.textContent = '正在记录这次点赞…';
        callCounter({ behavior: 'vote' }, serverCount => {
            showCount(Math.max(serverCount, visibleCount + 1));
        });
        button.classList.remove('is-tapped');
        void button.offsetWidth;
        button.classList.add('is-tapped');
    });

    callCounter({ readOnly: 'true' }, serverCount => {
        showCount(serverCount);
        status.textContent = '每次点击都会计入公开总数。';
    });
})();
