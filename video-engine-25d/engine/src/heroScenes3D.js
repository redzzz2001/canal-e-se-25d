import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { INK, tm, toonMat, basic, skyDome } from './toonKit.js';
import { KIT, TEX } from './kitProps.js';
import { buildMegaObject, updateMegaObjectAnim } from './megaObjectLibrary.js';

/**
 * heroScenes3D.js — Rich Cel-Shaded 3D Hero Vehicles, Landmarks & Custom Scenes!
 * Replaces boring repetitive city streets with real 3D animated props matching the script:
 *  - supercar (Lamborghini-style with spinning wheels & headlights)
 *  - motorcycle (sport bike popping a wheelie / "dando grau"!)
 *  - castle (medieval stone castle with towers, battlements & waving flags)
 *  - mansion (luxury modern villa with glowing windows)
 *  - rocket / planet / diamond_rain (space scenes!)
 *  - volcano (glowing lava crater!)
 *  - submarine (underwater sub with spinning propeller!)
 *  - turbine (spinning metallic jet engine!)
 *  - brain (glowing pulsing 3D brain!)
 *  - cash_pile (stacked bills + gold bars!)
 */

export function buildHeroProp(kind, color = '#ef4444') {
  const k = String(kind || '').toLowerCase();
  const g = new THREE.Group();

  if (k === 'supercar') {
    // Sleek low-slung Lamborghini-style 3D supercar
    g.add(tm(new RoundedBoxGeometry(2.6, 0.52, 1.25, 2, 0.08), color, { t: 0.025, pos: [0, 0.44, 0] }));
    g.add(tm(new RoundedBoxGeometry(1.35, 0.42, 1.06, 2, 0.09), '#1e293b', { t: 0.02, pos: [-0.08, 0.82, 0] }));
    // Rear spoiler wing
    g.add(tm(new RoundedBoxGeometry(0.18, 0.24, 1.18, 2, 0.02), '#111827', { t: 0.015, pos: [-1.18, 0.82, 0] }));
    g.add(tm(new RoundedBoxGeometry(0.32, 0.07, 1.32, 2, 0.02), color, { t: 0.016, pos: [-1.22, 0.96, 0] }));
    // Glowing headlights & taillights
    for (const sz of [-0.42, 0.42]) {
      g.add(tm(new THREE.BoxGeometry(0.08, 0.14, 0.24), '#fef08a', { t: 0.01, pos: [1.31, 0.48, sz], emissive: '#fde047', emissiveIntensity: 0.7 }));
      g.add(tm(new THREE.BoxGeometry(0.08, 0.12, 0.26), '#ef4444', { t: 0.01, pos: [-1.31, 0.52, sz], emissive: '#ef4444', emissiveIntensity: 0.6 }));
    }
    // 4 spinning wheels
    const wheels = [];
    for (const [wx, wz] of [[-0.82, 0.62], [0.82, 0.62], [-0.82, -0.62], [0.82, -0.62]]) {
      const w = new THREE.Group();
      w.position.set(wx, 0.28, wz);
      w.add(tm(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 16), '#111827', { t: 0.018, rot: [Math.PI / 2, 0, 0] }));
      w.add(tm(new THREE.CylinderGeometry(0.15, 0.15, 0.20, 12), '#e2e8f0', { t: 0.01, rot: [Math.PI / 2, 0, 0] }));
      g.add(w);
      wheels.push(w);
    }
    g.userData.animType = 'supercar';
    g.userData.wheels = wheels;
    return g;
  }

  if (k === 'motorcycle' || k === 'bike') {
    const bike = new THREE.Group();
    // Wheels
    const w1 = tm(new THREE.TorusGeometry(0.30, 0.08, 10, 18), '#111827', { t: 0.016, pos: [-0.62, 0.34, 0] });
    const w2 = tm(new THREE.TorusGeometry(0.30, 0.08, 10, 18), '#111827', { t: 0.016, pos: [0.68, 0.34, 0] });
    bike.add(w1, w2);
    // Frame + fuel tank + seat + handlebars
    bike.add(tm(new RoundedBoxGeometry(1.1, 0.28, 0.34, 2, 0.06), color, { t: 0.02, pos: [0.05, 0.68, 0], rot: [0, 0, 0.12] }));
    bike.add(tm(new RoundedBoxGeometry(0.55, 0.14, 0.30, 2, 0.04), '#1f2937', { t: 0.015, pos: [-0.36, 0.80, 0] }));
    bike.add(tm(new THREE.CylinderGeometry(0.05, 0.05, 0.68, 10), '#94a3b8', { t: 0.012, pos: [0.55, 0.62, 0], rot: [0, 0, 0.35] }));
    bike.add(tm(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 8), '#111827', { t: 0.01, pos: [0.46, 0.96, 0], rot: [Math.PI / 2, 0, 0] }));
    bike.add(tm(new THREE.SphereGeometry(0.11, 10, 8), '#fef08a', { t: 0.01, pos: [0.66, 0.86, 0], emissive: '#fde047', emissiveIntensity: 0.7 }));
    g.add(bike);
    g.userData.animType = 'wheelie';
    g.userData.bike = bike;
    return g;
  }

  if (k === 'castle') {
    const stone = '#94a3b8';
    const roofCol = '#dc2626';
    // Main fortress wall
    g.add(tm(new RoundedBoxGeometry(3.2, 2.1, 1.6, 2, 0.04), stone, { t: 0.028, pos: [0, 1.05, 0] }));
    // Wooden arched castle gate
    g.add(tm(new RoundedBoxGeometry(0.78, 1.12, 0.18, 2, 0.08), '#78350f', { t: 0.02, pos: [0, 0.56, 0.78] }));
    // Battlements along top
    for (let i = -3; i <= 3; i++) {
      g.add(tm(new THREE.BoxGeometry(0.28, 0.28, 0.32), '#cbd5e1', { t: 0.014, pos: [i * 0.44, 2.24, 0.68] }));
    }
    // 3 Tall Medieval Towers + Conical Roofs + Waving Flags
    const flags = [];
    for (const [tx, th, tz] of [[-1.55, 2.8, 0.2], [1.55, 2.8, 0.2], [0.0, 3.35, -0.35]]) {
      g.add(tm(new THREE.CylinderGeometry(0.52, 0.58, th, 16), '#cbd5e1', { t: 0.025, pos: [tx, th / 2, tz] }));
      g.add(tm(new THREE.ConeGeometry(0.68, 1.05, 16), roofCol, { t: 0.022, pos: [tx, th + 0.52, tz] }));
      g.add(tm(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 8), '#475569', { t: 0.008, pos: [tx, th + 1.25, tz] }));
      const flag = tm(new THREE.BoxGeometry(0.45, 0.22, 0.04), '#facc15', { t: 0.01, pos: [tx + 0.24, th + 1.44, tz] });
      g.add(flag);
      flags.push(flag);
    }
    g.userData.animType = 'castle';
    g.userData.flags = flags;
    return g;
  }

  if (k === 'mansion') {
    g.add(tm(new RoundedBoxGeometry(3.8, 1.5, 1.8, 2, 0.04), '#f8fafc', { t: 0.025, pos: [0, 0.75, 0] }));
    g.add(tm(new RoundedBoxGeometry(2.6, 1.25, 1.6, 2, 0.04), '#e2e8f0', { t: 0.024, pos: [0.35, 2.12, -0.05] }));
    g.add(tm(new RoundedBoxGeometry(4.1, 0.16, 2.1, 2, 0.03), '#334155', { t: 0.02, pos: [0, 1.54, 0] }));
    g.add(tm(new RoundedBoxGeometry(2.9, 0.16, 1.9, 2, 0.03), '#1e293b', { t: 0.02, pos: [0.35, 2.80, -0.05] }));
    for (const [wx, wy, ww] of [[-1.0, 0.78, 1.1], [0.95, 0.78, 1.2], [0.35, 2.12, 1.9]]) {
      g.add(tm(new THREE.BoxGeometry(ww, 0.78, 0.1), '#38bdf8', { t: 0.014, pos: [wx, wy, 0.88], emissive: '#7dd3fc', emissiveIntensity: 0.35 }));
    }
    return g;
  }

  if (k === 'rocket') {
    g.add(tm(new THREE.CylinderGeometry(0.38, 0.46, 2.1, 16), '#f8fafc', { t: 0.024, pos: [0, 1.45, 0] }));
    g.add(tm(new THREE.ConeGeometry(0.38, 0.85, 16), '#ef4444', { t: 0.022, pos: [0, 2.92, 0] }));
    g.add(tm(new THREE.SphereGeometry(0.22, 14, 10), '#38bdf8', { t: 0.015, pos: [0, 1.75, 0.34], emissive: '#38bdf8', emissiveIntensity: 0.4 }));
    for (const a of [0, 2.1, 4.2]) {
      g.add(tm(new THREE.BoxGeometry(0.12, 0.65, 0.42), '#ef4444', { t: 0.015, pos: [Math.cos(a) * 0.48, 0.65, Math.sin(a) * 0.48], rot: [0, -a, 0] }));
    }
    const flame = tm(new THREE.ConeGeometry(0.32, 0.95, 12), '#f97316', { t: 0.015, pos: [0, 0.15, 0], rot: [Math.PI, 0, 0], emissive: '#fde047', emissiveIntensity: 0.8 });
    g.add(flame);
    g.userData.animType = 'rocket';
    g.userData.flame = flame;
    return g;
  }

  if (k === 'planet') {
    const sphere = tm(new THREE.SphereGeometry(1.15, 24, 18), color || '#3b82f6', { t: 0.028, pos: [0, 1.8, 0] });
    const ring = tm(new THREE.TorusGeometry(1.75, 0.14, 10, 36), '#93c5fd', { t: 0.016, pos: [0, 1.8, 0], rot: [1.22, 0.25, 0] });
    g.add(sphere, ring);
    g.userData.animType = 'planet';
    g.userData.sphere = sphere;
    return g;
  }

  if (k === 'volcano') {
    g.add(tm(new THREE.ConeGeometry(2.1, 2.6, 18), '#57534e', { t: 0.03, pos: [0, 1.3, 0] }));
    g.add(tm(new THREE.CylinderGeometry(0.65, 0.82, 0.35, 16), '#f97316', { t: 0.02, pos: [0, 2.5, 0], emissive: '#ef4444', emissiveIntensity: 0.75 }));
    return g;
  }

  if (k === 'submarine') {
    g.add(tm(new THREE.CapsuleGeometry(0.62, 1.8, 12, 18), '#facc15', { t: 0.025, pos: [0, 1.15, 0], rot: [0, 0, Math.PI / 2] }));
    g.add(tm(new RoundedBoxGeometry(0.68, 0.58, 0.48, 2, 0.08), '#eab308', { t: 0.02, pos: [0.1, 1.82, 0] }));
    for (const px of [-0.55, 0.05, 0.65]) {
      g.add(tm(new THREE.SphereGeometry(0.18, 12, 10), '#38bdf8', { t: 0.014, pos: [px, 1.18, 0.56], emissive: '#7dd3fc', emissiveIntensity: 0.45 }));
    }
    const prop = tm(new THREE.BoxGeometry(0.12, 0.75, 0.16), '#475569', { t: 0.014, pos: [-1.62, 1.15, 0] });
    g.add(prop);
    g.userData.animType = 'turbine';
    g.userData.rotor = prop;
    return g;
  }

  if (k === 'turbine') {
    g.add(tm(new THREE.CylinderGeometry(0.88, 0.78, 1.85, 22), '#94a3b8', { t: 0.026, pos: [0, 1.25, 0], rot: [0, 0, Math.PI / 2] }));
    const rotor = new THREE.Group();
    rotor.position.set(0.95, 1.25, 0);
    for (let i = 0; i < 6; i++) {
      rotor.add(tm(new THREE.BoxGeometry(0.08, 0.72, 0.18), '#38bdf8', { t: 0.012, rot: [(i / 6) * Math.PI, 0, 0] }));
    }
    g.add(rotor);
    g.userData.animType = 'turbine';
    g.userData.rotor = rotor;
    return g;
  }

  if (k === 'brain') {
    const b = new THREE.Group();
    b.position.set(0, 1.45, 0);
    for (const [bx, by, bz, r] of [[-0.36, 0.12, 0, 0.52], [0.36, 0.12, 0, 0.52], [-0.25, -0.25, 0.1, 0.42], [0.25, -0.25, 0.1, 0.42], [0, 0.35, -0.05, 0.44]]) {
      b.add(tm(new THREE.SphereGeometry(r, 14, 12), '#f472b6', { t: 0.018, pos: [bx, by, bz], emissive: '#ec4899', emissiveIntensity: 0.28 }));
    }
    g.add(b);
    g.userData.animType = 'pulse';
    g.userData.target = b;
    return g;
  }

  if (k === 'cash_pile') {
    for (let row = 0; row < 4; row++) {
      for (let col = -1; col <= 1; col++) {
        g.add(tm(new RoundedBoxGeometry(0.52, 0.18, 0.28, 2, 0.02), '#22c55e', { t: 0.014, pos: [col * 0.56 + (row % 2) * 0.1, 0.10 + row * 0.19, 0] }));
      }
    }
    g.add(tm(new RoundedBoxGeometry(0.45, 0.22, 0.26, 2, 0.03), '#facc15', { t: 0.015, pos: [0, 0.96, 0], emissive: '#eab308', emissiveIntensity: 0.25 }));
    return g;
  }

  // Check 115+ Mega Object Library (vehicles, construction blocks, animals, science equipment, etc.)
  const mega = buildMegaObject(k, { color });
  if (mega) return mega;

  // Check KIT props directly as well
  if (KIT[k]) return KIT[k]({ color });

  // Fallback generic stylized box
  g.add(tm(new RoundedBoxGeometry(1.1, 1.1, 1.1, 2, 0.06), color, { t: 0.024, pos: [0, 0.55, 0] }));
  return g;
}

export function spawnCustomObjectsOnStage(sb, customScene = {}) {
  const objs = Array.isArray(customScene?.objects) ? customScene.objects : [];
  const primitives = new Set(['box', 'cylinder', 'sphere', 'cone']);
  for (const o of objs) {
    const shape = String(o.shape || o.type || 'box').toLowerCase().trim();
    const pos = Array.isArray(o.pos) ? o.pos : [0, 0, -2.2];
    const size = Array.isArray(o.size) ? o.size : [1.2, 1.2, 1.2];
    const col = o.color || '#38bdf8';

    if (!primitives.has(shape)) {
      const hero = buildHeroProp(shape, col);
      hero.position.set(Number(pos[0] || 0), Math.max(0, Number(pos[1] || 0)), Number(pos[2] ?? -2.2));
      const sc = Number(o.scale ?? 1.0);
      hero.scale.multiplyScalar(Math.max(0.4, Math.min(2.4, sc)));
      if (o.rotY !== undefined) hero.rotation.y = Number(o.rotY);
      sb.midgroundLayer.add(hero);
      if (hero.userData?.animType || hero.userData?.megaAnim) {
        sb.animatedProps.push({ kind: 'hero_prop', mesh: hero, basePos: hero.position.clone() });
      }
      continue;
    }

    let geo;
    if (shape === 'cylinder') geo = new THREE.CylinderGeometry(size[0] * 0.5, size[0] * 0.5, size[1], 16);
    else if (shape === 'sphere') geo = new THREE.SphereGeometry(size[0] * 0.5, 16, 12);
    else if (shape === 'cone') geo = new THREE.ConeGeometry(size[0] * 0.5, size[1], 14);
    else geo = new RoundedBoxGeometry(size[0], size[1], size[2], 2, 0.05);

    const mesh = tm(geo, col, {
      t: 0.025,
      pos: [Number(pos[0] || 0), Math.max(size[1] * 0.5, Number(pos[1] || 0)), Number(pos[2] ?? -2.6)],
      emissive: o.emissive || null,
      emissiveIntensity: o.emissive ? 0.45 : 0,
    });
    if (o.rotY !== undefined) mesh.rotation.y = Number(o.rotY);
    sb.midgroundLayer.add(mesh);
  }
}

export function buildCustomHeroScene(sb, customScene = {}) {
  const skyCol = customScene.skyColor || '#47a9ff';
  const floorCol = customScene.floorColor || '#475569';
  const isDark = /^#[0-3]/.test(skyCol);

  sb.backgroundLayer.add(
    skyDome({
      top: skyCol,
      mid: skyCol,
      bottom: isDark ? '#1e1b4b' : '#e0f2fe',
      sunDir: [0.3, 0.55, -1],
      sunColor: isDark ? '#c4b5fd' : '#fff7d6',
      sunStrength: isDark ? 0.25 : 0.5,
    })
  );

  if (isDark) {
    sb.backgroundLayer.add(KIT.stars({ count: 160, seed: 77, radius: 55 }));
  } else {
    sb.clouds = [];
    for (const [x, y, z, s, seed] of [[-3.2, 6.2, -14, 1.1, 1], [3.0, 6.8, -16, 1.2, 2]]) {
      const cl = KIT.cloud({ scale: s, seed });
      cl.position.set(x, y, z);
      cl.userData.baseX = x;
      cl.userData.speed = 0.08;
      sb.backgroundLayer.add(cl);
      sb.clouds.push(cl);
    }
  }

  const floor = tm(new THREE.BoxGeometry(36, 0.4, 28), floorCol, { outline: false, pos: [0, -0.2, -4] });
  sb.floorMesh = floor;
  sb.midgroundLayer.add(floor);

  if (customScene.hasBackWall) {
    const wall = tm(new THREE.BoxGeometry(22, 10, 0.5), customScene.wallColor || '#334155', { t: 0.03, pos: [0, 5, -5.5] });
    sb.backgroundLayer.add(wall);
  }

  spawnCustomObjectsOnStage(sb, customScene);
}

export function updateHeroPropAnim(item, t) {
  const m = item.mesh;
  updateMegaObjectAnim(m, t);
  const a = m.userData.animType;
  if (a === 'supercar') {
    m.position.y = item.basePos.y + Math.abs(Math.sin(t * 10)) * 0.025;
    for (const w of m.userData.wheels || []) w.rotation.z = -t * 10;
  } else if (a === 'wheelie' && m.userData.bike) {
    // Motorcycle smoothly popping a wheelie ("dando grau")!
    m.userData.bike.rotation.z = 0.32 + Math.sin(t * 2.8) * 0.14;
    m.position.y = item.basePos.y + Math.abs(Math.sin(t * 6)) * 0.04;
  } else if (a === 'castle') {
    for (let i = 0; i < (m.userData.flags || []).length; i++) {
      m.userData.flags[i].rotation.y = Math.sin(t * 6 + i) * 0.25;
    }
  } else if (a === 'rocket') {
    m.position.y = item.basePos.y + Math.sin(t * 3.2) * 0.18;
    if (m.userData.flame) m.userData.flame.scale.y = 0.85 + Math.sin(t * 22) * 0.25;
  } else if (a === 'planet' && m.userData.sphere) {
    m.userData.sphere.rotation.y = t * 0.5;
  } else if (a === 'turbine' && m.userData.rotor) {
    m.userData.rotor.rotation.x = t * 14;
  } else if (a === 'pulse' && m.userData.target) {
    const s = 1 + Math.sin(t * 5) * 0.06;
    m.userData.target.scale.setScalar(s);
  }
}
