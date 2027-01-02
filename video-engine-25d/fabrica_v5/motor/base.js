// Base visual: materiais, contorno de tinta, easing, ruido deterministico.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { THREE, RoundedBoxGeometry };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const rnd = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7 + 7.3) * 43758.5453; return x - Math.floor(x); };
export const EASE = {
  linear: x => x, entra: x => x * x * x, sai: x => 1 - (1 - x) ** 3,
  suave: x => x * x * (3 - 2 * x),
  mola: x => x >= 1 ? 1 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2,
  quica: x => { const n = 7.5625, d = 2.75; return x < 1 / d ? n * x * x : x < 2 / d ? n * (x -= 1.5 / d) * x + .75 : x < 2.5 / d ? n * (x -= 2.25 / d) * x + .9375 : n * (x -= 2.625 / d) * x + .984375; }
};
export const mat = (cor, o = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: .82, metalness: 0, ...o });
export const metal = (cor, o = {}) => mat(cor, { roughness: .32, metalness: .55, ...o });
export const luzido = (cor, k = 1) => mat(cor, { emissive: cor, emissiveIntensity: k });
const inks = {};
export function tinta(mesh, e = .025) {
  const k = e.toFixed(4);
  const m = inks[k] ||= (() => { const m = new THREE.MeshBasicMaterial({ color: '#24140f', side: THREE.BackSide });
    m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position+normalize(normal)*${k};`); };
    m.customProgramCacheKey = () => 'i' + k; return m; })();
  let g = mesh.geometry.clone(); for (const a of Object.keys(g.attributes)) if (a !== 'position') g.deleteAttribute(a);
  g = mergeVertices(g, 1e-3); g.computeVertexNormals();
  const h = new THREE.Mesh(g, m); mesh.add(h); return mesh;
}
export function M(geo, material, pos = [0, 0, 0], e = .025, rot) {
  const m = new THREE.Mesh(geo, typeof material === 'string' ? mat(material) : material);
  m.position.set(...pos); if (rot) m.rotation.set(...rot);
  m.castShadow = m.receiveShadow = true; if (e) tinta(m, e); return m;
}
export const caixa = (w, h, d, r = .06) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cil = (a, b, h, s = 28, aberto = false, t0 = 0, tl = Math.PI * 2) => new THREE.CylinderGeometry(a, b, h, s, 1, aberto, t0, tl);
export const esf = (r, s = 24) => new THREE.SphereGeometry(r, s, Math.round(s * .7));
export const grupo = (...f) => { const g = new THREE.Group(); f.flat().forEach(x => x && g.add(x)); return g; };
let gt; export function brilho(cor, tam, op = .8) {
  if (!gt) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#fff'); g.addColorStop(.3, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); gt = new THREE.CanvasTexture(c); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: cor, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(tam); s.userData.op = op; return s;
}
/** Membro com 2 ossos (IK): bracos, pernas, patas, tentaculos. */
export class Membro {
  constructor(r, L, cor, corPonta, rp) {
    this.L = L; this.a = M(cil(r, r * .92, 1, 14), cor); this.b = M(cil(r * .92, r * .85, 1, 14), corPonta || cor);
    this.j = M(esf(r * 1.0, 14), corPonta || cor, [0, 0, 0], 0); this.p = M(esf(rp || r * 1.5, 16), corPonta || cor);
    this.g = grupo(this.a, this.b, this.j, this.p);
  }
  liga(m, p, q) { const d = q.clone().sub(p), l = Math.max(.001, d.length()); m.position.copy(p).addScaledVector(d, .5); m.scale.y = l; m.quaternion.setFromUnitVectors(V(0, 1, 0), d.divideScalar(l)); }
  mira(o, alvo, dobra) {
    const d = alvo.clone().sub(o), l = clamp(d.length(), .02, this.L * 1.98), u = d.normalize(), f = o.clone().addScaledVector(u, l);
    const h = Math.sqrt(Math.max(0, this.L ** 2 - (l / 2) ** 2)), n = dobra.clone().addScaledVector(u, -dobra.dot(u)).normalize();
    const c = o.clone().addScaledVector(u, l / 2).addScaledVector(n, h);
    this.liga(this.a, o, c); this.liga(this.b, c, f); this.j.position.copy(c); this.p.position.copy(f); return f;
  }
}
