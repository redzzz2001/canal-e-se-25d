import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { INK, tm, basic, canvasTex, glowSprite } from './toonKit.js';
import { TEX } from './kitProps.js';

/**
 * duckFarmProps.js — Complete set of cel-shaded 3D props for the full
 * "Cave um buraco, encha de água e tenha uma fazenda de patos" episode.
 */

export function buildWoodRamp() {
  const grp = new THREE.Group();
  const wood = TEX.wood('#c2894c', [1, 1], 'ramp_wood');
  const plank = tm(new RoundedBoxGeometry(0.95, 0.08, 0.42, 2, 0.02), '#ffffff', { map: wood, t: 0.015 });
  plank.rotation.z = 0.48;
  grp.add(plank);
  for (let i = -3; i <= 3; i++) {
    const rung = tm(new RoundedBoxGeometry(0.05, 0.04, 0.44, 2, 0.01), '#8a5a2b', { t: 0.01 });
    rung.position.set(i * 0.12 * Math.cos(0.48), i * 0.12 * Math.sin(0.48) + 0.04, 0);
    rung.rotation.z = 0.48;
    grp.add(rung);
  }
  return grp;
}

export function buildSubmergedPump() {
  const grp = new THREE.Group();
  // Cute blue pump body with eyes (just like patos.mp4!)
  const body = tm(new RoundedBoxGeometry(0.52, 0.42, 0.34, 2, 0.08), '#2563eb', { t: 0.018, pos: [0, 0.21, 0] });
  const vent = tm(new RoundedBoxGeometry(0.32, 0.12, 0.04, 2, 0.02), '#1e3a8a', { t: 0.01, pos: [0, 0.10, 0.17] });
  grp.add(body, vent);
  for (const sx of [-0.1, 0.1]) {
    grp.add(tm(new THREE.SphereGeometry(0.055, 10, 8), '#ffffff', { t: 0.008, pos: [sx, 0.28, 0.17] }));
    grp.add(basic(new THREE.SphereGeometry(0.028, 8, 6), INK, { pos: [sx, 0.28, 0.215] }));
  }
  // Outlet pipe curving up-left toward biofilter
  const pts = [
    new THREE.Vector3(0, 0.42, 0),
    new THREE.Vector3(-0.35, 0.72, -0.05),
    new THREE.Vector3(-1.15, 0.95, -0.25)
  ];
  const pipe = tm(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.055, 8, false), '#cbd5e1', { t: 0.014 });
  grp.add(pipe);
  return grp;
}

export function buildSolarPanel() {
  const grp = new THREE.Group();
  const panelTex = canvasTex('solar_grid', 256, 256, (g, w, h) => {
    g.fillStyle = '#1d4ed8';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#93c5fd';
    g.lineWidth = 6;
    for (let i = 1; i < 4; i++) {
      g.beginPath(); g.moveTo((i * w) / 4, 0); g.lineTo((i * w) / 4, h); g.stroke();
      g.beginPath(); g.moveTo(0, (i * h) / 4); g.lineTo(w, (i * h) / 4); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(0, 0, w, h * 0.28);
  }, { wrap: false });
  grp.add(tm(new THREE.CylinderGeometry(0.055, 0.07, 1.05, 8), '#64748b', { t: 0.016, pos: [0, 0.52, 0] }));
  const frame = tm(new RoundedBoxGeometry(1.18, 0.82, 0.08, 2, 0.02), '#e2e8f0', { t: 0.018, pos: [0, 1.15, 0.04], rot: [-0.42, 0, 0] });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.70), new THREE.MeshBasicMaterial({ map: panelTex }));
  face.position.set(0, 1.17, 0.09);
  face.rotation.x = -0.42;
  grp.add(frame, face);
  return grp;
}

export function buildBattery() {
  const grp = new THREE.Group();
  grp.add(tm(new RoundedBoxGeometry(0.62, 0.74, 0.44, 2, 0.06), '#22c55e', { t: 0.018, pos: [0, 0.37, 0] }));
  grp.add(tm(new RoundedBoxGeometry(0.66, 0.12, 0.48, 2, 0.03), '#1e293b', { t: 0.015, pos: [0, 0.76, 0] }));
  for (const sx of [-0.18, 0.18]) {
    grp.add(tm(new THREE.CylinderGeometry(0.05, 0.05, 0.10, 10), sx < 0 ? '#ef4444' : '#cbd5e1', { t: 0.012, pos: [sx, 0.86, 0] }));
  }
  // Cute happy eyes on the battery (like patos.mp4!)
  for (const sx of [-0.11, 0.11]) {
    grp.add(tm(new THREE.SphereGeometry(0.06, 10, 8), '#ffffff', { t: 0.008, pos: [sx, 0.48, 0.22] }));
    grp.add(basic(new THREE.SphereGeometry(0.03, 8, 6), INK, { pos: [sx, 0.48, 0.265] }));
  }
  grp.add(basic(new THREE.TorusGeometry(0.08, 0.016, 6, 12, Math.PI), INK, { pos: [0, 0.36, 0.23], rot: [0, 0, Math.PI] }));
  return grp;
}

export function buildElectricBillSign() {
  const grp = new THREE.Group();
  const tex = canvasTex('bill_312', 512, 640, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#dc2626';
    g.fillRect(0, 0, w, 125);
    g.strokeStyle = INK;
    g.lineWidth = 18;
    g.strokeRect(9, 9, w - 18, h - 18);
    g.fillStyle = '#ffffff';
    g.font = 'bold 54px "Segoe UI", Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('CONTA DE LUZ', w / 2, 82);
    g.fillStyle = '#cbd5e1';
    g.fillRect(60, 175, 220, 18);
    g.fillRect(320, 175, 130, 18);
    g.fillStyle = '#dc2626';
    g.font = '900 124px "Segoe UI", Arial Black, sans-serif';
    g.fillText('R$ 312', w / 2, 365);
    g.fillStyle = '#cbd5e1';
    g.fillRect(60, 450, 390, 18);
    g.fillRect(60, 500, 290, 18);
  }, { wrap: false });
  grp.add(tm(new RoundedBoxGeometry(1.18, 1.48, 0.08, 2, 0.03), '#f8fafc', { t: 0.02, pos: [0, 0.95, 0] }));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.10, 1.40), new THREE.MeshBasicMaterial({ map: tex }));
  face.position.set(0, 0.95, 0.045);
  grp.add(face);
  grp.add(tm(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 8), '#8a5a33', { t: 0.015, pos: [0, 0.15, -0.02] }));
  return grp;
}

export function buildFish(color = '#f48fb1', scale = 1.0) {
  const grp = new THREE.Group();
  const body = tm(new THREE.SphereGeometry(1, 14, 10), color, { t: 0.015 });
  body.scale.set(0.28, 0.16, 0.10);
  const tail = tm(new THREE.ConeGeometry(0.14, 0.22, 4), color, { t: 0.012, pos: [-0.30, 0, 0], rot: [0, 0, -Math.PI / 2] });
  const fin = tm(new THREE.ConeGeometry(0.08, 0.16, 4), '#f06292', { t: 0.01, pos: [0, 0.17, 0], rot: [0, 0, 0.2] });
  grp.add(body, tail, fin);
  grp.add(basic(new THREE.SphereGeometry(0.03, 8, 6), '#ffffff', { pos: [0.16, 0.04, 0.09] }));
  grp.add(basic(new THREE.SphereGeometry(0.018, 8, 6), INK, { pos: [0.18, 0.04, 0.11] }));
  grp.userData.tail = tail;
  grp.scale.setScalar(scale);
  return grp;
}

export function buildDuckCoop() {
  const grp = new THREE.Group();
  // Red slatted duck house on stilts + corrugated metal roof + nest with blue eggs + rain gutter!
  for (const [x, z] of [[-0.85, -0.55], [0.85, -0.55], [-0.85, 0.55], [0.85, 0.55]]) {
    grp.add(tm(new RoundedBoxGeometry(0.12, 0.45, 0.12, 2, 0.02), '#8a5a33', { t: 0.014, pos: [x, 0.22, z] }));
  }
  grp.add(tm(new RoundedBoxGeometry(1.9, 0.12, 1.3, 2, 0.02), '#a8743f', { t: 0.018, pos: [0, 0.46, 0] }));
  // Back & side red walls (open front so we see the nest!)
  grp.add(tm(new RoundedBoxGeometry(1.85, 1.15, 0.10, 2, 0.02), '#b83227', { t: 0.02, pos: [0, 1.05, -0.58] }));
  for (const sx of [-0.88, 0.88]) {
    grp.add(tm(new RoundedBoxGeometry(0.10, 1.15, 1.24, 2, 0.02), '#b83227', { t: 0.02, pos: [sx, 1.05, 0] }));
  }
  // Sloped corrugated silver roof
  const roof = tm(new RoundedBoxGeometry(2.25, 0.10, 1.65, 2, 0.02), '#cbd5e1', { t: 0.022, pos: [0, 1.72, 0], rot: [0.15, 0, 0] });
  grp.add(roof);
  // White gutter + downspout pipe going down into cistern!
  grp.add(tm(new THREE.CylinderGeometry(0.055, 0.055, 2.3, 10), '#f8fafc', { t: 0.012, pos: [0, 1.56, 0.82], rot: [0, 0, Math.PI / 2] }));
  grp.add(tm(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 10), '#f8fafc', { t: 0.012, pos: [1.14, 0.65, 0.82] }));

  // Straw nest + 5 light-blue duck eggs inside!
  grp.add(tm(new THREE.TorusGeometry(0.36, 0.10, 8, 18), '#d4a23e', { t: 0.015, pos: [0, 0.56, 0.05], rot: [Math.PI / 2, 0, 0] }));
  for (const [ex, ez] of [[-0.14, 0.06], [0.14, 0.06], [0, 0.16], [-0.08, -0.06], [0.09, -0.05]]) {
    const egg = tm(new THREE.SphereGeometry(0.10, 12, 8), '#93c5fd', { t: 0.012, pos: [ex, 0.62, ez] });
    egg.scale.set(0.88, 1.25, 0.88);
    grp.add(egg);
  }
  return grp;
}

export function buildCistern() {
  const grp = new THREE.Group();
  const tex = TEX.text('250 L', { bg: '#3b82f6', fg: '#ffffff', border: '#1d4ed8', size: 150, w: 512, h: 320 });
  grp.add(tm(new RoundedBoxGeometry(1.75, 1.15, 0.45, 2, 0.06), '#2563eb', { t: 0.022, pos: [0, 0, 0] }));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.96), new THREE.MeshBasicMaterial({ map: tex }));
  face.position.set(0, 0, 0.23);
  grp.add(face);
  return grp;
}

export function buildIncubator() {
  const grp = new THREE.Group();
  // Wooden table
  grp.add(tm(new RoundedBoxGeometry(1.55, 0.10, 0.90, 2, 0.02), '#a8743f', { t: 0.018, pos: [0, 0.72, 0] }));
  for (const [lx, lz] of [[-0.68, -0.35], [0.68, -0.35], [-0.68, 0.35], [0.68, 0.35]]) {
    grp.add(tm(new RoundedBoxGeometry(0.09, 0.72, 0.09, 2, 0.02), '#8a5a33', { t: 0.014, pos: [lx, 0.36, lz] }));
  }
  // White incubator base + warm glowing transparent dome + eggs inside!
  grp.add(tm(new RoundedBoxGeometry(1.22, 0.24, 0.72, 2, 0.04), '#e2e8f0', { t: 0.018, pos: [0, 0.89, 0] }));
  const glass = new THREE.Mesh(
    new RoundedBoxGeometry(1.14, 0.56, 0.64, 2, 0.06),
    new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.34 })
  );
  glass.position.set(0, 1.28, 0);
  grp.add(glass);
  grp.add(tm(new RoundedBoxGeometry(1.22, 0.08, 0.72, 2, 0.02), '#cbd5e1', { t: 0.016, pos: [0, 1.58, 0] }));
  for (const ex of [-0.32, -0.10, 0.12, 0.34]) {
    const egg = tm(new THREE.SphereGeometry(0.11, 12, 8), '#dbeafe', { t: 0.012, pos: [ex, 1.12, 0], emissive: '#fde047', emissiveIntensity: 0.45 });
    egg.scale.set(0.88, 1.28, 0.88);
    grp.add(egg);
  }
  const glow = glowSprite('#ffcf5a', 2.4, 0.8);
  glow.position.set(0, 1.26, 0.2);
  grp.add(glow);
  return grp;
}

export function buildFox() {
  const grp = new THREE.Group();
  const orange = '#ea580c';
  // Stylized cel-shaded orange fox!
  const body = tm(new THREE.CapsuleGeometry(0.22, 0.52, 8, 16), orange, { t: 0.02, pos: [0, 0.42, 0], rot: [0, 0, Math.PI / 2] });
  const head = tm(new THREE.SphereGeometry(0.22, 16, 12), orange, { t: 0.02, pos: [-0.46, 0.56, 0] });
  const snout = tm(new THREE.ConeGeometry(0.12, 0.30, 10), '#fff7ed', { t: 0.014, pos: [-0.68, 0.51, 0], rot: [0, 0, Math.PI / 2] });
  const nose = tm(new THREE.SphereGeometry(0.04, 8, 6), INK, { outline: false, pos: [-0.82, 0.52, 0] });
  for (const sz of [-0.11, 0.11]) {
    grp.add(tm(new THREE.ConeGeometry(0.075, 0.20, 6), orange, { t: 0.012, pos: [-0.42, 0.78, sz] }));
    grp.add(basic(new THREE.SphereGeometry(0.036, 8, 6), '#facc15', { pos: [-0.58, 0.60, sz * 1.1] }));
    grp.add(basic(new THREE.SphereGeometry(0.018, 6, 6), INK, { pos: [-0.61, 0.60, sz * 1.15] }));
  }
  // Fluffy white-tipped tail
  const tail = tm(new THREE.CapsuleGeometry(0.11, 0.45, 8, 12), orange, { t: 0.018, pos: [0.58, 0.52, 0], rot: [0, 0, -0.95] });
  const tip = tm(new THREE.SphereGeometry(0.12, 10, 8), '#fff7ed', { t: 0.014, pos: [0.78, 0.65, 0] });
  // 4 dark legs
  for (const [lx, lz] of [[-0.22, -0.10], [-0.22, 0.10], [0.22, -0.10], [0.22, 0.10]]) {
    grp.add(tm(new THREE.CylinderGeometry(0.045, 0.04, 0.36, 8), '#26201d', { t: 0.012, pos: [lx, 0.18, lz] }));
  }
  grp.add(body, head, snout, nose, tail, tip);
  return grp;
}

export function buildWireFenceL() {
  const grp = new THREE.Group();
  const meshTex = canvasTex('wire_mesh', 256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#cbd5e1';
    g.lineWidth = 6;
    for (let i = -h; i < w + h; i += 28) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke();
      g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke();
    }
  }, { repeat: [3, 2] });
  const mat = new THREE.MeshBasicMaterial({ map: meshTex, transparent: true, side: THREE.DoubleSide });
  // Vertical fence wall
  const vert = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 1.45), mat);
  vert.scale.x = 12;
  vert.rotation.y = Math.PI / 2;
  vert.position.set(0, 0.72, 0);
  // Horizontal underground L-flap blocking the fox from digging!
  const flap = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.2), mat);
  flap.rotation.x = -Math.PI / 2;
  flap.position.set(0.55, -0.18, 0);
  const post = tm(new THREE.CylinderGeometry(0.06, 0.06, 1.55, 8), '#94a3b8', { t: 0.015, pos: [0, 0.75, 0.55] });
  grp.add(vert, flap, post);
  return grp;
}

export function buildCornStalks() {
  const grp = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const sx = -0.65 + i * 0.44;
    const h = 1.65 + (i % 2) * 0.25;
    grp.add(tm(new THREE.CylinderGeometry(0.045, 0.06, h, 8), '#4d9a32', { t: 0.014, pos: [sx, h / 2, (i % 2) * 0.18] }));
    for (let k = 0; k < 3; k++) {
      const leaf = tm(new THREE.ConeGeometry(0.09, 0.52, 5), '#65c445', { t: 0.01, pos: [sx + (k % 2 ? 0.18 : -0.18), 0.55 + k * 0.35, 0.05], rot: [0, 0, k % 2 ? -1.1 : 1.1] });
      grp.add(leaf);
    }
    // Bright yellow corn cob!
    const cob = tm(new THREE.CapsuleGeometry(0.075, 0.20, 6, 10), '#facc15', { t: 0.014, pos: [sx + 0.12, 1.05 + (i % 2) * 0.18, 0.14], rot: [0, 0, -0.35] });
    grp.add(cob);
  }
  return grp;
}

export function buildDuckweedTub() {
  const grp = new THREE.Group();
  const wood = TEX.wood('#9c6232', [3, 1], 'tub_wood');
  grp.add(tm(new THREE.CylinderGeometry(0.76, 0.66, 0.46, 22), '#ffffff', { map: wood, t: 0.02, pos: [0, 0.23, 0] }));
  grp.add(basic(new THREE.TorusGeometry(0.75, 0.022, 6, 26), '#334155', { pos: [0, 0.36, 0], rot: [Math.PI / 2, 0, 0] }));
  grp.add(basic(new THREE.CircleGeometry(0.72, 22), '#4cb5ec', { pos: [0, 0.465, 0], rot: [-Math.PI / 2, 0, 0] }));
  // Green duckweed lily pads floating on top!
  for (const [lx, lz, lr] of [[-0.25, 0.1, 0.11], [0.18, -0.15, 0.13], [0.02, 0.22, 0.10], [-0.15, -0.22, 0.09], [0.32, 0.14, 0.09]]) {
    grp.add(tm(new THREE.CylinderGeometry(lr, lr, 0.02, 10), '#4ade80', { t: 0.008, pos: [lx, 0.48, lz] }));
  }
  return grp;
}

export function buildEggBasket() {
  const grp = new THREE.Group();
  grp.add(tm(new THREE.CylinderGeometry(0.26, 0.18, 0.24, 16), '#ffffff', { map: TEX.straw(), t: 0.016, pos: [0, 0.12, 0] }));
  grp.add(basic(new THREE.TorusGeometry(0.24, 0.022, 6, 18, Math.PI), '#b4833e', { pos: [0, 0.24, 0] }));
  for (const [ex, ez] of [[-0.09, 0.05], [0.09, 0.05], [0, -0.06], [0, 0.08]]) {
    const egg = tm(new THREE.SphereGeometry(0.08, 10, 8), '#f8fafc', { t: 0.01, pos: [ex, 0.25, ez] });
    egg.scale.set(0.85, 1.25, 0.85);
    grp.add(egg);
  }
  return grp;
}
