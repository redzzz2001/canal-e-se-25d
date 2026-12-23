import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * toonKit v4 — shared cel-shading toolkit ("3D que parece 2D desenhado").
 *  - 4-band toon gradient
 *  - THICK uniform ink outlines via normal-extruded inverted hull (works on boxes/cylinders too,
 *    because the hull uses a vertex-merged smooth-normal clone of the geometry)
 *  - seeded RNG (100% deterministic builds)
 *  - canvas texture helpers, glow sprites, gradient sky dome
 */

export const INK = '#1d1412';

export function rng(seed = 1) {
  let a = (seed * 9301 + 49297) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStr(s = '') {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

let _grad = null;
export function toonGradient() {
  if (_grad) return _grad;
  const c = new Uint8Array([118, 118, 118, 255, 182, 182, 182, 255, 232, 232, 232, 255, 255, 255, 255, 255]);
  _grad = new THREE.DataTexture(c, 4, 1, THREE.RGBAFormat);
  _grad.minFilter = THREE.NearestFilter;
  _grad.magFilter = THREE.NearestFilter;
  _grad.generateMipmaps = false;
  _grad.needsUpdate = true;
  _grad.userData.shared = true;
  return _grad;
}

export function toonMat(color = '#ffffff', opts = {}) {
  const m = new THREE.MeshToonMaterial({
    color: new THREE.Color(color),
    gradientMap: toonGradient(),
    map: opts.map || null,
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? (opts.emissive ? 1 : 0),
    transparent: Boolean(opts.transparent),
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide
  });
  if (opts.clippingPlanes) m.clippingPlanes = opts.clippingPlanes;
  return m;
}

// ---------------------------------------------------------------------------
// Ink outline (inverted hull, normal-extruded, uniform thickness)
// ---------------------------------------------------------------------------
const _smoothCache = new WeakMap();
function smoothGeo(geo) {
  let g = _smoothCache.get(geo);
  if (g) return g;
  g = geo.clone();
  for (const k of Object.keys(g.attributes)) {
    if (k !== 'position') g.deleteAttribute(k);
  }
  g = mergeVertices(g, 1e-4);
  g.computeVertexNormals();
  _smoothCache.set(geo, g);
  return g;
}

const _olMats = new Map();
export function outlineMaterial(thickness = 0.03, color = INK) {
  const key = `${thickness.toFixed(4)}|${color}`;
  let m = _olMats.get(key);
  if (m) return m;
  m = new THREE.MeshBasicMaterial({
    color: new THREE.Color(color),
    side: THREE.BackSide,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2
  });
  const th = thickness.toFixed(5);
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace(
      '#include <begin_vertex>',
      `vec3 transformed = vec3(position) + normalize(normal) * ${th};`
    );
  };
  m.customProgramCacheKey = () => 'inkhull_' + key;
  m.userData.shared = true;
  _olMats.set(key, m);
  return m;
}

export function ink(mesh, thickness = 0.03, color = INK) {
  if (!mesh || !mesh.geometry || thickness <= 0) return mesh;
  const hull = new THREE.Mesh(smoothGeo(mesh.geometry), outlineMaterial(thickness, color));
  hull.name = '__ink';
  hull.castShadow = false;
  hull.receiveShadow = false;
  hull.userData.isInk = true;
  mesh.add(hull);
  return mesh;
}

/** Toon mesh with thick ink outline + shadows. */
export function tm(geo, color, opts = {}) {
  const mat = opts.material || toonMat(color, opts);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = opts.shadow !== false;
  mesh.receiveShadow = opts.receive !== false;
  if (opts.outline !== false) ink(mesh, opts.t ?? 0.03, opts.inkColor || INK);
  if (opts.pos) mesh.position.set(...opts.pos);
  if (opts.rot) mesh.rotation.set(...opts.rot);
  if (opts.scale) {
    if (Array.isArray(opts.scale)) mesh.scale.set(...opts.scale);
    else mesh.scale.setScalar(opts.scale);
  }
  return mesh;
}

export function basic(geo, color, opts = {}) {
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(color),
    map: opts.map || null,
    transparent: Boolean(opts.transparent),
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    depthWrite: opts.depthWrite ?? true,
    fog: opts.fog ?? true,
    polygonOffset: opts.polygonOffset ?? true,
    polygonOffsetFactor: opts.polygonOffsetFactor ?? -1,
    polygonOffsetUnits: opts.polygonOffsetUnits ?? -1
  });
  const mesh = new THREE.Mesh(geo, mat);
  if (opts.pos) mesh.position.set(...opts.pos);
  if (opts.rot) mesh.rotation.set(...opts.rot);
  return mesh;
}

// ---------------------------------------------------------------------------
// Canvas textures
// ---------------------------------------------------------------------------
const _texCache = new Map();
export function canvasTex(key, w, h, draw, { repeat = null, wrap = true, cache = true, srgb = true, aniso = 4 } = {}) {
  if (cache && key && _texCache.has(key)) {
    const base = _texCache.get(key);
    if (!repeat) return base;
    const cl = base.clone();
    cl.repeat.set(repeat[0], repeat[1]);
    cl.needsUpdate = true;
    return cl;
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.anisotropy = aniso;
  tex.userData.shared = true;
  tex.needsUpdate = true;
  if (cache && key) _texCache.set(key, tex);
  if (repeat) {
    const cl = tex.clone();
    cl.repeat.set(repeat[0], repeat[1]);
    cl.needsUpdate = true;
    return cl;
  }
  return tex;
}

let _glowTex = null;
export function glowTexture() {
  if (_glowTex) return _glowTex;
  _glowTex = canvasTex('__glow', 256, 256, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.18, 'rgba(255,255,255,0.75)');
    grd.addColorStop(0.45, 'rgba(255,255,255,0.22)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  }, { wrap: false });
  return _glowTex;
}

export function glowSprite(color = '#ffd27a', size = 2, opacity = 0.85) {
  const mat = new THREE.SpriteMaterial({
    map: glowTexture(),
    color: new THREE.Color(color),
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false
  });
  const s = new THREE.Sprite(mat);
  s.scale.set(size, size, 1);
  s.renderOrder = 5;
  return s;
}

/** Large gradient sky dome with soft sun glow (colors written directly in sRGB). */
export function skyDome({ top = '#4aa8ff', mid = '#9fd6ff', bottom = '#e9f6ff', sunDir = [0.35, 0.45, -1], sunColor = '#fff3c4', sunStrength = 0.55, radius = 95 } = {}) {
  // THREE.Color converts hex to linear; we want raw sRGB in shader so convert back
  const srgb = (hex) => {
    const c = new THREE.Color(hex).convertLinearToSRGB();
    return new THREE.Vector3(c.r, c.g, c.b);
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: srgb(top) },
      uMid: { value: srgb(mid) },
      uBottom: { value: srgb(bottom) },
      uSunDir: { value: new THREE.Vector3(...sunDir).normalize() },
      uSun: { value: srgb(sunColor) },
      uSunK: { value: sunStrength }
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uBottom; uniform vec3 uSunDir; uniform vec3 uSun; uniform float uSunK;
      varying vec3 vDir;
      void main(){
        float h = clamp(vDir.y, -1.0, 1.0);
        vec3 col = h > 0.12 ? mix(uMid, uTop, smoothstep(0.12, 0.75, h)) : mix(uBottom, uMid, smoothstep(-0.05, 0.12, h));
        float s = max(dot(normalize(vDir), uSunDir), 0.0);
        col += uSun * (pow(s, 6.0) * 0.35 + pow(s, 64.0) * 0.6) * uSunK;
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  mesh.name = 'sky_dome';
  return mesh;
}

// ---------------------------------------------------------------------------
// Easing helpers (deterministic)
// ---------------------------------------------------------------------------
export const ease = {
  outCubic: (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3),
  inOutCubic: (x) => {
    x = Math.min(1, Math.max(0, x));
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  },
  outBack: (x, s = 1.9) => {
    x = Math.min(1, Math.max(0, x));
    const c3 = s + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
  },
  outElastic: (x) => {
    x = Math.min(1, Math.max(0, x));
    if (x === 0 || x === 1) return x;
    return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
  smooth: (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a || 1e-6)));
    return t * t * (3 - 2 * t);
  }
};

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
