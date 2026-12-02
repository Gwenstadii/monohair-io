import * as THREE from './vendor/three.module.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { enhanceHair } from './strand-renderer.js';

const asset = new URL('../assets/monohair/portrait.bin.gz', import.meta.url);

async function readPortrait() {
    const response = await fetch(asset);
    if (!response.ok) throw new Error('Missing portrait');
    let buffer = await response.arrayBuffer();
    const magic = new Uint8Array(buffer, 0, 2);
    if (magic[0] === 31 && magic[1] === 139) {
        const unpacked = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
        buffer = await new Response(unpacked).arrayBuffer();
    }
    const header = new DataView(buffer);
    const strands = header.getUint32(4, true);
    const vertices = header.getUint32(8, true);
    const headVertices = header.getUint32(12, true);
    const indices = header.getUint32(16, true);
    if (header.getUint32(0) !== 0x4d485031 || buffer.byteLength !== 44 + strands * 2 + vertices * 6 + headVertices * 12 + indices * 4) {
        throw new Error('Invalid portrait geometry');
    }

    const counts = new Uint16Array(buffer, 44, strands);
    const offsets = new Uint32Array(strands + 1);
    for (let index = 0; index < strands; index++) offsets[index + 1] = offsets[index] + counts[index];
    if (offsets[strands] !== vertices) throw new Error('Invalid strand offsets');
    const quantized = new Uint16Array(buffer, 44 + strands * 2, vertices * 3);
    const points = new Float32Array(quantized.length);
    const origin = new Float32Array(buffer, 20, 3);
    const step = new Float32Array(buffer, 32, 3);
    for (let axis = 0; axis < 3; axis++) {
        for (let index = axis; index < points.length; index += 3) points[index] = origin[axis] + quantized[index] * step[axis];
    }
    const headStart = 44 + strands * 2 + vertices * 6;
    const tail = buffer.slice(headStart);
    return { points, offsets, head: new Float32Array(tail, 0, headVertices * 3), faces: new Uint32Array(tail, headVertices * 12, indices) };
}

function setupPortrait(root) {
    const stage = root.querySelector('.portrait-stage');
    const status = root.querySelector('.portrait-status');
    const load = root.querySelector('.portrait-load');
    const tools = root.querySelector('.portrait-tools');
    const spin = root.querySelector('[data-spin]');
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let renderer;
    let observer;

    async function start() {
        observer?.disconnect();
        if (load.disabled) return;
        load.hidden = true;
        load.disabled = true;
        status.textContent = '正在加载 173,205 根发丝…';
        try {
            renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' });
            renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio || 1, 1.5), 2));
            renderer.setClearColor(0x101114, 0);
            const { points, offsets, head, faces } = await readPortrait();
            const scene = new THREE.Scene();
            const camera = new THREE.PerspectiveCamera(31, 1, .01, 10);
            camera.up.set(0, 0, 1);
            camera.position.set(.46, -1, .12);

            scene.add(new THREE.HemisphereLight(0xdce5f4, 0x38312b, 2));
            const key = new THREE.DirectionalLight(0xffe8cb, 3);
            key.position.set(-1, -2, 3);
            scene.add(key);
            const rim = new THREE.DirectionalLight(0x98abc3, 1.6);
            rim.position.set(1, 2, 2);
            scene.add(rim);

            const bust = new THREE.BufferGeometry();
            bust.setAttribute('position', new THREE.BufferAttribute(head, 3));
            bust.setIndex(new THREE.BufferAttribute(faces, 1));
            bust.computeVertexNormals();
            scene.add(new THREE.Mesh(bust, new THREE.MeshStandardMaterial({ color: 0x89929b, metalness: .22, roughness: .78, side: THREE.DoubleSide })));
            const strands = new THREE.BufferGeometry();
            strands.setAttribute('position', new THREE.BufferAttribute(points, 3));
            const lines = new THREE.LineSegments(strands, new THREE.LineBasicMaterial({ color: 0xa47d59, opacity: .88 }));
            scene.add(enhanceHair(lines, offsets));
            const uniforms = lines.userData.strandRenderer.material.uniforms;
            uniforms.radius.value = .000105;
            uniforms.minimumWidth.value = .36;

            const canvas = renderer.domElement;
            canvas.setAttribute('aria-label', '拖动旋转三维假发头模，也可用下方按钮切换视角');
            canvas.setAttribute('role', 'img');
            stage.prepend(canvas);
            const controls = new OrbitControls(camera, canvas);
            canvas.style.touchAction = 'pan-y';
            controls.enableDamping = true;
            controls.enableZoom = false;
            controls.enablePan = false;
            controls.autoRotateSpeed = .42;
            const bounds = new THREE.Box3().setFromArray(points);
            bust.computeBoundingBox();
            bounds.union(bust.boundingBox);
            bounds.getCenter(controls.target);
            const radius = bounds.getBoundingSphere(new THREE.Sphere()).radius;
            let visible = true;
            let dirty = true;

            function setSpin(value) {
                controls.autoRotate = value;
                spin.setAttribute('aria-pressed', String(value));
                spin.textContent = value ? '暂停旋转' : '自动旋转';
            }
            function fit() {
                const { width, height } = stage.getBoundingClientRect();
                if (!width || !height) return;
                renderer.setSize(width, height, false);
                camera.aspect = width / height;
                camera.updateProjectionMatrix();
                const direction = camera.position.clone().sub(controls.target).normalize();
                const distance = radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.max(1, 1 / camera.aspect) * .88;
                camera.position.copy(controls.target).addScaledVector(direction, distance);
                controls.update();
                dirty = true;
            }
            const angles = { front: [0, -1, .08], side: [1, 0, .08], back: [0, 1, .08] };
            tools.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
                setSpin(false);
                camera.position.copy(controls.target).add(new THREE.Vector3(...angles[button.dataset.view]));
                fit();
            }));
            spin.addEventListener('click', () => setSpin(!controls.autoRotate));
            controls.addEventListener('start', () => setSpin(false));
            reduceMotion.addEventListener('change', event => { if (event.matches) setSpin(false); });
            const resize = new ResizeObserver(fit);
            resize.observe(stage);
            const visibility = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; });
            visibility.observe(stage);
            fit();
            renderer.render(scene, camera);
            root.classList.add('portrait-ready');
            tools.hidden = false;
            status.textContent = '';
            setSpin(!reduceMotion.matches);
            let lastTime;
            renderer.setAnimationLoop(time => {
                const elapsed = Math.min((time - (lastTime ?? time)) / 1000, .05);
                lastTime = time;
                if (!visible || document.hidden) return;
                if (controls.update(elapsed) || dirty) {
                    renderer.render(scene, camera);
                    dirty = false;
                }
            });
            window.addEventListener('pagehide', event => {
                if (event.persisted) return;
                resize.disconnect();
                visibility.disconnect();
                controls.dispose();
                renderer.setAnimationLoop(null);
                scene.traverse(item => { item.geometry?.dispose(); item.material?.dispose(); });
                renderer.dispose();
            });
        } catch (error) {
            renderer?.dispose();
            renderer?.domElement.remove();
            status.textContent = '三维展示未能加载，可继续查看静态预览。';
            load.textContent = '重试三维展示';
            load.hidden = false;
            load.disabled = false;
        }
    }

    load.addEventListener('click', start);
    status.textContent = '';
    load.hidden = false;
    if (matchMedia('(min-width: 900px) and (pointer: fine)').matches && !navigator.connection?.saveData) {
        observer = new IntersectionObserver(entries => { if (entries[0].isIntersecting) start(); }, { threshold: .25 });
        observer.observe(stage);
    }
}

const portrait = document.querySelector('[data-portrait]');
if (portrait) setupPortrait(portrait);
