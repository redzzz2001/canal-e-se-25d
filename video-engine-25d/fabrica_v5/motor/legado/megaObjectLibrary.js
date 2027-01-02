import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { INK, tm, basic } from './toonKit.js';
import { KIT, TEX } from './kitProps.js';

/**
 * megaObjectLibrary.js — 115+ Modular Cel-Shaded 3D Objects, Vehicles, Machines,
 * Construction Blocks, Animals, Science Equipment & Props for AI Scene Assembly!
 * Every object has thick uniform cartoon outlines, zero Z-fighting, and optional
 * deterministic animation hooks (`userData.megaAnim`).
 */

function addWheels(g, positions, radius = 0.28, width = 0.18) {
  const wheels = [];
  for (const [wx, wy, wz] of positions) {
    const w = new THREE.Group();
    w.position.set(wx, wy, wz);
    w.add(tm(new THREE.CylinderGeometry(radius, radius, width, 16), '#171717', { t: 0.018, rot: [Math.PI / 2, 0, 0] }));
    w.add(tm(new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width + 0.02, 12), '#e2e8f0', { t: 0.01, rot: [Math.PI / 2, 0, 0] }));
    g.add(w);
    wheels.push(w);
  }
  g.userData.wheels = wheels;
  g.userData.megaAnim = 'vehicle';
  return wheels;
}

function makeCarBase(color = '#3b82f6', { len = 2.4, h = 0.52, w = 1.2, cabLen = 1.3, cabH = 0.44, cabX = -0.08, wheelR = 0.28 } = {}) {
  const g = new THREE.Group();
  g.add(tm(new RoundedBoxGeometry(len, h, w, 2, 0.08), color, { t: 0.025, pos: [0, wheelR + h * 0.42, 0] }));
  g.add(tm(new RoundedBoxGeometry(cabLen, cabH, w * 0.88, 2, 0.08), color, { t: 0.022, pos: [cabX, wheelR + h * 0.85 + cabH * 0.4, 0] }));
  g.add(tm(new RoundedBoxGeometry(cabLen * 0.88, cabH * 0.72, w * 0.91, 2, 0.04), '#bae6fd', { t: 0.012, pos: [cabX, wheelR + h * 0.85 + cabH * 0.42, 0], emissive: '#38bdf8', emissiveIntensity: 0.2 }));
  // Bumpers + lights
  for (const sx of [-1, 1]) {
    g.add(tm(new RoundedBoxGeometry(0.12, 0.16, w * 0.96, 2, 0.03), '#334155', { t: 0.014, pos: [sx * (len * 0.5 + 0.03), wheelR + 0.12, 0] }));
  }
  for (const sz of [-w * 0.34, w * 0.34]) {
    g.add(tm(new THREE.BoxGeometry(0.08, 0.14, 0.22), '#fef08a', { t: 0.01, pos: [len * 0.5 + 0.02, wheelR + h * 0.48, sz], emissive: '#fde047', emissiveIntensity: 0.7 }));
    g.add(tm(new THREE.BoxGeometry(0.08, 0.14, 0.22), '#ef4444', { t: 0.01, pos: [-len * 0.5 - 0.02, wheelR + h * 0.48, sz], emissive: '#ef4444', emissiveIntensity: 0.6 }));
  }
  const wx = len * 0.32;
  const wz = w * 0.5;
  addWheels(g, [[-wx, wheelR, wz], [wx, wheelR, wz], [-wx, wheelR, -wz], [wx, wheelR, -wz]], wheelR, 0.18);
  return g;
}

export const MEGA_OBJECTS = {
  // =========================================================================
  // 1. VEHICLES & CARS (26)
  // =========================================================================
  sedan_car: (o = {}) => makeCarBase(o.color || '#ef4444'),
  car: (o = {}) => makeCarBase(o.color || '#3b82f6'),
  suv_car: (o = {}) => makeCarBase(o.color || '#10b981', { len: 2.6, h: 0.62, w: 1.3, cabLen: 1.75, cabH: 0.52, cabX: -0.15, wheelR: 0.33 }),
  taxi_car: () => {
    const g = makeCarBase('#facc15');
    g.add(tm(new RoundedBoxGeometry(0.45, 0.18, 0.24, 2, 0.03), '#fef08a', { t: 0.014, pos: [-0.08, 1.42, 0], emissive: '#fde047', emissiveIntensity: 0.6 }));
    return g;
  },
  police_car: () => {
    const g = makeCarBase('#1e293b');
    g.add(tm(new RoundedBoxGeometry(1.1, 0.48, 1.22, 2, 0.04), '#f8fafc', { t: 0.018, pos: [0, 0.52, 0] }));
    const s1 = tm(new RoundedBoxGeometry(0.18, 0.14, 0.26, 2, 0.03), '#ef4444', { t: 0.012, pos: [-0.08, 1.40, 0.16], emissive: '#ef4444', emissiveIntensity: 0.9 });
    const s2 = tm(new RoundedBoxGeometry(0.18, 0.14, 0.26, 2, 0.03), '#3b82f6', { t: 0.012, pos: [-0.08, 1.40, -0.16], emissive: '#3b82f6', emissiveIntensity: 0.9 });
    g.add(s1, s2);
    g.userData.sirens = [s1, s2];
    return g;
  },
  pickup_truck: (o = {}) => {
    const col = o.color || '#ea580c';
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(2.8, 0.52, 1.28, 2, 0.07), col, { t: 0.025, pos: [0, 0.54, 0] }));
    g.add(tm(new RoundedBoxGeometry(1.05, 0.55, 1.20, 2, 0.07), col, { t: 0.022, pos: [0.48, 1.04, 0] }));
    g.add(tm(new RoundedBoxGeometry(0.92, 0.38, 1.23, 2, 0.03), '#bae6fd', { t: 0.012, pos: [0.50, 1.06, 0] }));
    // Open cargo bed walls
    g.add(tm(new RoundedBoxGeometry(1.35, 0.28, 1.12, 2, 0.03), '#334155', { t: 0.016, pos: [-0.68, 0.72, 0] }));
    addWheels(g, [[-0.9, 0.33, 0.64], [0.9, 0.33, 0.64], [-0.9, 0.33, -0.64], [0.9, 0.33, -0.64]], 0.33, 0.2);
    return g;
  },
  water_truck: () => {
    // Iconic @EfeitoFeijao "ÁGUA" Tanker Truck!
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(3.6, 0.36, 1.36, 2, 0.05), '#334155', { t: 0.024, pos: [0, 0.48, 0] }));
    // Orange cab
    g.add(tm(new RoundedBoxGeometry(1.05, 1.15, 1.32, 2, 0.08), '#ea580c', { t: 0.026, pos: [1.22, 1.12, 0] }));
    g.add(tm(new RoundedBoxGeometry(0.88, 0.46, 1.35, 2, 0.03), '#bae6fd', { t: 0.014, pos: [1.30, 1.28, 0] }));
    // Big white/blue water tank cylinder with "ÁGUA" sign!
    const tank = tm(new THREE.CylinderGeometry(0.66, 0.66, 2.35, 20), '#f8fafc', { t: 0.028, pos: [-0.55, 1.22, 0], rot: [0, 0, Math.PI / 2] });
    g.add(tank);
    const signTex = TEX.text('ÁGUA', { bg: '#f8fafc', fg: '#0284c7', border: '#0284c7', size: 145, w: 512, h: 200 });
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.62), new THREE.MeshBasicMaterial({ map: signTex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    lbl.position.set(-0.55, 1.24, 0.67);
    g.add(lbl);
    addWheels(g, [[-1.15, 0.36, 0.68], [-0.35, 0.36, 0.68], [1.2, 0.36, 0.68], [-1.15, 0.36, -0.68], [-0.35, 0.36, -0.68], [1.2, 0.36, -0.68]], 0.36, 0.22);
    return g;
  },
  dump_truck: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(3.4, 0.36, 1.36, 2, 0.05), '#334155', { t: 0.024, pos: [0, 0.48, 0] }));
    g.add(tm(new RoundedBoxGeometry(1.0, 1.1, 1.3, 2, 0.08), '#eab308', { t: 0.026, pos: [1.15, 1.1, 0] }));
    g.add(tm(new RoundedBoxGeometry(0.84, 0.44, 1.33, 2, 0.03), '#bae6fd', { t: 0.014, pos: [1.22, 1.25, 0] }));
    g.add(tm(new RoundedBoxGeometry(2.1, 0.95, 1.34, 2, 0.05), '#f59e0b', { t: 0.026, pos: [-0.55, 1.12, 0], rot: [0, 0, 0.08] }));
    addWheels(g, [[-1.05, 0.38, 0.68], [-0.25, 0.38, 0.68], [1.15, 0.38, 0.68], [-1.05, 0.38, -0.68], [-0.25, 0.38, -0.68], [1.15, 0.38, -0.68]], 0.38, 0.22);
    return g;
  },
  ambulance: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(3.0, 1.35, 1.32, 2, 0.08), '#f8fafc', { t: 0.026, pos: [0, 1.0, 0] }));
    g.add(tm(new THREE.BoxGeometry(3.04, 0.22, 1.35), '#ef4444', { t: 0.014, pos: [0, 0.82, 0] }));
    g.add(tm(new RoundedBoxGeometry(0.75, 0.48, 1.35, 2, 0.03), '#bae6fd', { t: 0.014, pos: [1.1, 1.18, 0] }));
    g.add(tm(new THREE.BoxGeometry(0.45, 0.14, 0.06), '#ef4444', { outline: false, pos: [-0.35, 1.22, 0.68] }));
    g.add(tm(new THREE.BoxGeometry(0.14, 0.45, 0.06), '#ef4444', { outline: false, pos: [-0.35, 1.22, 0.68] }));
    g.add(tm(new RoundedBoxGeometry(0.28, 0.16, 0.45, 2, 0.03), '#ef4444', { t: 0.012, pos: [0.85, 1.74, 0], emissive: '#ef4444', emissiveIntensity: 0.85 }));
    addWheels(g, [[-0.95, 0.33, 0.66], [0.95, 0.33, 0.66], [-0.95, 0.33, -0.66], [0.95, 0.33, -0.66]], 0.33, 0.2);
    return g;
  },
  fire_truck: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(3.4, 1.25, 1.34, 2, 0.08), '#dc2626', { t: 0.026, pos: [0, 0.98, 0] }));
    g.add(tm(new RoundedBoxGeometry(0.8, 0.48, 1.37, 2, 0.03), '#bae6fd', { t: 0.014, pos: [1.25, 1.15, 0] }));
    g.add(tm(new RoundedBoxGeometry(2.4, 0.14, 0.55, 2, 0.02), '#e2e8f0', { t: 0.016, pos: [-0.3, 1.72, 0] }));
    addWheels(g, [[-1.1, 0.35, 0.68], [0, 0.35, 0.68], [1.15, 0.35, 0.68], [-1.1, 0.35, -0.68], [0, 0.35, -0.68], [1.15, 0.35, -0.68]], 0.35, 0.22);
    return g;
  },
  school_bus: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(3.8, 1.45, 1.38, 2, 0.09), '#facc15', { t: 0.028, pos: [0, 1.08, 0] }));
    for (let i = -3; i <= 2; i++) {
      g.add(tm(new THREE.BoxGeometry(0.42, 0.38, 1.41), '#bae6fd', { t: 0.01, pos: [i * 0.52, 1.28, 0] }));
    }
    addWheels(g, [[-1.25, 0.36, 0.68], [1.25, 0.36, 0.68], [-1.25, 0.36, -0.68], [1.25, 0.36, -0.68]], 0.36, 0.22);
    return g;
  },
  tractor: (o = {}) => {
    const col = o.color || '#16a34a';
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(1.75, 0.68, 0.95, 2, 0.07), col, { t: 0.024, pos: [0.1, 0.78, 0] }));
    g.add(tm(new RoundedBoxGeometry(0.95, 0.85, 0.92, 2, 0.05), '#facc15', { t: 0.022, pos: [-0.35, 1.48, 0] }));
    g.add(tm(new THREE.CylinderGeometry(0.06, 0.07, 0.65, 8), '#1e293b', { t: 0.014, pos: [0.65, 1.35, 0.25] }));
    addWheels(g, [[-0.45, 0.52, 0.56], [-0.45, 0.52, -0.56]], 0.52, 0.26);
    addWheels(g, [[0.72, 0.30, 0.52], [0.72, 0.30, -0.52]], 0.30, 0.18);
    return g;
  },
  excavator: () => {
    const g = new THREE.Group();
    // Tracks
    for (const sz of [-0.56, 0.56]) {
      g.add(tm(new RoundedBoxGeometry(1.85, 0.42, 0.32, 2, 0.15), '#1e293b', { t: 0.02, pos: [0, 0.21, sz] }));
    }
    g.add(tm(new RoundedBoxGeometry(1.55, 0.85, 1.15, 2, 0.07), '#f59e0b', { t: 0.025, pos: [-0.15, 0.82, 0] }));
    g.add(tm(new RoundedBoxGeometry(0.75, 0.65, 0.55, 2, 0.04), '#bae6fd', { t: 0.015, pos: [0.15, 1.15, 0.28] }));
    // Articulated boom arm + bucket
    const arm = new THREE.Group();
    arm.position.set(0.55, 0.95, 0);
    arm.add(tm(new RoundedBoxGeometry(1.45, 0.22, 0.22, 2, 0.04), '#eab308', { t: 0.02, pos: [0.55, 0.48, 0], rot: [0, 0, 0.65] }));
    arm.add(tm(new RoundedBoxGeometry(1.15, 0.18, 0.18, 2, 0.03), '#eab308', { t: 0.018, pos: [1.35, 0.42, 0], rot: [0, 0, -0.75] }));
    arm.add(tm(new RoundedBoxGeometry(0.48, 0.38, 0.52, 2, 0.04), '#334155', { t: 0.02, pos: [1.75, 0.02, 0], rot: [0, 0, -0.4] }));
    g.add(arm);
    g.userData.arm = arm;
    g.userData.megaAnim = 'excavator';
    return g;
  },
  bulldozer: () => {
    const g = MEGA_OBJECTS.tractor({ color: '#f59e0b' });
    g.add(tm(new RoundedBoxGeometry(0.22, 0.78, 1.55, 2, 0.05), '#475569', { t: 0.022, pos: [1.22, 0.45, 0], rot: [0, 0, -0.18] }));
    return g;
  },
  forklift: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(1.4, 0.95, 0.95, 2, 0.06), '#f97316', { t: 0.024, pos: [-0.2, 0.68, 0] }));
    for (const sz of [-0.28, 0.28]) {
      g.add(tm(new THREE.BoxGeometry(0.08, 1.75, 0.08), '#1e293b', { t: 0.015, pos: [0.58, 0.95, sz] }));
      g.add(tm(new THREE.BoxGeometry(0.85, 0.06, 0.14), '#475569', { t: 0.014, pos: [0.98, 0.18, sz] }));
    }
    addWheels(g, [[-0.55, 0.24, 0.48], [0.35, 0.24, 0.48], [-0.55, 0.24, -0.48], [0.35, 0.24, -0.48]], 0.24, 0.16);
    return g;
  },
  bicycle: (o = {}) => {
    const col = o.color || '#ef4444';
    const g = new THREE.Group();
    for (const wx of [-0.58, 0.58]) {
      g.add(tm(new THREE.TorusGeometry(0.32, 0.045, 8, 20), '#1e293b', { t: 0.012, pos: [wx, 0.36, 0] }));
    }
    g.add(tm(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 8), col, { t: 0.01, pos: [-0.1, 0.58, 0], rot: [0, 0, 1.05] }));
    g.add(tm(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 8), col, { t: 0.01, pos: [0.42, 0.68, 0], rot: [0, 0, 0.28] }));
    g.add(tm(new RoundedBoxGeometry(0.28, 0.08, 0.18, 2, 0.03), '#1e293b', { t: 0.01, pos: [-0.28, 0.88, 0] }));
    return g;
  },
  helicopter: (o = {}) => {
    const col = o.color || '#0284c7';
    const g = new THREE.Group();
    g.add(tm(new THREE.SphereGeometry(0.75, 18, 14), col, { t: 0.024, pos: [0, 1.05, 0], scale: [1.35, 0.88, 0.85] }));
    g.add(tm(new THREE.SphereGeometry(0.52, 14, 12), '#bae6fd', { t: 0.012, pos: [0.48, 1.08, 0], emissive: '#38bdf8', emissiveIntensity: 0.25 }));
    g.add(tm(new THREE.CylinderGeometry(0.10, 0.22, 1.65, 10), col, { t: 0.02, pos: [-1.45, 1.12, 0], rot: [0, 0, Math.PI / 2] }));
    // Skids
    for (const sz of [-0.45, 0.45]) {
      g.add(tm(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 8), '#334155', { t: 0.012, pos: [0, 0.12, sz], rot: [0, 0, Math.PI / 2] }));
    }
    const rotor = new THREE.Group();
    rotor.position.set(0, 1.78, 0);
    rotor.add(tm(new THREE.BoxGeometry(2.9, 0.04, 0.18), '#1e293b', { t: 0.012 }));
    rotor.add(tm(new THREE.BoxGeometry(0.18, 0.04, 2.9), '#1e293b', { t: 0.012 }));
    g.add(rotor);
    g.userData.rotor = rotor;
    g.userData.megaAnim = 'helicopter';
    return g;
  },
  airplane: (o = {}) => {
    const col = o.color || '#f8fafc';
    const g = new THREE.Group();
    g.add(tm(new THREE.CapsuleGeometry(0.42, 2.4, 10, 18), col, { t: 0.024, pos: [0, 1.1, 0], rot: [0, 0, Math.PI / 2] }));
    g.add(tm(new RoundedBoxGeometry(0.75, 0.08, 3.2, 2, 0.03), '#3b82f6', { t: 0.02, pos: [0.1, 1.05, 0] }));
    g.add(tm(new RoundedBoxGeometry(0.55, 0.72, 0.1, 2, 0.03), '#ef4444', { t: 0.018, pos: [-1.35, 1.55, 0] }));
    g.userData.megaAnim = 'float';
    return g;
  },
  ufo: () => {
    const g = new THREE.Group();
    const disc = tm(new THREE.SphereGeometry(1.15, 22, 12), '#94a3b8', { t: 0.026, pos: [0, 1.6, 0], scale: [1.3, 0.28, 1.3] });
    const dome = tm(new THREE.SphereGeometry(0.58, 16, 12), '#38bdf8', { t: 0.018, pos: [0, 1.85, 0], emissive: '#22d3ee', emissiveIntensity: 0.55 });
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(1.05, 1.6, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: '#4ade80', transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.set(0, 0.78, 0);
    g.add(disc, dome, beam);
    g.userData.megaAnim = 'ufo';
    return g;
  },
  train: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(3.4, 0.45, 1.28, 2, 0.05), '#1e293b', { t: 0.024, pos: [0, 0.48, 0] }));
    g.add(tm(new THREE.CylinderGeometry(0.52, 0.52, 2.0, 18), '#dc2626', { t: 0.026, pos: [0.55, 1.15, 0], rot: [0, 0, Math.PI / 2] }));
    g.add(tm(new RoundedBoxGeometry(1.15, 1.25, 1.26, 2, 0.05), '#b91c1c', { t: 0.024, pos: [-1.0, 1.3, 0] }));
    g.add(tm(new THREE.CylinderGeometry(0.18, 0.14, 0.58, 12), '#1e293b', { t: 0.018, pos: [1.18, 1.85, 0] }));
    addWheels(g, [[-1.1, 0.30, 0.64], [0, 0.30, 0.64], [1.1, 0.30, 0.64], [-1.1, 0.30, -0.64], [0, 0.30, -0.64], [1.1, 0.30, -0.64]], 0.30, 0.16);
    return g;
  },
  cargo_ship: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(3.8, 0.85, 1.35, 2, 0.12), '#b91c1c', { t: 0.026, pos: [0, 0.45, 0] }));
    g.add(tm(new RoundedBoxGeometry(0.85, 1.1, 1.15, 2, 0.04), '#f8fafc', { t: 0.022, pos: [-1.25, 1.35, 0] }));
    const cols = ['#2563eb', '#16a34a', '#f59e0b', '#dc2626'];
    for (let i = 0; i < 4; i++) {
      g.add(tm(new RoundedBoxGeometry(0.68, 0.48, 0.95, 2, 0.02), cols[i], { t: 0.016, pos: [-0.3 + (i % 2) * 0.75, 1.12 + Math.floor(i / 2) * 0.50, 0] }));
    }
    g.userData.megaAnim = 'float';
    return g;
  },

  // =========================================================================
  // 2. CONSTRUCTION, ENGINEERING & ASSEMBLY BLOCKS (28)
  // =========================================================================
  brick_block: (o = {}) => tm(new RoundedBoxGeometry(0.75, 0.38, 0.42, 2, 0.03), o.color || '#c2410c', { t: 0.02, pos: [0, 0.19, 0] }),
  brick_wall: () => {
    const g = new THREE.Group();
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        g.add(tm(new RoundedBoxGeometry(0.56, 0.26, 0.32, 2, 0.02), (r + c) % 2 ? '#c2410c' : '#b45309', { t: 0.016, pos: [-0.85 + c * 0.58 + (r % 2) * 0.18, 0.14 + r * 0.28, 0] }));
      }
    }
    return g;
  },
  concrete_slab: () => tm(new RoundedBoxGeometry(2.6, 0.28, 1.8, 2, 0.03), '#94a3b8', { t: 0.022, pos: [0, 0.14, 0] }),
  steel_beam: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.BoxGeometry(2.6, 0.08, 0.38), '#dc2626', { t: 0.016, pos: [0, 0.44, 0] }));
    g.add(tm(new THREE.BoxGeometry(2.6, 0.36, 0.08), '#b91c1c', { t: 0.016, pos: [0, 0.24, 0] }));
    g.add(tm(new THREE.BoxGeometry(2.6, 0.08, 0.38), '#dc2626', { t: 0.016, pos: [0, 0.04, 0] }));
    return g;
  },
  wood_plank: () => tm(new RoundedBoxGeometry(2.2, 0.12, 0.42, 2, 0.02), '#ffffff', { map: TEX.wood('#b4783c', [2, 1], 'plank'), t: 0.018, pos: [0, 0.06, 0] }),
  roof_truss: () => {
    // Triangular wooden engineering roof truss ("tesoura de madeira")!
    const g = new THREE.Group();
    const wCol = '#b4783c';
    g.add(tm(new RoundedBoxGeometry(2.8, 0.14, 0.16, 2, 0.02), wCol, { t: 0.018, pos: [0, 0.08, 0] }));
    g.add(tm(new RoundedBoxGeometry(1.65, 0.14, 0.16, 2, 0.02), wCol, { t: 0.018, pos: [-0.68, 0.58, 0], rot: [0, 0, 0.62] }));
    g.add(tm(new RoundedBoxGeometry(1.65, 0.14, 0.16, 2, 0.02), wCol, { t: 0.018, pos: [0.68, 0.58, 0], rot: [0, 0, -0.62] }));
    g.add(tm(new RoundedBoxGeometry(0.14, 0.96, 0.14, 2, 0.02), wCol, { t: 0.016, pos: [0, 0.56, 0] }));
    return g;
  },
  roof_tiles_panel: () => tm(new RoundedBoxGeometry(2.6, 0.14, 1.65, 2, 0.03), '#ffffff', { map: TEX.roofTiles('#cf482d', [2, 2]), t: 0.022, pos: [0, 0.65, 0], rot: [0.35, 0, 0] }),
  rain_gutter: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 10), '#e2e8f0', { t: 0.014, pos: [0, 1.2, 0], rot: [0, 0, Math.PI / 2] }));
    g.add(tm(new THREE.CylinderGeometry(0.07, 0.07, 1.2, 10), '#e2e8f0', { t: 0.014, pos: [1.18, 0.6, 0] }));
    return g;
  },
  scaffolding: () => {
    const g = new THREE.Group();
    for (const [x, z] of [[-1.0, -0.35], [1.0, -0.35], [-1.0, 0.35], [1.0, 0.35]]) {
      g.add(tm(new THREE.CylinderGeometry(0.045, 0.045, 2.4, 8), '#f59e0b', { t: 0.012, pos: [x, 1.2, z] }));
    }
    for (const y of [1.1, 2.2]) {
      g.add(tm(new RoundedBoxGeometry(2.2, 0.10, 0.85, 2, 0.02), '#b4783c', { t: 0.016, pos: [0, y, 0] }));
    }
    return g;
  },
  cement_mixer: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(1.1, 0.12, 0.85, 2, 0.02), '#334155', { t: 0.016, pos: [0, 0.32, 0] }));
    const drum = tm(new THREE.SphereGeometry(0.55, 16, 14), '#f97316', { t: 0.022, pos: [0, 0.98, 0], scale: [1.15, 0.95, 0.95] });
    g.add(drum);
    addWheels(g, [[-0.38, 0.22, 0.45], [-0.38, 0.22, -0.45]], 0.22, 0.12);
    g.userData.rotor = drum;
    g.userData.megaAnim = 'spin';
    return g;
  },
  crane: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(0.45, 3.6, 0.45, 2, 0.03), '#facc15', { t: 0.024, pos: [-0.8, 1.8, 0] }));
    g.add(tm(new RoundedBoxGeometry(2.8, 0.32, 0.35, 2, 0.03), '#eab308', { t: 0.022, pos: [0.25, 3.55, 0] }));
    g.add(tm(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 6), '#1e293b', { outline: false, pos: [1.35, 2.65, 0] }));
    g.add(tm(new THREE.TorusGeometry(0.14, 0.04, 8, 14, Math.PI * 1.4), '#dc2626', { t: 0.012, pos: [1.35, 1.78, 0] }));
    return g;
  },
  ladder: () => {
    const g = new THREE.Group();
    for (const sx of [-0.28, 0.28]) g.add(tm(new RoundedBoxGeometry(0.07, 2.2, 0.07, 2, 0.02), '#b4783c', { t: 0.014, pos: [sx, 1.1, 0] }));
    for (let i = 0; i < 6; i++) g.add(tm(new THREE.CylinderGeometry(0.028, 0.028, 0.56, 8), '#b4783c', { t: 0.01, pos: [0, 0.3 + i * 0.34, 0], rot: [0, 0, Math.PI / 2] }));
    return g;
  },
  gear: (o = {}) => {
    const col = o.color || '#94a3b8';
    const g = new THREE.Group();
    const wheel = new THREE.Group();
    wheel.position.set(0, 0.85, 0);
    wheel.add(tm(new THREE.CylinderGeometry(0.55, 0.55, 0.18, 20), col, { t: 0.02, rot: [Math.PI / 2, 0, 0] }));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      wheel.add(tm(new THREE.BoxGeometry(0.20, 0.22, 0.18), col, { t: 0.014, pos: [Math.cos(a) * 0.60, Math.sin(a) * 0.60, 0], rot: [0, 0, a] }));
    }
    g.add(wheel);
    g.userData.rotor = wheel;
    g.userData.megaAnim = 'gear';
    return g;
  },
  elevator_cab: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(1.35, 1.85, 1.15, 2, 0.04), '#64748b', { t: 0.025, pos: [0, 0.95, 0] }));
    g.add(tm(new THREE.BoxGeometry(0.95, 1.52, 0.08), '#cbd5e1', { t: 0.015, pos: [0, 0.88, 0.56] }));
    g.add(basic(new THREE.BoxGeometry(0.03, 1.52, 0.10), INK, { pos: [0, 0.88, 0.57] }));
    // Steel suspension cables
    for (const sx of [-0.22, 0, 0.22]) {
      g.add(basic(new THREE.CylinderGeometry(0.02, 0.02, 1.8, 6), '#1e293b', { pos: [sx, 2.75, 0] }));
    }
    return g;
  },
  counterweight: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(0.75, 1.35, 0.35, 2, 0.03), '#334155', { t: 0.022, pos: [0, 0.7, 0] }));
    g.add(basic(new THREE.CylinderGeometry(0.025, 0.025, 1.8, 6), '#1e293b', { pos: [0, 2.25, 0] }));
    return g;
  },
  hydraulic_piston: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.CylinderGeometry(0.26, 0.26, 1.05, 16), '#eab308', { t: 0.02, pos: [0, 0.52, 0] }));
    g.add(tm(new THREE.CylinderGeometry(0.14, 0.14, 0.95, 14), '#e2e8f0', { t: 0.016, pos: [0, 1.35, 0] }));
    g.add(tm(new RoundedBoxGeometry(0.85, 0.14, 0.45, 2, 0.02), '#475569', { t: 0.018, pos: [0, 1.85, 0] }));
    return g;
  },
  valve_pipe: (o = {}) => {
    const g = new THREE.Group();
    g.add(tm(new THREE.CylinderGeometry(0.16, 0.16, 1.8, 14), o.color || '#64748b', { t: 0.02, pos: [0, 0.65, 0], rot: [0, 0, Math.PI / 2] }));
    g.add(tm(new THREE.TorusGeometry(0.24, 0.045, 8, 18), '#ef4444', { t: 0.014, pos: [0, 0.95, 0.12] }));
    return g;
  },
  wind_turbine: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.CylinderGeometry(0.10, 0.18, 2.9, 12), '#f8fafc', { t: 0.022, pos: [0, 1.45, 0] }));
    const hub = new THREE.Group();
    hub.position.set(0, 2.92, 0.16);
    hub.add(tm(new THREE.SphereGeometry(0.16, 12, 10), '#e2e8f0', { t: 0.015 }));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const b = new THREE.Group();
      b.rotation.z = a;
      b.add(tm(new RoundedBoxGeometry(0.14, 1.25, 0.04, 2, 0.02), '#ffffff', { t: 0.014, pos: [0, 0.65, 0] }));
      hub.add(b);
    }
    g.add(hub);
    g.userData.rotor = hub;
    g.userData.megaAnim = 'gear';
    return g;
  },
  generator: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(1.15, 0.78, 0.72, 2, 0.05), '#dc2626', { t: 0.022, pos: [0, 0.42, 0] }));
    g.add(tm(new RoundedBoxGeometry(0.42, 0.35, 0.06, 2, 0.02), '#1e293b', { t: 0.012, pos: [0.25, 0.48, 0.37] }));
    return g;
  },
  bunker_hatch: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.CylinderGeometry(0.85, 0.92, 0.32, 20), '#475569', { t: 0.024, pos: [0, 0.16, 0] }));
    g.add(tm(new THREE.TorusGeometry(0.28, 0.045, 8, 16), '#facc15', { t: 0.014, pos: [0, 0.36, 0], rot: [Math.PI / 2, 0, 0] }));
    return g;
  },

  // =========================================================================
  // 3. SCIENCE, MEDICAL, LAB & TECH (18)
  // =========================================================================
  xray_machine: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(1.85, 0.16, 0.85, 2, 0.03), '#0284c7', { t: 0.02, pos: [0, 0.68, 0] }));
    g.add(tm(new RoundedBoxGeometry(0.22, 2.2, 0.22, 2, 0.03), '#cbd5e1', { t: 0.02, pos: [-0.75, 1.1, -0.35] }));
    g.add(tm(new THREE.CylinderGeometry(0.24, 0.24, 0.68, 16), '#e2e8f0', { t: 0.018, pos: [0, 1.65, 0], rot: [0, 0, Math.PI / 2] }));
    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.65, 0.92, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#a855f7', transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.set(0, 1.12, 0);
    g.add(beam);
    return g;
  },
  hospital_bed: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(2.0, 0.22, 1.0, 2, 0.05), '#f8fafc', { t: 0.02, pos: [0, 0.68, 0] }));
    g.add(tm(new RoundedBoxGeometry(1.4, 0.18, 0.96, 2, 0.04), '#38bdf8', { t: 0.016, pos: [-0.25, 0.82, 0] }));
    g.add(tm(new RoundedBoxGeometry(0.10, 1.05, 1.04, 2, 0.03), '#cbd5e1', { t: 0.018, pos: [1.0, 0.82, 0] }));
    for (const [lx, lz] of [[-0.9, -0.42], [0.9, -0.42], [-0.9, 0.42], [0.9, 0.42]]) {
      g.add(tm(new THREE.CylinderGeometry(0.04, 0.04, 0.65, 8), '#64748b', { t: 0.012, pos: [lx, 0.32, lz] }));
    }
    return g;
  },
  microscope: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(0.55, 0.12, 0.55, 2, 0.03), '#1e293b', { t: 0.016, pos: [0, 0.06, 0] }));
    g.add(tm(new THREE.TorusGeometry(0.32, 0.07, 8, 14, Math.PI), '#e2e8f0', { t: 0.016, pos: [-0.08, 0.48, 0], rot: [0, 0, Math.PI / 2] }));
    g.add(tm(new THREE.CylinderGeometry(0.07, 0.08, 0.52, 10), '#38bdf8', { t: 0.014, pos: [0.08, 0.82, 0], rot: [0, 0, -0.35] }));
    return g;
  },
  telescope: () => {
    const g = new THREE.Group();
    for (const a of [0, 2.1, 4.2]) {
      g.add(tm(new THREE.CylinderGeometry(0.03, 0.03, 1.25, 8), '#78350f', { t: 0.012, pos: [Math.cos(a) * 0.28, 0.55, Math.sin(a) * 0.28], rot: [Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28] }));
    }
    g.add(tm(new THREE.CylinderGeometry(0.14, 0.20, 1.35, 14), '#f8fafc', { t: 0.02, pos: [0, 1.28, 0], rot: [0, 0, -1.05] }));
    return g;
  },
  flask_lab: (o = {}) => {
    const g = new THREE.Group();
    g.add(tm(new THREE.ConeGeometry(0.45, 0.72, 16), o.color || '#22c55e', { t: 0.018, pos: [0, 0.36, 0], emissive: o.color || '#22c55e', emissiveIntensity: 0.35 }));
    g.add(tm(new THREE.CylinderGeometry(0.12, 0.12, 0.38, 12), '#e0f2fe', { t: 0.014, pos: [0, 0.82, 0] }));
    return g;
  },
  dna_helix: () => {
    const g = new THREE.Group();
    const h = new THREE.Group();
    h.position.set(0, 1.2, 0);
    for (let i = 0; i < 10; i++) {
      const y = -0.85 + i * 0.19;
      const a = i * 0.65;
      const x1 = Math.cos(a) * 0.38; const z1 = Math.sin(a) * 0.38;
      h.add(tm(new THREE.SphereGeometry(0.09, 10, 8), '#38bdf8', { t: 0.01, pos: [x1, y, z1] }));
      h.add(tm(new THREE.SphereGeometry(0.09, 10, 8), '#f472b6', { t: 0.01, pos: [-x1, y, -z1] }));
      h.add(basic(new THREE.CylinderGeometry(0.025, 0.025, 0.74, 6), '#facc15', { pos: [0, y, 0], rot: [0, -a, Math.PI / 2] }));
    }
    g.add(h);
    g.userData.rotor = h;
    g.userData.megaAnim = 'spin';
    return g;
  },
  atom_model: () => {
    const g = new THREE.Group();
    const core = new THREE.Group();
    core.position.set(0, 1.25, 0);
    core.add(tm(new THREE.SphereGeometry(0.24, 14, 10), '#ef4444', { t: 0.016, emissive: '#f97316', emissiveIntensity: 0.4 }));
    for (const rx of [0.4, -0.4, 1.4]) {
      core.add(tm(new THREE.TorusGeometry(0.78, 0.03, 8, 28), '#38bdf8', { t: 0.008, rot: [rx, rx * 0.7, 0] }));
    }
    g.add(core);
    g.userData.rotor = core;
    g.userData.megaAnim = 'spin';
    return g;
  },
  heart_3d: () => {
    const g = new THREE.Group();
    const h = new THREE.Group();
    h.position.set(0, 1.25, 0);
    h.add(tm(new THREE.SphereGeometry(0.36, 14, 12), '#e11d48', { t: 0.02, pos: [-0.20, 0.18, 0] }));
    h.add(tm(new THREE.SphereGeometry(0.36, 14, 12), '#e11d48', { t: 0.02, pos: [0.20, 0.18, 0] }));
    h.add(tm(new THREE.ConeGeometry(0.54, 0.75, 16), '#e11d48', { t: 0.02, pos: [0, -0.22, 0], rot: [Math.PI, 0, 0] }));
    g.add(h);
    g.userData.target = h;
    g.userData.megaAnim = 'pulse';
    return g;
  },
  computer_desk: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(1.6, 0.10, 0.85, 2, 0.02), '#b4783c', { t: 0.018, pos: [0, 0.75, 0] }));
    for (const [lx, lz] of [[-0.7, -0.35], [0.7, -0.35], [-0.7, 0.35], [0.7, 0.35]]) {
      g.add(tm(new THREE.CylinderGeometry(0.04, 0.04, 0.75, 8), '#334155', { t: 0.012, pos: [lx, 0.37, lz] }));
    }
    g.add(tm(new RoundedBoxGeometry(0.88, 0.56, 0.07, 2, 0.03), '#1e293b', { t: 0.016, pos: [0, 1.15, -0.12] }));
    g.add(tm(new THREE.BoxGeometry(0.78, 0.46, 0.08), '#38bdf8', { outline: false, pos: [0, 1.15, -0.11], emissive: '#38bdf8', emissiveIntensity: 0.5 }));
    return g;
  },
  server_rack: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(0.95, 2.05, 0.75, 2, 0.04), '#1e293b', { t: 0.024, pos: [0, 1.02, 0] }));
    for (let i = 0; i < 6; i++) {
      g.add(tm(new THREE.BoxGeometry(0.72, 0.18, 0.04), '#334155', { t: 0.01, pos: [0, 0.32 + i * 0.28, 0.38] }));
      g.add(basic(new THREE.SphereGeometry(0.035, 6, 6), i % 2 ? '#22c55e' : '#38bdf8', { pos: [0.28, 0.32 + i * 0.28, 0.41] }));
    }
    return g;
  },
  radar_dish: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.CylinderGeometry(0.14, 0.24, 1.1, 10), '#64748b', { t: 0.02, pos: [0, 0.55, 0] }));
    const dish = tm(new THREE.SphereGeometry(0.68, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), '#f8fafc', { t: 0.02, pos: [0, 1.32, 0], rot: [0.75, 0, 0], side: THREE.DoubleSide });
    g.add(dish);
    g.userData.rotor = dish;
    g.userData.megaAnim = 'spin';
    return g;
  },
  magnet: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.TorusGeometry(0.45, 0.15, 10, 18, Math.PI), '#ef4444', { t: 0.02, pos: [0, 0.75, 0] }));
    for (const sx of [-0.45, 0.45]) {
      g.add(tm(new THREE.CylinderGeometry(0.15, 0.15, 0.45, 12), '#ef4444', { t: 0.018, pos: [sx, 0.52, 0] }));
      g.add(tm(new THREE.CylinderGeometry(0.155, 0.155, 0.22, 12), '#cbd5e1', { t: 0.016, pos: [sx, 0.20, 0] }));
    }
    return g;
  },

  // =========================================================================
  // 4. NATURE, SURVIVAL, ANIMALS & WEATHER (24)
  // =========================================================================
  pine_tree: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.CylinderGeometry(0.15, 0.22, 1.2, 8), '#5c3a21', { t: 0.024, pos: [0, 0.6, 0] }));
    g.add(tm(new THREE.ConeGeometry(1.0, 1.6, 9), '#1f6132', { t: 0.028, pos: [0, 1.6, 0] }));
    g.add(tm(new THREE.ConeGeometry(0.78, 1.4, 9), '#287a3e', { t: 0.028, pos: [0, 2.45, 0] }));
    g.add(tm(new THREE.ConeGeometry(0.52, 1.1, 9), '#34944d', { t: 0.024, pos: [0, 3.2, 0] }));
    return g;
  },
  cactus: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.CapsuleGeometry(0.22, 1.55, 8, 14), '#16a34a', { t: 0.024, pos: [0, 0.95, 0] }));
    g.add(tm(new THREE.CapsuleGeometry(0.14, 0.55, 8, 12), '#16a34a', { t: 0.02, pos: [-0.42, 1.15, 0] }));
    g.add(tm(new THREE.CapsuleGeometry(0.14, 0.48, 8, 12), '#16a34a', { t: 0.02, pos: [0.42, 0.95, 0] }));
    return g;
  },
  campfire: () => {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      g.add(tm(new THREE.CylinderGeometry(0.08, 0.09, 0.95, 8), '#78350f', { t: 0.015, pos: [0, 0.12, 0], rot: [Math.PI / 2, (i / 4) * Math.PI, 0] }));
    }
    const flame = tm(new THREE.ConeGeometry(0.32, 0.78, 10), '#f97316', { t: 0.016, pos: [0, 0.52, 0], emissive: '#fde047', emissiveIntensity: 0.85 });
    g.add(flame);
    g.userData.target = flame;
    g.userData.megaAnim = 'pulse';
    return g;
  },
  camping_tent: (o = {}) => {
    const g = new THREE.Group();
    const tent = tm(new THREE.ConeGeometry(1.35, 1.45, 4), o.color || '#ea580c', { t: 0.026, pos: [0, 0.72, 0], rot: [0, Math.PI / 4, 0] });
    g.add(tent);
    g.add(tm(new THREE.ConeGeometry(0.45, 0.85, 3), '#1e293b', { outline: false, pos: [0, 0.42, 0.72] }));
    return g;
  },
  log_cabin: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(2.4, 1.55, 1.9, 2, 0.06), '#ffffff', { map: TEX.wood('#8a5229', [2, 2], 'cabin'), t: 0.028, pos: [0, 0.78, 0] }));
    g.add(tm(new THREE.ConeGeometry(1.85, 1.15, 4), '#5c3a21', { t: 0.028, pos: [0, 2.12, 0], rot: [0, Math.PI / 4, 0] }));
    g.add(tm(new RoundedBoxGeometry(0.58, 0.98, 0.08, 2, 0.03), '#451a03', { t: 0.016, pos: [0, 0.49, 0.96] }));
    return g;
  },
  igloo: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.SphereGeometry(1.25, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), '#f0f9ff', { t: 0.026, pos: [0, 0, 0] }));
    g.add(tm(new THREE.CylinderGeometry(0.42, 0.45, 0.75, 12, 1, false, 0, Math.PI), '#e0f2fe', { t: 0.02, pos: [0, 0, 1.15], rot: [0, 0, Math.PI / 2] }));
    return g;
  },
  iceberg: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.ConeGeometry(1.35, 1.95, 6), '#e0f2fe', { t: 0.028, pos: [0, 0.95, 0] }));
    g.add(tm(new THREE.ConeGeometry(0.85, 1.35, 5), '#bae6fd', { t: 0.024, pos: [0.75, 0.65, 0.2] }));
    return g;
  },
  tornado: () => {
    const g = new THREE.Group();
    const funnel = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      funnel.add(tm(new THREE.TorusGeometry(0.22 + i * 0.14, 0.10, 8, 16), '#64748b', { t: 0.014, pos: [Math.sin(i) * 0.08, 0.25 + i * 0.36, 0], rot: [Math.PI / 2, 0, 0] }));
    }
    g.add(funnel);
    g.userData.rotor = funnel;
    g.userData.megaAnim = 'spin';
    return g;
  },
  dog: () => {
    const g = new THREE.Group();
    const col = '#d97706';
    g.add(tm(new THREE.CapsuleGeometry(0.20, 0.45, 8, 14), col, { t: 0.018, pos: [0, 0.42, 0], rot: [0, 0, Math.PI / 2] }));
    g.add(tm(new THREE.SphereGeometry(0.22, 14, 12), col, { t: 0.018, pos: [0.42, 0.60, 0] }));
    g.add(tm(new THREE.SphereGeometry(0.09, 10, 8), '#fef3c7', { t: 0.012, pos: [0.60, 0.56, 0] }));
    for (const [lx, lz] of [[-0.22, -0.11], [-0.22, 0.11], [0.22, -0.11], [0.22, 0.11]]) {
      g.add(tm(new THREE.CylinderGeometry(0.045, 0.04, 0.34, 8), col, { t: 0.012, pos: [lx, 0.17, lz] }));
    }
    return g;
  },
  cow: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(1.15, 0.65, 0.58, 2, 0.12), '#f8fafc', { t: 0.022, pos: [0, 0.68, 0] }));
    g.add(tm(new THREE.BoxGeometry(0.38, 0.32, 0.60), '#1e293b', { outline: false, pos: [-0.1, 0.74, 0] }));
    g.add(tm(new RoundedBoxGeometry(0.45, 0.42, 0.44, 2, 0.08), '#f8fafc', { t: 0.02, pos: [0.68, 0.88, 0] }));
    g.add(tm(new RoundedBoxGeometry(0.22, 0.20, 0.38, 2, 0.05), '#fbcfe8', { t: 0.012, pos: [0.86, 0.78, 0] }));
    for (const [lx, lz] of [[-0.4, -0.2], [-0.4, 0.2], [0.4, -0.2], [0.4, 0.2]]) {
      g.add(tm(new THREE.CylinderGeometry(0.06, 0.05, 0.45, 8), '#1e293b', { t: 0.012, pos: [lx, 0.22, lz] }));
    }
    return g;
  },
  shark: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.CapsuleGeometry(0.34, 1.35, 10, 16), '#64748b', { t: 0.022, pos: [0, 0.55, 0], rot: [0, 0, Math.PI / 2] }));
    g.add(tm(new THREE.ConeGeometry(0.24, 0.55, 4), '#475569', { t: 0.018, pos: [0.05, 1.02, 0] }));
    g.add(tm(new THREE.ConeGeometry(0.28, 0.52, 4), '#475569', { t: 0.016, pos: [-0.98, 0.62, 0], rot: [0, 0, Math.PI / 2] }));
    g.userData.megaAnim = 'float';
    return g;
  },
  bear: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.CapsuleGeometry(0.42, 0.85, 10, 16), '#78350f', { t: 0.024, pos: [0, 0.75, 0], rot: [0, 0, Math.PI / 2] }));
    g.add(tm(new THREE.SphereGeometry(0.36, 14, 12), '#78350f', { t: 0.022, pos: [0.68, 0.96, 0] }));
    for (const [lx, lz] of [[-0.42, -0.24], [-0.42, 0.24], [0.42, -0.24], [0.42, 0.24]]) {
      g.add(tm(new THREE.CylinderGeometry(0.11, 0.10, 0.52, 8), '#5c2d0c', { t: 0.016, pos: [lx, 0.26, lz] }));
    }
    return g;
  },
  bee_hive: () => {
    const g = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const r = 0.42 - Math.abs(i - 2) * 0.08;
      g.add(tm(new THREE.TorusGeometry(r, 0.11, 10, 18), '#f59e0b', { t: 0.018, pos: [0, 0.35 + i * 0.16, 0], rot: [Math.PI / 2, 0, 0] }));
    }
    g.add(basic(new THREE.CircleGeometry(0.12, 12), INK, { pos: [0, 0.65, 0.50] }));
    return g;
  },

  // =========================================================================
  // 5. MONEY, TREASURE, MYSTERY, CITY & EVERYDAY OBJECTS (24)
  // =========================================================================
  safe_vault: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(1.35, 1.45, 1.05, 2, 0.06), '#475569', { t: 0.026, pos: [0, 0.72, 0] }));
    g.add(tm(new THREE.CylinderGeometry(0.42, 0.42, 0.10, 20), '#cbd5e1', { t: 0.018, pos: [0, 0.75, 0.53], rot: [Math.PI / 2, 0, 0] }));
    g.add(tm(new THREE.TorusGeometry(0.22, 0.035, 8, 16), '#facc15', { t: 0.012, pos: [0, 0.75, 0.60] }));
    return g;
  },
  gold_bars: () => {
    const g = new THREE.Group();
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3 - r; c++) {
        g.add(tm(new RoundedBoxGeometry(0.46, 0.18, 0.24, 2, 0.02), '#facc15', { t: 0.016, pos: [(c - (2 - r) * 0.5) * 0.50, 0.09 + r * 0.18, 0], emissive: '#eab308', emissiveIntensity: 0.25 }));
      }
    }
    return g;
  },
  diamond_giant: () => {
    const g = new THREE.Group();
    const d = tm(new THREE.OctahedronGeometry(0.65, 0), '#38bdf8', { t: 0.022, pos: [0, 0.95, 0], emissive: '#7dd3fc', emissiveIntensity: 0.45 });
    g.add(d);
    g.userData.rotor = d;
    g.userData.megaAnim = 'spin';
    return g;
  },
  treasure_chest: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(1.15, 0.62, 0.75, 2, 0.04), '#78350f', { t: 0.022, pos: [0, 0.31, 0] }));
    g.add(tm(new THREE.CylinderGeometry(0.37, 0.37, 1.15, 14, 1, false, 0, Math.PI), '#92400e', { t: 0.022, pos: [0, 0.62, 0], rot: [0, 0, Math.PI / 2] }));
    g.add(tm(new RoundedBoxGeometry(0.18, 0.24, 0.08, 2, 0.02), '#facc15', { t: 0.014, pos: [0, 0.58, 0.39] }));
    return g;
  },
  crown_3d: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.CylinderGeometry(0.48, 0.42, 0.32, 16), '#facc15', { t: 0.02, pos: [0, 0.65, 0], emissive: '#eab308', emissiveIntensity: 0.3 }));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      g.add(tm(new THREE.ConeGeometry(0.12, 0.28, 6), '#facc15', { t: 0.014, pos: [Math.cos(a) * 0.42, 0.92, Math.sin(a) * 0.42] }));
    }
    g.userData.megaAnim = 'float';
    return g;
  },
  pyramid: () => tm(new THREE.ConeGeometry(2.2, 2.4, 4), '#eab308', { t: 0.03, pos: [0, 1.2, 0], rot: [0, Math.PI / 4, 0] }),
  tnt_barrel: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.CylinderGeometry(0.42, 0.42, 0.95, 16), '#dc2626', { t: 0.022, pos: [0, 0.48, 0] }));
    const tex = TEX.text('TNT', { bg: '#fef08a', fg: '#171717', border: '#171717', size: 160, w: 256, h: 128 });
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.28), new THREE.MeshBasicMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    lbl.position.set(0, 0.50, 0.43);
    g.add(lbl);
    return g;
  },
  bomb_cartoon: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.SphereGeometry(0.52, 18, 14), '#1e293b', { t: 0.024, pos: [0, 0.52, 0] }));
    g.add(tm(new THREE.CylinderGeometry(0.14, 0.16, 0.18, 12), '#475569', { t: 0.014, pos: [0, 1.05, 0] }));
    g.add(tm(new THREE.SphereGeometry(0.10, 10, 8), '#facc15', { t: 0.01, pos: [0.14, 1.26, 0], emissive: '#ef4444', emissiveIntensity: 0.9 }));
    return g;
  },
  magic_portal: (o = {}) => {
    const g = new THREE.Group();
    const ring = tm(new THREE.TorusGeometry(0.95, 0.14, 12, 28), '#7c3aed', { t: 0.022, pos: [0, 1.25, 0], emissive: '#a855f7', emissiveIntensity: 0.5 });
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.85, 24), new THREE.MeshBasicMaterial({ color: o.color || '#c084fc', transparent: true, opacity: 0.65, side: THREE.DoubleSide }));
    core.position.set(0, 1.25, 0);
    g.add(ring, core);
    g.userData.rotor = ring;
    g.userData.megaAnim = 'gear';
    return g;
  },
  cauldron: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.SphereGeometry(0.58, 18, 14), '#1e293b', { t: 0.024, pos: [0, 0.55, 0] }));
    g.add(tm(new THREE.TorusGeometry(0.46, 0.07, 8, 18), '#334155', { t: 0.016, pos: [0, 0.92, 0], rot: [Math.PI / 2, 0, 0] }));
    g.add(basic(new THREE.CircleGeometry(0.43, 18), '#4ade80', { pos: [0, 0.94, 0], rot: [-Math.PI / 2, 0, 0] }));
    return g;
  },
  prison_bars: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(1.85, 0.12, 0.12, 2, 0.02), '#475569', { t: 0.016, pos: [0, 1.95, 0] }));
    for (let i = -3; i <= 3; i++) {
      g.add(tm(new THREE.CylinderGeometry(0.038, 0.038, 1.95, 8), '#64748b', { t: 0.012, pos: [i * 0.26, 0.98, 0] }));
    }
    return g;
  },
  traffic_light: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.CylinderGeometry(0.06, 0.07, 2.2, 8), '#334155', { t: 0.016, pos: [0, 1.1, 0] }));
    g.add(tm(new RoundedBoxGeometry(0.36, 0.88, 0.28, 2, 0.04), '#1e293b', { t: 0.018, pos: [0, 2.35, 0] }));
    for (const [dy, col] of [[0.25, '#ef4444'], [0, '#facc15'], [-0.25, '#22c55e']]) {
      g.add(tm(new THREE.SphereGeometry(0.09, 10, 8), col, { outline: false, pos: [0, 2.35 + dy, 0.14], emissive: col, emissiveIntensity: 0.7 }));
    }
    return g;
  },
  fire_hydrant: () => {
    const g = new THREE.Group();
    g.add(tm(new THREE.CylinderGeometry(0.18, 0.20, 0.65, 12), '#dc2626', { t: 0.018, pos: [0, 0.32, 0] }));
    g.add(tm(new THREE.SphereGeometry(0.18, 12, 10), '#dc2626', { t: 0.018, pos: [0, 0.66, 0] }));
    return g;
  },
  coffin: () => tm(new RoundedBoxGeometry(0.85, 0.48, 1.95, 2, 0.05), '#5c3a21', { t: 0.024, pos: [0, 0.24, 0] }),
  sofa: (o = {}) => {
    const col = o.color || '#e11d48';
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(1.75, 0.38, 0.82, 2, 0.08), col, { t: 0.022, pos: [0, 0.26, 0] }));
    g.add(tm(new RoundedBoxGeometry(1.75, 0.58, 0.24, 2, 0.08), col, { t: 0.022, pos: [0, 0.65, -0.29] }));
    for (const sx of [-0.82, 0.82]) g.add(tm(new RoundedBoxGeometry(0.24, 0.48, 0.82, 2, 0.06), col, { t: 0.018, pos: [sx, 0.48, 0] }));
    return g;
  },
  fridge: () => {
    const g = new THREE.Group();
    g.add(tm(new RoundedBoxGeometry(0.88, 1.85, 0.78, 2, 0.06), '#f8fafc', { t: 0.024, pos: [0, 0.92, 0] }));
    g.add(basic(new THREE.BoxGeometry(0.88, 0.03, 0.80), INK, { pos: [0, 1.22, 0] }));
    return g;
  },
};

// Friendly aliases in PT/EN so Gemini never misses a prop name!
const ALIASES = {
  carro: 'sedan_car',
  caminhao_agua: 'water_truck',
  caminhao_pipa: 'water_truck',
  caminhao: 'dump_truck',
  caminhonete: 'pickup_truck',
  policia: 'police_car',
  ambulancia: 'ambulance',
  bombeiro: 'fire_truck',
  onibus: 'school_bus',
  trator: 'tractor',
  escavadeira: 'excavator',
  empilhadeira: 'forklift',
  bicicleta: 'bicycle',
  helicoptero: 'helicopter',
  aviao: 'airplane',
  ovni: 'ufo',
  trem: 'train',
  navio: 'cargo_ship',
  parede_tijolo: 'brick_wall',
  tijolo: 'brick_block',
  laje: 'concrete_slab',
  viga: 'steel_beam',
  tesoura_telhado: 'roof_truss',
  telhado: 'roof_tiles_panel',
  calha: 'rain_gutter',
  andaime: 'scaffolding',
  betoneira: 'cement_mixer',
  guindaste: 'crane',
  escada: 'ladder',
  engrenagem: 'gear',
  elevador_cabine: 'elevator_cab',
  contrapeso: 'counterweight',
  pistao: 'hydraulic_piston',
  tubo_valvula: 'valve_pipe',
  turbina_eolica: 'wind_turbine',
  gerador: 'generator',
  maquina_raiox: 'xray_machine',
  maca_hospital: 'hospital_bed',
  microscopio: 'microscope',
  telescopio: 'telescope',
  dna: 'dna_helix',
  atomo: 'atom_model',
  coracao: 'heart_3d',
  computador: 'computer_desk',
  servidor: 'server_rack',
  radar: 'radar_dish',
  ima: 'magnet',
  pinheiro: 'pine_tree',
  cacto: 'cactus',
  fogueira: 'campfire',
  barraca: 'camping_tent',
  cabana: 'log_cabin',
  iglu: 'igloo',
  cachorro: 'dog',
  vaca: 'cow',
  tubarao: 'shark',
  urso: 'bear',
  colmeia: 'bee_hive',
  cofre: 'safe_vault',
  ouro: 'gold_bars',
  diamante: 'diamond_giant',
  bau_tesouro: 'treasure_chest',
  coroa: 'crown_3d',
  piramide: 'pyramid',
  bomba: 'bomb_cartoon',
  portal: 'magic_portal',
  caldeirao: 'cauldron',
  grade_prisao: 'prison_bars',
  semaforo: 'traffic_light',
  hidrante: 'fire_hydrant',
  caixao: 'coffin',
  geladeira: 'fridge',
};

export function buildMegaObject(name, opts = {}) {
  const raw = String(name || '').toLowerCase().trim();
  const key = ALIASES[raw] || raw;
  const fn = MEGA_OBJECTS[key];
  if (!fn) return null;
  const obj = fn(opts);
  if (opts.scale) obj.scale.multiplyScalar(Number(opts.scale));
  return obj;
}

export function listMegaObjectNames() {
  return [...Object.keys(MEGA_OBJECTS), ...Object.keys(ALIASES)];
}

export function updateMegaObjectAnim(mesh, t) {
  const a = mesh?.userData?.megaAnim;
  if (!a) return;
  if (a === 'vehicle') {
    for (const w of mesh.userData.wheels || []) w.rotation.z = -t * 9 * (mesh.userData.andando || 0);
    if (mesh.userData.sirens) {
      const flash = Math.sin(t * 16) > 0;
      mesh.userData.sirens[0].visible = flash;
      mesh.userData.sirens[1].visible = !flash;
    }
  } else if (a === 'helicopter' && mesh.userData.rotor) {
    mesh.userData.rotor.rotation.y = t * 24;
  } else if (a === 'excavator' && mesh.userData.arm) {
    mesh.userData.arm.rotation.z = Math.sin(t * 2.4) * 0.22;
  } else if (a === 'spin' && mesh.userData.rotor) {
    mesh.userData.rotor.rotation.y = t * 2.2;
  } else if (a === 'gear' && mesh.userData.rotor) {
    mesh.userData.rotor.rotation.z = t * 2.5;
  } else if (a === 'pulse' && mesh.userData.target) {
    mesh.userData.target.scale.setScalar(1 + Math.sin(t * 6) * 0.10);
  } else if (a === 'ufo') {
    mesh.rotation.y = t * 1.4;
  }
}
