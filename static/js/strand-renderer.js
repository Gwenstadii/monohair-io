import * as THREE from './vendor/three.module.js';

// Two triangles per segment, sharing the original curve buffer. No tube meshes,
// copied positions, or edits to the geometry used for picking and haircut math.
export function strandProfile(offsets) {
  const count = offsets.at(-1) || 0;
  const profile = new Uint16Array(Math.max(0, count - 1) * 3);
  for (let strand = 0; strand < offsets.length - 1; strand++) {
    const start = offsets[strand], end = offsets[strand + 1];
    const seed = ((Math.imul(strand + 1, 1664525) + 1013904223) >>> 0) / 4294967296;
    const taper = t => Math.round((1 - .86 * t ** 3) * 65535);
    for (let i = start; i < end - 1; i++) {
      const t = (i - start) / Math.max(1, end - start - 1);
      profile[i * 3] = taper(t);
      profile[i * 3 + 1] = taper((i + 1 - start) / (end - start - 1));
      profile[i * 3 + 2] = Math.round(seed * 65535);
    }
    // The connection from a strand's last vertex to the next root stays zero.
  }
  return profile;
}

const vertexShader = `
  attribute vec3 strandStart;
  attribute vec3 strandEnd;
  attribute vec3 strandProfile;
  #ifdef STRAND_COLORS
    attribute vec3 strandColorStart;
    attribute vec3 strandColorEnd;
  #endif
  uniform vec3 baseColor;
  uniform vec2 resolution;
  uniform float radius;
  uniform float minimumWidth;
  varying vec3 vTangent;
  varying vec3 vView;
  varying vec3 vColor;
  varying float vSide;
  varying float vSeed;
  varying float vAlong;
  varying float vValid;
  void main() {
    vec3 a = (modelViewMatrix * vec4(strandStart, 1.)).xyz;
    vec3 b = (modelViewMatrix * vec4(strandEnd, 1.)).xyz;
    vec3 delta = b - a;
    float distanceAB = length(delta);
    vValid = distanceAB > .0000001 && max(strandProfile.x, strandProfile.y) > .001 ? 1. : 0.;
    vec3 tangent = distanceAB > .0000001 ? delta / distanceAB : vec3(0., 1., 0.);
    vec3 center = mix(a, b, position.x);
    vec3 towardEye = normalize(-center + vec3(0., 0., .000001));
    vec3 side = cross(tangent, towardEye);
    side = length(side) > .00001 ? normalize(side) : vec3(1., 0., 0.);
    vec4 clip = projectionMatrix * vec4(center, 1.);
    float taper = mix(strandProfile.x, strandProfile.y, position.x);
    float pixelWorld = 2. * abs(clip.w) / (resolution.y * projectionMatrix[1][1]);
    float halfWidth = max(radius * (.82 + strandProfile.z * .36), pixelWorld * minimumWidth) * taper;
    gl_Position = projectionMatrix * vec4(center + side * position.y * halfWidth, 1.);
    if (vValid < .5) gl_Position = vec4(2., 2., 2., 1.);
    vTangent = tangent;
    vView = towardEye;
    vColor = baseColor;
    #ifdef STRAND_COLORS
      vColor = mix(strandColorStart, strandColorEnd, position.x);
    #endif
    vSide = position.y;
    vSeed = strandProfile.z;
    vAlong = pow(clamp((1. - taper) / .86, 0., 1.), 1. / 3.);
  }
`;

const fragmentShader = `
  uniform float emphasis;
  varying vec3 vTangent;
  varying vec3 vView;
  varying vec3 vColor;
  varying float vSide;
  varying float vSeed;
  varying float vAlong;
  varying float vValid;
  float hairHighlight(vec3 tangent, vec3 halfVector, float shift, float power) {
    float th = clamp(dot(tangent, halfVector) + shift, -.999, .999);
    return pow(max(0., 1. - th * th), power);
  }
  void main() {
    if (vValid < .5) discard;
    float edge = 1. - smoothstep(.65, 1., abs(vSide));
    if (edge < .08) discard;
    vec3 tangent = normalize(vTangent);
    vec3 view = normalize(vView);
    vec3 side = normalize(cross(tangent, view) + vec3(.000001));
    vec3 front = normalize(cross(side, tangent));
    vec3 normal = normalize(front * sqrt(max(0., 1. - vSide * vSide)) + side * vSide);
    vec3 key = normalize((viewMatrix * vec4(-.6, -.9, 1.1, 0.)).xyz);
    vec3 fill = normalize((viewMatrix * vec4(1., -.4, .4, 0.)).xyz);
    vec3 rim = normalize((viewMatrix * vec4(.2, 1., .7, 0.)).xyz);
    vec3 halfVector = normalize(key + view);
    float diffuse = .25 + .60 * max(0., dot(normal, key)) + .13 * max(0., dot(normal, fill));
    float primary = hairHighlight(tangent, halfVector, -.08, 48.);
    float secondary = hairHighlight(tangent, halfVector, .16, 12.);
    float glint = (.5 + .5 * max(0., dot(normal, key))) * (.75 + vSeed * .25);
    float rimLight = pow(max(0., dot(normal, rim)), 3.) * .22;
    vec3 pigment = vColor * (.78 + .35 * vSeed);
    float rootShade = .60 + .40 * smoothstep(0., .20, vAlong);
    vec3 color = pigment * (diffuse + rimLight) * emphasis;
    color += vec3(1., .90, .75) * primary * glint * .18;
    color += sqrt(max(pigment, vec3(0.))) * secondary * glint * .12;
    color *= rootShade;
    gl_FragColor = vec4(color, edge);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function enhanceHair(line, offsets, {style = 'natural'} = {}) {
  const source = line.geometry.attributes.position;
  const sourceColors = line.geometry.attributes.color;
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0,-1,0, 1,-1,0, 0,1,0, 1,1,0], 3));
  geometry.setIndex([0,1,2, 2,1,3]);
  const positions = new THREE.InstancedInterleavedBuffer(source.array, 3).setUsage(source.usage);
  geometry.setAttribute('strandStart', new THREE.InterleavedBufferAttribute(positions, 3, 0));
  geometry.setAttribute('strandEnd', new THREE.InterleavedBufferAttribute(positions, 3, 3));
  geometry.setAttribute('strandProfile', new THREE.InstancedBufferAttribute(strandProfile(offsets), 3, true));
  geometry.instanceCount = Math.max(0, source.count - 1);
  let colors;
  if (sourceColors) {
    colors = new THREE.InstancedInterleavedBuffer(sourceColors.array, 3).setUsage(sourceColors.usage);
    geometry.setAttribute('strandColorStart', new THREE.InterleavedBufferAttribute(colors, 3, 0, sourceColors.normalized));
    geometry.setAttribute('strandColorEnd', new THREE.InterleavedBufferAttribute(colors, 3, 3, sourceColors.normalized));
  }
  const count = offsets.length - 1;
  const material = new THREE.ShaderMaterial({
    name: 'Directional strand highlights', vertexShader, fragmentShader,
    defines: sourceColors ? {STRAND_COLORS: 1} : {},
    uniforms: {
      baseColor: {value: line.material.color.clone()},
      resolution: {value: new THREE.Vector2(1, 1)},
      radius: {value: .000075 * Math.min(2.5, Math.max(1, Math.sqrt(22000 / Math.max(1, count))))},
      minimumWidth: {value: count > 40000 ? .28 : count > 5000 ? .42 : .7},
      emphasis: {value: 1}
    },
    side: THREE.DoubleSide, depthWrite: true, transparent: false, alphaToCoverage: true
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Lit tapered strands';
  mesh.frustumCulled = false;
  mesh.layers.mask = line.layers.mask;
  const viewport = new THREE.Vector4();
  let positionVersion = -1, colorVersion = -1;
  mesh.onBeforeRender = renderer => {
    if (source.version !== positionVersion) { positions.needsUpdate = true; positionVersion = source.version; }
    if (colors && sourceColors.version !== colorVersion) { colors.needsUpdate = true; colorVersion = sourceColors.version; }
    renderer.getCurrentViewport(viewport);
    material.uniforms.resolution.value.set(Math.max(1, viewport.z), Math.max(1, viewport.w));
    material.uniforms.emphasis.value = .65 + .35 * line.material.opacity;
  };
  line.add(mesh);
  line.userData.strandRenderer = mesh;
  setHairAppearance(line, style);
  return line;
}

export function setHairAppearance(root, style) {
  root.traverse(node => {
    const mesh = node.userData.strandRenderer;
    if (!mesh) return;
    mesh.visible = style !== 'basic';
    node.material.visible = style === 'basic';
  });
}
