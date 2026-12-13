import * as THREE from './vendor/three.module.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { enhanceHair } from './strand-renderer.js';

const asset = new URL('../assets/monohair/portrait.bin.gz', import.meta.url);

async function readPortrait(source, signal, onPhase) {
    const response = await fetch(source, { signal });
    if (!response.ok) throw new Error('Missing portrait');
    const total = Number(response.headers.get('content-length'));
    let data = response;
    if (response.body && total && !response.headers.has('content-encoding') && window.TransformStream) {
        let received = 0;
        let last = -1;
        data = new Response(response.body.pipeThrough(new TransformStream({
            transform(chunk, controller) {
                received += chunk.byteLength;
                const percent = Math.min(100, Math.floor(100 * received / total));
                if (percent !== last) onPhase('asset', percent);
                last = percent;
                controller.enqueue(chunk);
            }
        })));
    }
    let buffer = await data.arrayBuffer();
    onPhase('decode');
    const magic = new Uint8Array(buffer, 0, 2);
    if (magic[0] === 31 && magic[1] === 139) {
        const unpacked = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
        buffer = await new Response(unpacked).arrayBuffer();
    }
    signal?.throwIfAborted();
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

export async function openPortrait(stage, { source = asset, hairColor = 0xa47d59, signal, onSpin, onLost, onPhase, onInteract }) {
    signal?.throwIfAborted();
    onPhase('webgl');
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    let geometry;
    try {
        onPhase('asset');
        geometry = await readPortrait(source, signal, onPhase);
        signal?.throwIfAborted();
    } catch (error) {
        renderer.dispose();
        renderer.forceContextLoss();
        throw error;
    }
    onPhase('render');
    const { points, offsets, head, faces } = geometry;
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
    const lines = new THREE.LineSegments(strands, new THREE.LineBasicMaterial({ color: hairColor, opacity: .88 }));
    scene.add(enhanceHair(lines, offsets));
    const uniforms = lines.userData.strandRenderer.material.uniforms;
    uniforms.radius.value = .000105;
    uniforms.minimumWidth.value = .36;

    const canvas = renderer.domElement;
    canvas.setAttribute('aria-label', '拖动旋转三维假发头模，也可用下方按钮切换视角');
    canvas.setAttribute('role', 'img');
    stage.append(canvas);
    const controls = new OrbitControls(camera, canvas);
    canvas.style.touchAction = 'pan-y';
    controls.enableDamping = true;
    controls.enableZoom = true;
    controls.enablePan = false;
    controls.autoRotateSpeed = .42;
    const bounds = new THREE.Box3().setFromArray(points);
    bust.computeBoundingBox();
    bounds.union(bust.boundingBox);
    bounds.getCenter(controls.target);
    const radius = bounds.getBoundingSphere(new THREE.Sphere()).radius;
    let visible = true;
    let dirty = true;
    let pending = 0;
    let lastFrame = 0;
    let disposed = false;

    function schedule() {
        if (!pending && visible && !document.hidden && !disposed) pending = requestAnimationFrame(draw);
    }

    function draw(time) {
        pending = 0;
        if (!visible || document.hidden || disposed) return;
        const elapsed = time - lastFrame;
        if (elapsed < 32) return schedule();
        lastFrame = time;
        const changed = controls.update(Math.min(elapsed, 64) / 1000);
        if (dirty || changed) {
            dirty = false;
            renderer.render(scene, camera);
        }
        if (changed || controls.autoRotate) schedule();
    }

    function setSpin(value) {
        controls.autoRotate = value;
        onSpin(value);
        if (value) schedule();
    }

    function fit() {
        const { width, height } = stage.getBoundingClientRect();
        if (!width || !height) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        const direction = camera.position.clone().sub(controls.target).normalize();
        const distance = radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.max(1, 1 / camera.aspect) * .88;
        controls.minDistance = distance * .48;
        controls.maxDistance = distance * 1.65;
        camera.position.copy(controls.target).addScaledVector(direction, distance);
        controls.update();
        dirty = true;
        schedule();
    }

    function view(frame) {
        setSpin(false);
        const radians = frame * Math.PI / 18;
        camera.position.copy(controls.target).add(new THREE.Vector3(Math.sin(radians), -Math.cos(radians), .10));
        fit();
    }

    const resize = new ResizeObserver(fit);
    const visibility = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) schedule();
    });
    const lost = () => { dispose(); onLost(); };
    function dispose() {
        if (disposed) return;
        disposed = true;
        cancelAnimationFrame(pending);
        resize.disconnect();
        visibility.disconnect();
        document.removeEventListener('visibilitychange', schedule);
        canvas.removeEventListener('webglcontextlost', lost);
        controls.dispose();
        scene.traverse(item => { item.geometry?.dispose(); item.material?.dispose(); });
        renderer.dispose();
        renderer.forceContextLoss();
        canvas.remove();
    }
    controls.addEventListener('change', () => {
        dirty = true;
        schedule();
    });
    controls.addEventListener('start', () => {
        setSpin(false);
        onInteract?.();
    });
    canvas.addEventListener('webglcontextlost', lost);
    document.addEventListener('visibilitychange', schedule);
    resize.observe(stage);
    visibility.observe(stage);
    try {
        renderer.debug.onShaderError = () => { throw new Error('Portrait shader unavailable'); };
        fit();
        renderer.render(scene, camera);
        renderer.debug.onShaderError = () => queueMicrotask(lost);
    } catch (error) {
        dispose();
        throw error;
    }
    return { view, setSpin, dispose };
}
